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

export const deliveryLogsTable = pgTable(
  "delivery_logs",
  {
    id: serial("id").primaryKey(),
    channel: varchar("channel", { length: 20 }).notNull(),
    recipient: varchar("recipient", { length: 255 }).notNull(),
    userId: integer("user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    template: varchar("template", { length: 60 }).notNull(),
    subject: varchar("subject", { length: 255 }),
    body: text("body").notNull(),
    provider: varchar("provider", { length: 30 }).notNull(),
    status: varchar("status", { length: 20 }).notNull(),
    providerMessageId: varchar("provider_message_id", { length: 255 }),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_delivery_logs_channel_created").on(t.channel, t.createdAt)],
);

export type DeliveryLog = typeof deliveryLogsTable.$inferSelect;
