import { eq } from "drizzle-orm";
import { Hono } from "hono/tiny";
import { users } from "./db/schema";
import { authMiddleware } from "./middleware";
import { authRoute } from "./routes/auth";
import { documentsRoute } from "./routes/documents";
import { familiesRoute } from "./routes/families";
import { profilesRoute } from "./routes/profiles";
import { pushSubscriptionsRoute } from "./routes/push-subscriptions";
import { scheduled } from "./scheduled";
import type { AppEnv } from "./types";
import { getDb } from "./utils";

const app = new Hono<AppEnv>();

// --- Auth Routes ---
app.route("/auth", authRoute);

// --- Protected Routes ---
// --- Protected Routes ---
app.use("/me", authMiddleware);
app.use("/families/*", authMiddleware);
app.use("/profiles/*", authMiddleware);
app.use("/documents/*", authMiddleware);
app.use("/push-subscriptions/*", authMiddleware);

app.get("/me", async (c) => {
	const userId = c.get("userId");
	const db = getDb(c.env);
	const user = await db.select().from(users).where(eq(users.id, userId)).get();
	return c.json(user);
});

app.route("/families", familiesRoute);
app.route("/profiles", profilesRoute);
app.route("/documents", documentsRoute);
app.route("/push-subscriptions", pushSubscriptionsRoute);

export default {
	fetch: app.fetch,
	scheduled,
};
