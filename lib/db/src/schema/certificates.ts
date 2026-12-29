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

export const certificatesTable = pgTable(
  "certificates",
  {
    id: serial("id").primaryKey(),
    verificationCode: varchar("verification_code", { length: 32 })
      .notNull()
      .unique(),
    studentId: integer("student_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    teacherId: integer("teacher_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    issuedById: integer("issued_by_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    category: varchar("category", { length: 40 }).notNull().default("hifz"),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    grade: varchar("grade", { length: 50 }).notNull().default("ممتاز"),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_certificates_student_issued").on(t.studentId, t.issuedAt),
  ],
);

export type Certificate = typeof certificatesTable.$inferSelect;
