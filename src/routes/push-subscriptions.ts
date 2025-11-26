import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { Hono } from "hono/tiny";
import { pushSubscriptions } from "../db/schema";
import { type PushSubscriptionDTO, PushSubscriptionSchema } from "../dto";
import type { AppEnv } from "../types";
import { getDb, nowIso } from "../utils";

export const pushSubscriptionsRoute = new Hono<AppEnv>();

pushSubscriptionsRoute.post(
	"/",
	zValidator("json", PushSubscriptionSchema),
	async (c) => {
		const userId = c.get("userId");
		const body = c.req.valid("json") as PushSubscriptionDTO;
		const db = getDb(c.env);
		const now = nowIso();

		const existing = await db
			.select()
			.from(pushSubscriptions)
			.where(eq(pushSubscriptions.fcmToken, body.fcmToken))
			.get();

		if (existing) {
			await db
				.update(pushSubscriptions)
				.set({
					userId, // Update user ownership if changed
					platform: body.platform ?? existing.platform,
					deviceName: body.deviceName ?? existing.deviceName,
					updatedAt: now,
				})
				.where(eq(pushSubscriptions.id, existing.id))
				.run();
			return c.json({ id: existing.id, updated: true });
		}

		const id = crypto.randomUUID();
		await db
			.insert(pushSubscriptions)
			.values({
				id,
				userId,
				fcmToken: body.fcmToken,
				platform: body.platform,
				deviceName: body.deviceName,
				createdAt: now,
				updatedAt: now,
			})
			.run();

		return c.json({ id, created: true });
	},
);
