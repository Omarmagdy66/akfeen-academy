import { pgTable, serial, integer, varchar, text, timestamp, boolean, index, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const sessionsTable = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    teacherId: integer("teacher_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(45),
    surah: varchar("surah", { length: 255 }),
    status: varchar("status", { length: 30 }).notNull().default("scheduled"),
    meetingRoom: varchar("meeting_room", { length: 120 }),
    meetingUrl: varchar("meeting_url", { length: 500 }),
    teacherNotes: text("teacher_notes"),
    homeworkAssigned: text("homework_assigned"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_sessions_student_scheduled").on(t.studentId, t.scheduledAt),
    index("idx_sessions_teacher_scheduled").on(t.teacherId, t.scheduledAt),
    index("idx_sessions_status").on(t.status),
  ],
);

export const attendanceTable = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id").notNull().references(() => sessionsTable.id, { onDelete: "cascade" }),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    attended: boolean("attended").notNull().default(false),
    reasonAbsent: text("reason_absent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uq_attendance_session_student").on(t.sessionId, t.studentId)],
);

export type Session = typeof sessionsTable.$inferSelect;
export type Attendance = typeof attendanceTable.$inferSelect;
