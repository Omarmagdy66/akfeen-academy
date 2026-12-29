import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const useSsl =
  process.env.DATABASE_SSL === "true" ||
  /[?&]sslmode=require\b/i.test(process.env.DATABASE_URL ?? "") ||
  /\.render\.com\b/i.test(process.env.DATABASE_URL ?? "");

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});
pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});
export const db = drizzle(pool, { schema });

export * from "./schema";
