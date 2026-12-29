import { pgTable, serial, integer, text, timestamp, boolean, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const messagesTable = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    fromUserId: integer("from_user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    toUserId: integer("to_user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_messages_from_to_created").on(t.fromUserId, t.toUserId, t.createdAt),
    index("idx_messages_to_read").on(t.toUserId, t.read),
  ],
);

export type Message = typeof messagesTable.$inferSelect;
