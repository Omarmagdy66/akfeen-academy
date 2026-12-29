import { pgTable, serial, integer, varchar, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const academySettingsTable = pgTable("academy_settings", {
  id: serial("id").primaryKey(),
  academyName: varchar("academy_name", { length: 255 })
    .notNull()
    .default("أكاديمية عاكفين للقرآن الكريم"),
  academyEmail: varchar("academy_email", { length: 255 })
    .notNull()
    .default("info@akfeen.com"),
  academyPhone: varchar("academy_phone", { length: 50 })
    .notNull()
    .default("+966 50 000 0000"),
  academyDescription: text("academy_description")
    .notNull()
    .default("منصة تعليم القرآن الكريم والتجويد والحفظ عن بُعد"),
  defaultSessionDuration: integer("default_session_duration").notNull().default(45),
  maxStudentsPerTeacher: integer("max_students_per_teacher").notNull().default(20),
  allowTrialBooking: boolean("allow_trial_booking").notNull().default(true),
  notifyEmail: boolean("notify_email").notNull().default(true),
  notifySessionReminder: boolean("notify_session_reminder").notNull().default(true),
  notifyHomework: boolean("notify_homework").notNull().default(true),
  notifyEvaluation: boolean("notify_evaluation").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AcademySettings = typeof academySettingsTable.$inferSelect;
