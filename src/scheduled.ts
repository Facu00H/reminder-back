import type { ExportedHandlerScheduledHandler } from "@cloudflare/workers-types";
import { eq, lte, sql } from "drizzle-orm";
import {
	documents,
	familyMembers,
	profiles,
	pushSubscriptions,
} from "./db/schema";
import { sendFcm } from "./services/fcm";
import type { Bindings } from "./types";
import { getDb, nowIso } from "./utils";

const DEFAULT_NOTIFY_TZ = "UTC";

const getHourInTimezone = (date: Date, tz: string) =>
	Number(
		new Intl.DateTimeFormat("en-US", {
			hour12: false,
			hour: "numeric",
			timeZone: tz,
		}).format(date),
	);

const isInNotifyWindow = (doc: typeof documents.$inferSelect, now: Date) => {
	const tz = doc.notifyTimezone || DEFAULT_NOTIFY_TZ;
	const currentHour = getHourInTimezone(now, tz);
	if (doc.notifyHourLocal === null || doc.notifyHourLocal === undefined) {
		return true;
	}
	return currentHour === doc.notifyHourLocal;
};

export const scheduled: ExportedHandlerScheduledHandler<Bindings> = async (
	event,
	env,
) => {
	const db = getDb(env);
	const now = new Date();
	const maxHorizonDays = 365;
	const horizon = new Date(
		now.getTime() + maxHorizonDays * 24 * 60 * 60 * 1000,
	);

	// Find documents expiring soon
	const candidates = await db
		.select({
			document: documents,
			profileName: profiles.name,
			familyId: profiles.familyId,
		})
		.from(documents)
		.leftJoin(profiles, eq(documents.profileId, profiles.id))
		.where(lte(documents.expirationDate, horizon.toISOString()))
		.all();

	const due = candidates.filter(({ document }) => {
		const expiration = new Date(document.expirationDate);
		const daysUntil = Math.ceil(
			(expiration.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
		);
		const threshold = document.daysBeforeNotify ?? 30;
		const alreadyNotifiedRecently =
			document.lastNotifiedAt &&
			new Date(document.lastNotifiedAt).getTime() >
				now.getTime() - 24 * 60 * 60 * 1000;

		return (
			daysUntil <= threshold &&
			!alreadyNotifiedRecently &&
			isInNotifyWindow(document, now)
		);
	});

	if (due.length === 0) return;

	console.log(`[cron] Found ${due.length} documents to notify`);

	for (const { document, profileName, familyId } of due) {
		if (!familyId) continue;

		// Get all users in the family
		const members = await db
			.select({ userId: familyMembers.userId })
			.from(familyMembers)
			.where(eq(familyMembers.familyId, familyId))
			.all();

		const userIds = members.map((m) => m.userId);
		if (userIds.length === 0) continue;

		// Get tokens for these users
		const tokens = await db
			.select()
			.from(pushSubscriptions)
			.where(sql`${pushSubscriptions.userId} IN ${userIds}`)
			.all();

		if (tokens.length === 0) {
			console.log(`[cron] No tokens for family ${familyId}`);
			continue;
		}

		const title = "Documento por vencer";
		const body = `${document.title} de ${profileName} vence el ${document.expirationDate.split("T")[0]}`;

		for (const token of tokens) {
			await sendFcm({
				env,
				token: token.fcmToken,
				title,
				body,
				data: {
					documentId: document.id,
					profileId: document.profileId,
					expirationDate: document.expirationDate,
				},
			});
		}

		await db
			.update(documents)
			.set({ lastNotifiedAt: nowIso(), updatedAt: nowIso() })
			.where(eq(documents.id, document.id))
			.run();
	}
};
