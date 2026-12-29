import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sessionsTable } from "./sessions";

export const evaluationsTable = pgTable(
  "evaluations",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id").references(() => sessionsTable.id, { onDelete: "set null" }),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    teacherId: integer("teacher_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
    tajweedScore: integer("tajweed_score").notNull().default(0),
    memorizationScore: integer("memorization_score").notNull().default(0),
    attentionScore: integer("attention_score").notNull().default(0),
    strengths: text("strengths"),
    improvements: text("improvements"),
    recommendations: text("recommendations"),
    homeworkAssigned: text("homework_assigned"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_evaluations_student_created").on(t.studentId, t.createdAt)],
);

export type Evaluation = typeof evaluationsTable.$inferSelect;
