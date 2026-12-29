import { pgTable, serial, integer, varchar, text, timestamp, boolean, numeric, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const studentProfilesTable = pgTable(
  "student_profiles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }).unique(),
    teacherId: integer("teacher_id").references(() => usersTable.id, { onDelete: "set null" }),
    level: varchar("level", { length: 20 }).notNull().default("مبتدئ"),
    currentJuz: integer("current_juz").notNull().default(1),
    currentSurah: varchar("current_surah", { length: 255 }).notNull().default("الفاتحة"),
    streak: integer("streak").notNull().default(0),
    bestStreak: integer("best_streak").notNull().default(0),
    totalSessions: integer("total_sessions").notNull().default(0),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),
    joinedDate: timestamp("joined_date", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_student_profiles_teacher_id").on(t.teacherId)],
);

export const teacherProfilesTable = pgTable("teacher_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }).unique(),
  bio: text("bio"),
  specialization: varchar("specialization", { length: 255 }),
  rating: integer("rating").notNull().default(0),
  totalStudents: integer("total_students").notNull().default(0),
  sessionRate: numeric("session_rate", { precision: 10, scale: 2 }).notNull().default("50.00"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const parentProfilesTable = pgTable("parent_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }).unique(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type StudentProfile = typeof studentProfilesTable.$inferSelect;
export type TeacherProfile = typeof teacherProfilesTable.$inferSelect;
export type ParentProfile = typeof parentProfilesTable.$inferSelect;
