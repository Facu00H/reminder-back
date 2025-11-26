import type { MiddlewareHandler } from "hono";
import { verify } from "hono/jwt";
import type { AppEnv } from "./types";

export const authMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
	const authHeader = c.req.header("Authorization");
	if (!authHeader || !authHeader.startsWith("Bearer ")) {
		return c.json({ error: "Unauthorized" }, 401);
	}
	const token = authHeader.split(" ")[1];
	try {
		const payload = await verify(token, c.env.JWT_SECRET);
		c.set("userId", payload.sub as string);
		await next();
	} catch (e) {
		return c.json({ error: "Invalid token" }, 401);
	}
};
