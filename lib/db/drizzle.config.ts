import { defineConfig } from "drizzle-kit";

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  throw new Error("DATABASE_URL, ensure the database is provisioned");
}

const useSsl =
  process.env.DATABASE_SSL === "true" ||
  /[?&]sslmode=require\b/i.test(dbUrl) ||
  /\.render\.com\b/i.test(dbUrl);

export default defineConfig({
  schema: "./src/schema/index.ts",
  dialect: "postgresql",
  tablesFilter: ["!user_sessions"],
  dbCredentials: {
    url: dbUrl,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  },
});
