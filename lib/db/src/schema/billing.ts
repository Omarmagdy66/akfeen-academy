import {
  pgTable,
  serial,
  integer,
  varchar,
  text,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { packagesTable, subscriptionsTable } from "./packages";

export const paymentsTable = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    invoiceNumber: varchar("invoice_number", { length: 40 }).notNull().unique(),
    studentId: integer("student_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    payerId: integer("payer_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    subscriptionId: integer("subscription_id").references(
      () => subscriptionsTable.id,
      { onDelete: "set null" },
    ),
    packageId: integer("package_id").references(() => packagesTable.id, {
      onDelete: "set null",
    }),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    couponCode: varchar("coupon_code", { length: 50 }),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    currency: varchar("currency", { length: 10 }).notNull().default("SAR"),
    provider: varchar("provider", { length: 30 })
      .notNull()
      .default("bank_transfer"),
    providerRef: varchar("provider_ref", { length: 255 }),
    status: varchar("status", { length: 30 }).notNull().default("pending"),
    notes: text("notes"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_payments_student_created").on(t.studentId, t.createdAt),
    index("idx_payments_status").on(t.status),
  ],
);

export const teacherPayoutsTable = pgTable(
  "teacher_payouts",
  {
    id: serial("id").primaryKey(),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    sessionsCount: integer("sessions_count").notNull().default(0),
    ratePerSession: numeric("rate_per_session", { precision: 10, scale: 2 })
      .notNull()
      .default("50.00"),
    bonusAmount: numeric("bonus_amount", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("SAR"),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    reference: varchar("reference", { length: 255 }),
    notes: text("notes"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_teacher_payouts_teacher_created").on(t.teacherId, t.createdAt),
  ],
);

export type Payment = typeof paymentsTable.$inferSelect;
export type TeacherPayout = typeof teacherPayoutsTable.$inferSelect;
