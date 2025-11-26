import { zValidator } from "@hono/zod-validator";
import { compare, hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { sign } from "hono/jwt";
import { Hono } from "hono/tiny";
import { families, familyMembers, users } from "../db/schema";
import { LoginSchema, RegisterSchema } from "../dto";
import type { AppEnv } from "../types";
import { getDb, nowIso } from "../utils";

export const authRoute = new Hono<AppEnv>();

authRoute.post("/register", zValidator("json", RegisterSchema), async (c) => {
	const body = c.req.valid("json");
	const db = getDb(c.env);

	const existing = await db
		.select()
		.from(users)
		.where(eq(users.email, body.email))
		.get();
	if (existing) {
		return c.json({ error: "Email already registered" }, 400);
	}

	const passwordHash = await hash(body.password, 10);
	const userId = crypto.randomUUID();

	await db
		.insert(users)
		.values({
			id: userId,
			email: body.email,
			name: body.name ?? null,
			passwordHash,
			createdAt: nowIso(),
		})
		.run();

	// Create a default family for the user
	const familyId = crypto.randomUUID();
	await db
		.insert(families)
		.values({
			id: familyId,
			name: "My Family",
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

	const token = await sign(
		{
			sub: userId,
			email: body.email,
			exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
		}, // 7 days
		c.env.JWT_SECRET,
	);

	return c.json({ token, userId, familyId });
});

authRoute.post("/login", zValidator("json", LoginSchema), async (c) => {
	try {
		const body = c.req.valid("json");
		const db = getDb(c.env);

		console.log("[auth] Login attempt for:", body.email);

		const user = await db
			.select()
			.from(users)
			.where(eq(users.email, body.email))
			.get();

		if (!user) {
			console.log("[auth] User not found");
			return c.json({ error: "Invalid credentials" }, 401);
		}

		console.log("[auth] User found, checking password");
		const validPassword = await compare(body.password, user.passwordHash);

		if (!validPassword) {
			console.log("[auth] Invalid password");
			return c.json({ error: "Invalid credentials" }, 401);
		}

		console.log("[auth] Password valid, signing token");
		if (!c.env.JWT_SECRET) {
			console.error("[auth] JWT_SECRET is missing");
			throw new Error("JWT_SECRET is not configured");
		}
		const token = await sign(
			{
				sub: user.id,
				email: user.email,
				exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
			},
			c.env.JWT_SECRET,
		);

		return c.json({ token, userId: user.id });
	} catch (e) {
		console.error("[auth] Login error:", e);
		return c.json({ error: "Internal Server Error", details: String(e) }, 500);
	}
});
