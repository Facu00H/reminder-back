import { zValidator } from "@hono/zod-validator";
import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono/tiny";
import { documents, familyMembers, profiles } from "../db/schema";
import { ParamProfileIdSchema, ProfileCreateSchema } from "../dto";
import type { AppEnv } from "../types";
import { getDb, nowIso } from "../utils";

export const profilesRoute = new Hono<AppEnv>();

profilesRoute.post("/", zValidator("json", ProfileCreateSchema), async (c) => {
	const userId = c.get("userId");
	const body = c.req.valid("json");
	const db = getDb(c.env);

	// Verify user is member of the family
	const membership = await db
		.select()
		.from(familyMembers)
		.where(
			and(
				eq(familyMembers.userId, userId),
				eq(familyMembers.familyId, body.familyId),
			),
		)
		.get();

	if (!membership) {
		return c.json({ error: "Not a member of this family" }, 403);
	}

	const id = crypto.randomUUID();
	await db
		.insert(profiles)
		.values({
			id,
			familyId: body.familyId,
			name: body.name.trim(),
			relation: body.relation?.trim() ?? null,
			createdAt: nowIso(),
		})
		.run();

	return c.json({ id });
});

profilesRoute.get(
	"/:profileId/documents",
	zValidator("param", ParamProfileIdSchema),
	async (c) => {
		const userId = c.get("userId");
		const { profileId } = c.req.valid("param");
		const db = getDb(c.env);

		const profile = await db
			.select()
			.from(profiles)
			.where(eq(profiles.id, profileId))
			.get();

		if (!profile) return c.json({ error: "Profile not found" }, 404);

		const membership = await db
			.select()
			.from(familyMembers)
			.where(
				and(
					eq(familyMembers.userId, userId),
					eq(familyMembers.familyId, profile.familyId),
				),
			)
			.get();

		if (!membership) return c.json({ error: "Access denied" }, 403);

		const rows = await db
			.select()
			.from(documents)
			.where(eq(documents.profileId, profileId))
			.orderBy(asc(documents.expirationDate))
			.all();

		return c.json(rows);
	},
);
