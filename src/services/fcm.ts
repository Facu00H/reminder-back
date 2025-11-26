import type { Bindings } from "../types";
import { getAccessToken } from "./auth-google";

export async function sendFcm(opts: {
	env: Bindings;
	token: string;
	title: string;
	body: string;
	data?: Record<string, string>;
}) {
	const { env, token, title, body, data } = opts;

	if (
		!env.FIREBASE_PROJECT_ID ||
		!env.FIREBASE_CLIENT_EMAIL ||
		!env.FIREBASE_PRIVATE_KEY
	) {
		console.warn("[cron] Firebase credentials not configured; skipping push");
		return;
	}

	try {
		const accessToken = await getAccessToken(
			env.FIREBASE_CLIENT_EMAIL,
			env.FIREBASE_PRIVATE_KEY,
			["https://www.googleapis.com/auth/firebase.messaging"],
		);

		const res = await fetch(
			`https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/messages:send`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${accessToken}`,
				},
				body: JSON.stringify({
					message: {
						token,
						notification: { title, body },
						data,
					},
				}),
			},
		);

		if (!res.ok) {
			const text = await res.text();
			console.error(`[cron] FCM send failed (${res.status}): ${text}`);
		}
	} catch (e) {
		console.error("[cron] Failed to send FCM:", e);
	}
}
