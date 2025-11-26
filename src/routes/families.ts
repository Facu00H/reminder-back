import { zValidator } from "@hono/zod-validator";
import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono/tiny";
import { families, familyMembers, invitations, profiles } from "../db/schema";
import {
	FamilyCreateSchema,
	InvitationAcceptSchema,
	InvitationCreateSchema,
	ParamFamilyIdSchema,
} from "../dto";
import type { AppEnv } from "../types";
import { getDb, nowIso } from "../utils";

export const familiesRoute = new Hono<AppEnv>();

familiesRoute.get("/", async (c) => {
	const userId = c.get("userId");
	const db = getDb(c.env);

	const userFamilies = await db
		.select({
			id: families.id,
			name: families.name,
			role: familyMembers.role,
			joinedAt: familyMembers.joinedAt,
		})
		.from(familyMembers)
		.innerJoin(families, eq(familyMembers.familyId, families.id))
		.where(eq(familyMembers.userId, userId))
		.all();

	return c.json(userFamilies);
});

familiesRoute.post("/", zValidator("json", FamilyCreateSchema), async (c) => {
	const userId = c.get("userId");
	const body = c.req.valid("json");
	const db = getDb(c.env);

	const familyId = crypto.randomUUID();
	await db
		.insert(families)
		.values({
			id: familyId,
			name: body.name.trim(),
			createdAt: nowIso(),
		})
		.run();

	await db
		.insert(familyMembers)
		.values({
			userId,
			familyId,
			role: "OWNER",
			joinedAt: nowIso(),
		})
		.run();

	return c.json({ id: familyId });
});

familiesRoute.post(
	"/:familyId/invite",
	zValidator("param", ParamFamilyIdSchema),
	zValidator("json", InvitationCreateSchema),
	async (c) => {
		const userId = c.get("userId");
		const { familyId } = c.req.valid("param");
		const { email } = c.req.valid("json");
		const db = getDb(c.env);

		// Check if user is admin/owner
		const membership = await db
			.select()
			.from(familyMembers)
			.where(
				and(
					eq(familyMembers.userId, userId),
					eq(familyMembers.familyId, familyId),
				),
			)
			.get();

		if (
			!membership ||
			(membership.role !== "OWNER" && membership.role !== "ADMIN")
		) {
			return c.json({ error: "Not authorized to invite" }, 403);
		}

		const code = crypto.randomUUID().substring(0, 8).toUpperCase();
		const id = crypto.randomUUID();
		const expiresAt = new Date(
			Date.now() + 24 * 60 * 60 * 1000 * 7,
		).toISOString(); // 7 days

		await db
			.insert(invitations)
			.values({
				id,
				familyId,
				email,
				code,
				expiresAt,
				createdAt: nowIso(),
			})
			.run();

		return c.json({ code, expiresAt });
	},
);

familiesRoute.post(
	"/join",
	zValidator("json", InvitationAcceptSchema),
	async (c) => {
		const userId = c.get("userId");
		const { code } = c.req.valid("json");
		const db = getDb(c.env);

		const invite = await db
			.select()
			.from(invitations)
			.where(eq(invitations.code, code))
			.get();

		if (
			!invite ||
			invite.status !== "PENDING" ||
			new Date(invite.expiresAt) < new Date()
		) {
			return c.json({ error: "Invalid or expired invitation" }, 400);
		}

		// Check if already member
		const existing = await db
			.select()
			.from(familyMembers)
			.where(
				and(
					eq(familyMembers.userId, userId),
					eq(familyMembers.familyId, invite.familyId),
				),
			)
			.get();

		if (existing) {
			return c.json({ error: "Already a member of this family" }, 400);
		}

		await db
			.insert(familyMembers)
			.values({
				userId,
				familyId: invite.familyId,
				role: "MEMBER",
				joinedAt: nowIso(),
			})
			.run();

		await db
			.update(invitations)
			.set({ status: "ACCEPTED" })
			.where(eq(invitations.id, invite.id))
			.run();

		return c.json({ familyId: invite.familyId });
	},
);

familiesRoute.get(
	"/:familyId/profiles",
	zValidator("param", ParamFamilyIdSchema),
	async (c) => {
		const userId = c.get("userId");
		const { familyId } = c.req.valid("param");
		const db = getDb(c.env);

		const membership = await db
			.select()
			.from(familyMembers)
			.where(
				and(
					eq(familyMembers.userId, userId),
					eq(familyMembers.familyId, familyId),
				),
			)
			.get();

		if (!membership) {
			return c.json({ error: "Not a member of this family" }, 403);
		}

		const rows = await db
			.select()
			.from(profiles)
			.where(eq(profiles.familyId, familyId))
			.orderBy(asc(profiles.name))
			.all();

		return c.json(rows);
	},
);
