import { pgTable, serial, integer, varchar, text, timestamp, boolean, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const notificationsTable = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 50 }).notNull().default("info"),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body").notNull(),
    priority: varchar("priority", { length: 20 }).notNull().default("normal"),
    actionUrl: varchar("action_url", { length: 500 }),
    actionLabel: varchar("action_label", { length: 120 }),
    campaignId: integer("campaign_id"),
    couponCode: varchar("coupon_code", { length: 50 }),
    relatedId: integer("related_id"),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_notifications_user_read_created").on(t.userId, t.read, t.createdAt),
    index("idx_notifications_campaign_id").on(t.campaignId),
  ],
);

export type Notification = typeof notificationsTable.$inferSelect;
