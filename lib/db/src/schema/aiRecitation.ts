import {
  pgTable,
  serial,
  integer,
  varchar,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const aiRecitationLogsTable = pgTable(
  "ai_recitation_logs",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    surahNumber: integer("surah_number").notNull(),
    surahName: varchar("surah_name", { length: 100 }).notNull(),
    fromAyah: integer("from_ayah").notNull().default(1),
    toAyah: integer("to_ayah").notNull().default(7),
    mode: varchar("mode", { length: 30 }).notNull().default("hifz_reveal"),
    strictness: varchar("strictness", { length: 20 }).notNull().default("normal"),
    accuracyPct: integer("accuracy_pct").notNull().default(0),
    mistakesCount: integer("mistakes_count").notNull().default(0),
    mistakesJson: text("mistakes_json"),
    engine: varchar("engine", { length: 60 }).notNull().default("browser_align"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_ai_recitation_student").on(t.studentId, t.createdAt)],
);

export type AiRecitationLog = typeof aiRecitationLogsTable.$inferSelect;
export type InsertAiRecitationLog = typeof aiRecitationLogsTable.$inferInsert;
