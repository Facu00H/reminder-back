import { drizzle } from "drizzle-orm/d1";
import type { Bindings } from "./types";

export const getDb = (env: Bindings) => drizzle(env.DB);
export const nowIso = () => new Date().toISOString();
