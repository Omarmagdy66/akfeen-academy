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
import { homeworkSubmissionsTable } from "./homework";

export const trialBookingsTable = pgTable(
  "trial_bookings",
  {
    id: serial("id").primaryKey(),
    visitorName: varchar("visitor_name", { length: 255 }).notNull(),
    visitorEmail: varchar("visitor_email", { length: 255 }).notNull(),
    visitorPhone: varchar("visitor_phone", { length: 50 }).notNull(),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    timezone: varchar("timezone", { length: 80 }).notNull().default("Asia/Riyadh"),
    notes: text("notes"),
    status: varchar("status", { length: 30 }).notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_trial_bookings_teacher_date").on(t.teacherId, t.scheduledAt)],
);

export const hifzPlansTable = pgTable("hifz_plans", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id")
    .notNull()
    .unique()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  goalTitle: varchar("goal_title", { length: 255 }).notNull(),
  targetSurahStart: integer("target_surah_start").notNull().default(78),
  targetSurahEnd: integer("target_surah_end").notNull().default(114),
  dailyNewPages: varchar("daily_new_pages", { length: 16 }).notNull().default("0.5"),
  dailyNearReviewPages: varchar("daily_near_review_pages", { length: 16 })
    .notNull()
    .default("2"),
  dailyFarReviewPages: varchar("daily_far_review_pages", { length: 16 })
    .notNull()
    .default("5"),
  targetDays: integer("target_days").notNull().default(30),
  completedDays: integer("completed_days").notNull().default(0),
  lastCheckinDate: varchar("last_checkin_date", { length: 20 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const audioFeedbackMarkersTable = pgTable(
  "audio_feedback_markers",
  {
    id: serial("id").primaryKey(),
    submissionId: integer("submission_id")
      .notNull()
      .references(() => homeworkSubmissionsTable.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    timestampSeconds: integer("timestamp_seconds").notNull().default(0),
    category: varchar("category", { length: 30 }).notNull().default("tajweed"),
    comment: text("comment").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_audio_markers_sub").on(t.submissionId, t.timestampSeconds)],
);

export type TrialBooking = typeof trialBookingsTable.$inferSelect;
export type HifzPlan = typeof hifzPlansTable.$inferSelect;
export type AudioFeedbackMarker = typeof audioFeedbackMarkersTable.$inferSelect;
