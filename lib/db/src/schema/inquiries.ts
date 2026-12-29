import { pgTable, serial, varchar, text, timestamp, index } from "drizzle-orm/pg-core";

export const contactInquiriesTable = pgTable(
  "contact_inquiries",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 50 }),
    subject: varchar("subject", { length: 100 }).notNull(),
    message: text("message").notNull(),
    status: varchar("status", { length: 20 }).notNull().default("new"),
    adminNotes: text("admin_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_contact_inquiries_status_created").on(t.status, t.createdAt)],
);

export type ContactInquiry = typeof contactInquiriesTable.$inferSelect;
