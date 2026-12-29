import {
  pgTable,
  serial,
  integer,
  varchar,
  text,
  numeric,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { packagesTable } from "./packages";

export const discountCouponsTable = pgTable("discount_coupons", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  discountType: varchar("discount_type", { length: 20 })
    .notNull()
    .default("percent"),
  discountValue: numeric("discount_value", { precision: 10, scale: 2 }).notNull(),
  packageId: integer("package_id").references(() => packagesTable.id, {
    onDelete: "set null",
  }),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  minAmount: numeric("min_amount", { precision: 10, scale: 2 }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: integer("created_by").references(() => usersTable.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notificationCampaignsTable = pgTable(
  "notification_campaigns",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    category: varchar("category", { length: 40 })
      .notNull()
      .default("announcement"),
    segmentType: varchar("segment_type", { length: 60 }).notNull(),
    segmentConfig: text("segment_config").notNull().default("{}"),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body").notNull(),
    priority: varchar("priority", { length: 20 }).notNull().default("normal"),
    channels: text("channels").notNull().default('["in_app"]'),
    actionUrl: varchar("action_url", { length: 500 }),
    actionLabel: varchar("action_label", { length: 120 }),
    couponId: integer("coupon_id").references(() => discountCouponsTable.id, {
      onDelete: "set null",
    }),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    targetCount: integer("target_count").notNull().default(0),
    inAppSent: integer("in_app_sent").notNull().default(0),
    emailSent: integer("email_sent").notNull().default(0),
    whatsappSent: integer("whatsapp_sent").notNull().default(0),
    createdBy: integer("created_by").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_campaigns_status_scheduled").on(t.status, t.scheduledAt),
  ],
);

export const notificationAutomationRulesTable = pgTable(
  "notification_automation_rules",
  {
    id: serial("id").primaryKey(),
    key: varchar("key", { length: 60 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    triggerType: varchar("trigger_type", { length: 50 }).notNull(),
    thresholdDays: integer("threshold_days").notNull().default(7),
    cooldownDays: integer("cooldown_days").notNull().default(7),
    includeParents: boolean("include_parents").notNull().default(true),
    channels: text("channels").notNull().default('["in_app","email"]'),
    titleTemplate: varchar("title_template", { length: 255 }).notNull(),
    bodyTemplate: text("body_template").notNull(),
    actionUrl: varchar("action_url", { length: 500 }),
    actionLabel: varchar("action_label", { length: 120 }),
    couponId: integer("coupon_id").references(() => discountCouponsTable.id, {
      onDelete: "set null",
    }),
    isEnabled: boolean("is_enabled").notNull().default(true),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    totalTriggered: integer("total_triggered").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

export const notificationPreferencesTable = pgTable(
  "notification_preferences",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .unique()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    inAppEnabled: boolean("in_app_enabled").notNull().default(true),
    emailEnabled: boolean("email_enabled").notNull().default(true),
    whatsappEnabled: boolean("whatsapp_enabled").notNull().default(true),
    promotionsEnabled: boolean("promotions_enabled").notNull().default(true),
    sessionRemindersEnabled: boolean("session_reminders_enabled")
      .notNull()
      .default(true),
    billingAlertsEnabled: boolean("billing_alerts_enabled")
      .notNull()
      .default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

export const deviceTokensTable = pgTable(
  "device_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 512 }).notNull().unique(),
    platform: varchar("platform", { length: 20 }).notNull().default("android"),
    deviceName: varchar("device_name", { length: 120 }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("idx_device_tokens_user_id").on(t.userId)],
);

export type DiscountCoupon = typeof discountCouponsTable.$inferSelect;
export type NotificationCampaign = typeof notificationCampaignsTable.$inferSelect;
export type NotificationAutomationRule =
  typeof notificationAutomationRulesTable.$inferSelect;
export type NotificationPreference =
  typeof notificationPreferencesTable.$inferSelect;
export type DeviceToken = typeof deviceTokensTable.$inferSelect;
