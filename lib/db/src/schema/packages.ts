import { pgTable, serial, integer, varchar, text, timestamp, boolean, numeric, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const packagesTable = pgTable("packages", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  sessionsPerWeek: integer("sessions_per_week").notNull().default(3),
  sessionDurationMinutes: integer("session_duration_minutes").notNull().default(45),
  priceMonthly: numeric("price_monthly", { precision: 10, scale: 2 }).notNull().default("0"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subscriptionsTable = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    packageId: integer("package_id").notNull().references(() => packagesTable.id),
    startDate: timestamp("start_date", { withTimezone: true }).notNull().defaultNow(),
    endDate: timestamp("end_date", { withTimezone: true }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_subscriptions_student_status").on(t.studentId, t.status)],
);

export type Package = typeof packagesTable.$inferSelect;
export type Subscription = typeof subscriptionsTable.$inferSelect;
