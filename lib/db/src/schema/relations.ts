import { pgTable, serial, integer, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const studentParentRelationsTable = pgTable(
  "student_parent_relations",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    parentId: integer("parent_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_student_parent").on(t.studentId, t.parentId),
    index("idx_student_parent_parent_id").on(t.parentId),
  ],
);

export type StudentParentRelation = typeof studentParentRelationsTable.$inferSelect;
