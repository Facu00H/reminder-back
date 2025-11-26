import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono/tiny";
import { documents, familyMembers, profiles } from "../db/schema";
import {
	DocumentCreateSchema,
	type DocumentUpdateDTO,
	DocumentUpdateSchema,
	ParamIdSchema,
} from "../dto";
import type { AppEnv } from "../types";
import { getDb, nowIso } from "../utils";

const DEFAULT_NOTIFY_TZ = "UTC";
const DEFAULT_NOTIFY_HOUR = 12;

export const documentsRoute = new Hono<AppEnv>();

documentsRoute.post(
	"/",
	zValidator("json", DocumentCreateSchema),
	async (c) => {
		const userId = c.get("userId");
		const body = c.req.valid("json");
		const db = getDb(c.env);

		// Verify access to profile (via family)
		const profile = await db
			.select()
			.from(profiles)
			.where(eq(profiles.id, body.profileId))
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

		const id = crypto.randomUUID();
		const expirationDate = new Date(body.expirationDate);

		await db
			.insert(documents)
			.values({
				id,
				profileId: body.profileId,
				title: body.title.trim(),
				docType: body.docType?.trim() ?? null,
				number: body.number?.trim() ?? null,
				issueDate: body.issueDate?.trim() ?? null,
				expirationDate: expirationDate.toISOString(),
				daysBeforeNotify: body.daysBeforeNotify ?? 30,
				notifyHourLocal: body.notifyHourLocal ?? DEFAULT_NOTIFY_HOUR,
				notifyTimezone: body.notifyTimezone ?? DEFAULT_NOTIFY_TZ,
				createdAt: nowIso(),
				updatedAt: nowIso(),
			})
			.run();

		return c.json({ id });
	},
);

documentsRoute.patch(
	"/:id",
	zValidator("param", ParamIdSchema),
	zValidator("json", DocumentUpdateSchema),
	async (c) => {
		const userId = c.get("userId");
		const { id } = c.req.valid("param");
		const body = c.req.valid("json") as DocumentUpdateDTO;
		const db = getDb(c.env);

		const doc = await db
			.select({
				docId: documents.id,
				familyId: profiles.familyId,
			})
			.from(documents)
			.leftJoin(profiles, eq(documents.profileId, profiles.id))
			.where(eq(documents.id, id))
			.get();

		if (!doc || !doc.familyId)
			return c.json({ error: "Document not found" }, 404);

		const membership = await db
			.select()
			.from(familyMembers)
			.where(
				and(
					eq(familyMembers.userId, userId),
					eq(familyMembers.familyId, doc.familyId),
				),
			)
			.get();

		if (!membership) return c.json({ error: "Access denied" }, 403);

		const updates: Partial<typeof documents.$inferInsert> = {};
		if (body.title !== undefined) updates.title = body.title?.trim();
		if (body.docType !== undefined)
			updates.docType = body.docType?.trim() ?? null;
		if (body.number !== undefined) updates.number = body.number?.trim() ?? null;
		if (body.issueDate !== undefined)
			updates.issueDate = body.issueDate?.trim() ?? null;
		if (body.expirationDate !== undefined) {
			updates.expirationDate = new Date(body.expirationDate).toISOString();
		}
		if (body.daysBeforeNotify !== undefined)
			updates.daysBeforeNotify = body.daysBeforeNotify;
		if (body.notifyHourLocal !== undefined)
			updates.notifyHourLocal = body.notifyHourLocal;
		if (body.notifyTimezone !== undefined)
			updates.notifyTimezone = body.notifyTimezone ?? DEFAULT_NOTIFY_TZ;

		if (Object.keys(updates).length === 0)
			return c.json({ error: "No fields" }, 400);

		updates.updatedAt = nowIso();
		await db.update(documents).set(updates).where(eq(documents.id, id)).run();

		return c.json({ id });
	},
);

documentsRoute.delete("/:id", zValidator("param", ParamIdSchema), async (c) => {
	const userId = c.get("userId");
	const { id } = c.req.valid("param");
	const db = getDb(c.env);

	const doc = await db
		.select({
			docId: documents.id,
			familyId: profiles.familyId,
		})
		.from(documents)
		.leftJoin(profiles, eq(documents.profileId, profiles.id))
		.where(eq(documents.id, id))
		.get();

	if (!doc || !doc.familyId)
		return c.json({ error: "Document not found" }, 404);

	const membership = await db
		.select()
		.from(familyMembers)
		.where(
			and(
				eq(familyMembers.userId, userId),
				eq(familyMembers.familyId, doc.familyId),
			),
		)
		.get();

	if (!membership) return c.json({ error: "Access denied" }, 403);

	await db.delete(documents).where(eq(documents.id, id)).run();
	return c.json({ id });
});
