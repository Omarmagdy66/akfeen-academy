import { pgTable, serial, integer, varchar, timestamp, numeric, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const memorizationProgressTable = pgTable("memorization_progress", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }).unique(),
  totalJuzMemorized: integer("total_juz_memorized").notNull().default(0),
  totalJuzReviewing: integer("total_juz_reviewing").notNull().default(0),
  hifzPct: numeric("hifz_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  currentJuz: integer("current_juz").notNull().default(1),
  currentSurah: varchar("current_surah", { length: 255 }).notNull().default("الفاتحة"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const juzProgressTable = pgTable(
  "juz_progress",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    juzNumber: integer("juz_number").notNull(),
    status: varchar("status", { length: 30 }).notNull().default("not_started"),
    pct: numeric("pct", { precision: 5, scale: 2 }).notNull().default("0"),
    memorizedAt: timestamp("memorized_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uq_juz_progress_student_juz").on(t.studentId, t.juzNumber)],
);

export const surahProgressTable = pgTable(
  "surah_progress",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    surahNumber: integer("surah_number").notNull(),
    surahName: varchar("surah_name", { length: 255 }).notNull(),
    status: varchar("status", { length: 30 }).notNull().default("not_started"),
    pct: numeric("pct", { precision: 5, scale: 2 }).notNull().default("0"),
    memorizedAt: timestamp("memorized_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uq_surah_progress_student_surah").on(t.studentId, t.surahNumber)],
);

export type MemorizationProgress = typeof memorizationProgressTable.$inferSelect;
export type JuzProgress = typeof juzProgressTable.$inferSelect;
export type SurahProgress = typeof surahProgressTable.$inferSelect;
