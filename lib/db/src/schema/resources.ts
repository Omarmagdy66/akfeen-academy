import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const teachingResourcesTable = pgTable("teaching_resources", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 50 }).notNull().default("tajweed_book"),
  fileUrl: varchar("file_url", { length: 500 }).notNull(),
  fileType: varchar("file_type", { length: 30 }).notNull().default("pdf"),
  fileSizeBytes: integer("file_size_bytes").notNull().default(0),
  uploadedBy: integer("uploaded_by")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type TeachingResource = typeof teachingResourcesTable.$inferSelect;
export type InsertTeachingResource = typeof teachingResourcesTable.$inferInsert;
