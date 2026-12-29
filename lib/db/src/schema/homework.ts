import { pgTable, serial, integer, varchar, text, timestamp, boolean, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sessionsTable } from "./sessions";

export const homeworkTable = pgTable(
  "homework",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id").references(() => sessionsTable.id, { onDelete: "set null" }),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    teacherId: integer("teacher_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
    title: varchar("title", { length: 255 }).notNull(),
    surah: varchar("surah", { length: 255 }),
    instructions: text("instructions"),
    dueDate: timestamp("due_date", { withTimezone: true }),
    priority: varchar("priority", { length: 20 }).notNull().default("متوسطة"),
    status: varchar("status", { length: 30 }).notNull().default("معلق"),
    audioRequired: boolean("audio_required").notNull().default(false),
    teacherFeedback: text("teacher_feedback"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_homework_student_created").on(t.studentId, t.createdAt),
    index("idx_homework_teacher_created").on(t.teacherId, t.createdAt),
  ],
);

export const homeworkSubmissionsTable = pgTable(
  "homework_submissions",
  {
    id: serial("id").primaryKey(),
    homeworkId: integer("homework_id").notNull().references(() => homeworkTable.id, { onDelete: "cascade" }),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    notes: text("notes"),
    audioUrl: varchar("audio_url", { length: 500 }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_homework_submissions_homework_id").on(t.homeworkId)],
);

export type Homework = typeof homeworkTable.$inferSelect;
export type HomeworkSubmission = typeof homeworkSubmissionsTable.$inferSelect;
