import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import { db } from "@workspace/db";
import {
  discountCouponsTable,
  notificationAutomationRulesTable,
  notificationCampaignsTable,
  notificationPreferencesTable,
  notificationsTable,
  packagesTable,
  paymentsTable,
  sessionsTable,
  studentParentRelationsTable,
  studentProfilesTable,
  subscriptionsTable,
  usersTable,
  type DiscountCoupon,
  type NotificationAutomationRule,
} from "@workspace/db/schema";
import { sendEmail, sendWhatsApp } from "./delivery";
import { logger } from "./logger";
import { emitUserNotifications } from "./pushBus";

export const SAFE_ACTION_URL_RE = /^\/[A-Za-z0-9\-_/?=&%#]*$/;

export function sanitizeActionUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("//") || !SAFE_ACTION_URL_RE.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export const SEGMENT_TYPES = [
  "all",
  "role",
  "expiring_subscriptions",
  "expired_subscriptions",
  "no_subscription",
  "pending_payment",
  "package_holders",
  "inactive_students",
  "high_streak",
  "custom_users",
] as const;

export type SegmentType = (typeof SEGMENT_TYPES)[number];

export interface SegmentConfig {
  role?: "student" | "teacher" | "parent" | "admin";
  expiringWithinDays?: number;
  inactiveDays?: number;
  minStreak?: number;
  packageId?: number;
  userIds?: number[];
  includeParents?: boolean;
}

export interface ResolvedRecipient {
  userId: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  packageName?: string;
  daysLeft?: number;
  subscriptionEndDate?: string;
  streak?: number;
  reason: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function formatCouponDiscount(
  coupon: Pick<DiscountCoupon, "discountType" | "discountValue"> | null | undefined,
): string {
  if (!coupon) return "";
  const val = Number(coupon.discountValue);
  if (coupon.discountType === "percent") {
    return `${Number.isInteger(val) ? val : val.toFixed(1)}%`;
  }
  return `${Number.isInteger(val) ? val : val.toFixed(2)} ر.س`;
}

export function appendCouponToUrl(
  actionUrl: string | null,
  couponCode: string | null,
): string | null {
  const safe = sanitizeActionUrl(actionUrl);
  if (!safe || !couponCode) return safe;
  if (
    safe.startsWith("/dashboard/") &&
    safe.includes("billing") &&
    !safe.includes("coupon=")
  ) {
    const sep = safe.includes("?") ? "&" : "?";
    return `${safe}${sep}coupon=${encodeURIComponent(couponCode)}`;
  }
  return safe;
}

export function resolveActionUrlForRole(
  actionUrl: string | null,
  role: string,
): string | null {
  const safe = sanitizeActionUrl(actionUrl);
  if (!safe) return null;
  if (role === "parent" && safe.startsWith("/dashboard/student/billing")) {
    return safe.replace("/dashboard/student/billing", "/dashboard/parent/billing");
  }
  if (role === "parent" && safe.startsWith("/dashboard/student/sessions")) {
    return safe.replace("/dashboard/student/sessions", "/dashboard/parent/sessions");
  }
  return safe;
}

export function renderTemplate(
  tpl: string,
  vars: Record<string, string>,
): string {
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key: string) =>
    vars[key] !== undefined ? vars[key] : "",
  );
}

function parseChannelsJson(raw: string | null | undefined): string[] {
  if (!raw) return ["in_app"];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (c): c is string => c === "in_app" || c === "email" || c === "whatsapp",
      );
      return valid.length > 0 ? Array.from(new Set(valid)) : ["in_app"];
    }
  } catch {
    // ignore
  }
  return ["in_app"];
}

function parseSegmentConfigJson(raw: string | null | undefined): SegmentConfig {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as SegmentConfig) : {};
  } catch {
    return {};
  }
}

async function addLinkedParents(
  recipientMap: Map<number, ResolvedRecipient>,
  studentReasons: Map<
    number,
    {
      studentName: string;
      packageName?: string;
      daysLeft?: number;
      subscriptionEndDate?: string;
      reason: string;
    }
  >,
): Promise<void> {
  const studentIds = Array.from(studentReasons.keys());
  if (studentIds.length === 0) return;

  const links = await db
    .select({
      studentId: studentParentRelationsTable.studentId,
      parentId: usersTable.id,
      parentName: usersTable.name,
      parentEmail: usersTable.email,
      parentPhone: usersTable.phone,
      parentRole: usersTable.role,
    })
    .from(studentParentRelationsTable)
    .innerJoin(usersTable, eq(usersTable.id, studentParentRelationsTable.parentId))
    .where(
      and(
        inArray(studentParentRelationsTable.studentId, studentIds),
        eq(usersTable.isActive, true),
        isNull(usersTable.deletedAt),
      ),
    );

  for (const link of links) {
    if (recipientMap.has(link.parentId)) continue;
    const info = studentReasons.get(link.studentId);
    if (!info) continue;
    recipientMap.set(link.parentId, {
      userId: link.parentId,
      name: link.parentName,
      email: link.parentEmail,
      phone: link.parentPhone,
      role: link.parentRole,
      packageName: info.packageName,
      daysLeft: info.daysLeft,
      subscriptionEndDate: info.subscriptionEndDate,
      reason: `ولي أمر الطالب ${info.studentName} — ${info.reason}`,
    });
  }
}

export async function resolveSegmentRecipients(
  segmentType: SegmentType,
  config: SegmentConfig = {},
): Promise<ResolvedRecipient[]> {
  const now = new Date();
  const recipientMap = new Map<number, ResolvedRecipient>();

  if (segmentType === "all") {
    const users = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
      })
      .from(usersTable)
      .where(and(eq(usersTable.isActive, true), isNull(usersTable.deletedAt)));

    for (const u of users) {
      recipientMap.set(u.id, {
        userId: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        reason: "جميع المستخدمين النشطين",
      });
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "role") {
    const role = config.role ?? "student";
    const users = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
      })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.role, role),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      );
    const label =
      role === "student"
        ? "طالب نشط"
        : role === "teacher"
          ? "معلم نشط"
          : role === "parent"
            ? "ولي أمر نشط"
            : "مدير";
    for (const u of users) {
      recipientMap.set(u.id, {
        userId: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        reason: label,
      });
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "custom_users") {
    const ids = Array.from(
      new Set(
        (config.userIds ?? [])
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n > 0),
      ),
    ).slice(0, 500);
    if (ids.length === 0) return [];

    const users = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
      })
      .from(usersTable)
      .where(
        and(
          inArray(usersTable.id, ids),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      );
    for (const u of users) {
      recipientMap.set(u.id, {
        userId: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        reason: "اختيار مخصص",
      });
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "expiring_subscriptions") {
    const days = clampInt(config.expiringWithinDays, 7, 1, 90);
    const horizon = new Date(now.getTime() + days * DAY_MS);

    const rows = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        packageName: packagesTable.name,
        endDate: subscriptionsTable.endDate,
      })
      .from(subscriptionsTable)
      .innerJoin(usersTable, eq(usersTable.id, subscriptionsTable.studentId))
      .innerJoin(packagesTable, eq(packagesTable.id, subscriptionsTable.packageId))
      .where(
        and(
          eq(subscriptionsTable.status, "active"),
          gte(subscriptionsTable.endDate, now),
          lte(subscriptionsTable.endDate, horizon),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      )
      .orderBy(subscriptionsTable.endDate);

    const studentReasons = new Map<
      number,
      {
        studentName: string;
        packageName?: string;
        daysLeft?: number;
        subscriptionEndDate?: string;
        reason: string;
      }
    >();

    for (const r of rows) {
      if (!r.endDate || recipientMap.has(r.userId)) continue;
      const daysLeft = Math.max(
        0,
        Math.ceil((new Date(r.endDate).getTime() - now.getTime()) / DAY_MS),
      );
      const reason = `باقة ${r.packageName} · ${daysLeft === 0 ? "ينتهي اليوم" : `ينتهي خلال ${daysLeft} يوم`}`;
      recipientMap.set(r.userId, {
        userId: r.userId,
        name: r.name,
        email: r.email,
        phone: r.phone,
        role: r.role,
        packageName: r.packageName,
        daysLeft,
        subscriptionEndDate: new Date(r.endDate).toISOString(),
        reason,
      });
      studentReasons.set(r.userId, {
        studentName: r.name,
        packageName: r.packageName,
        daysLeft,
        subscriptionEndDate: new Date(r.endDate).toISOString(),
        reason,
      });
    }

    if (config.includeParents) {
      await addLinkedParents(recipientMap, studentReasons);
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "expired_subscriptions") {
    const activeSubs = await db
      .select({ studentId: subscriptionsTable.studentId })
      .from(subscriptionsTable)
      .where(
        and(
          eq(subscriptionsTable.status, "active"),
          gte(subscriptionsTable.endDate, now),
        ),
      );
    const activeSet = new Set(activeSubs.map((s) => s.studentId));

    const allSubs = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        status: subscriptionsTable.status,
        endDate: subscriptionsTable.endDate,
        packageName: packagesTable.name,
        createdAt: subscriptionsTable.createdAt,
      })
      .from(subscriptionsTable)
      .innerJoin(usersTable, eq(usersTable.id, subscriptionsTable.studentId))
      .innerJoin(packagesTable, eq(packagesTable.id, subscriptionsTable.packageId))
      .where(and(eq(usersTable.isActive, true), isNull(usersTable.deletedAt)))
      .orderBy(desc(subscriptionsTable.createdAt));

    const studentReasons = new Map<
      number,
      {
        studentName: string;
        packageName?: string;
        subscriptionEndDate?: string;
        reason: string;
      }
    >();

    for (const s of allSubs) {
      if (activeSet.has(s.userId) || recipientMap.has(s.userId)) continue;
      const isExpired =
        s.status === "cancelled" ||
        (s.endDate !== null && new Date(s.endDate).getTime() < now.getTime());
      if (!isExpired) continue;
      const reason =
        s.status === "cancelled"
          ? `اشتراك ملغي (${s.packageName})`
          : `اشتراك منتهي (${s.packageName})`;
      recipientMap.set(s.userId, {
        userId: s.userId,
        name: s.name,
        email: s.email,
        phone: s.phone,
        role: s.role,
        packageName: s.packageName,
        subscriptionEndDate: s.endDate ? new Date(s.endDate).toISOString() : undefined,
        reason,
      });
      studentReasons.set(s.userId, {
        studentName: s.name,
        packageName: s.packageName,
        subscriptionEndDate: s.endDate ? new Date(s.endDate).toISOString() : undefined,
        reason,
      });
    }

    if (config.includeParents) {
      await addLinkedParents(recipientMap, studentReasons);
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "no_subscription") {
    const activeSubs = await db
      .select({ studentId: subscriptionsTable.studentId })
      .from(subscriptionsTable)
      .where(eq(subscriptionsTable.status, "active"));
    const activeSet = new Set(activeSubs.map((s) => s.studentId));

    const students = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
      })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.role, "student"),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      );

    for (const s of students) {
      if (activeSet.has(s.userId)) continue;
      recipientMap.set(s.userId, {
        userId: s.userId,
        name: s.name,
        email: s.email,
        phone: s.phone,
        role: s.role,
        reason: "بدون اشتراك نشط حالياً",
      });
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "pending_payment") {
    const rows = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        invoiceNumber: paymentsTable.invoiceNumber,
        amount: paymentsTable.amount,
        packageName: packagesTable.name,
      })
      .from(paymentsTable)
      .innerJoin(usersTable, eq(usersTable.id, paymentsTable.studentId))
      .leftJoin(packagesTable, eq(packagesTable.id, paymentsTable.packageId))
      .where(
        and(
          eq(paymentsTable.status, "pending"),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      )
      .orderBy(desc(paymentsTable.createdAt));

    const studentReasons = new Map<
      number,
      { studentName: string; packageName?: string; reason: string }
    >();

    for (const r of rows) {
      if (recipientMap.has(r.userId)) continue;
      const reason = `فاتورة معلّقة ${r.invoiceNumber} (${Number(r.amount)} ر.س)`;
      recipientMap.set(r.userId, {
        userId: r.userId,
        name: r.name,
        email: r.email,
        phone: r.phone,
        role: r.role,
        packageName: r.packageName ?? undefined,
        reason,
      });
      studentReasons.set(r.userId, {
        studentName: r.name,
        packageName: r.packageName ?? undefined,
        reason,
      });
    }

    if (config.includeParents) {
      await addLinkedParents(recipientMap, studentReasons);
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "package_holders") {
    const pkgId =
      config.packageId && Number.isInteger(Number(config.packageId)) && Number(config.packageId) > 0
        ? Number(config.packageId)
        : null;
    const whereCond = pkgId
      ? and(
          eq(subscriptionsTable.status, "active"),
          eq(subscriptionsTable.packageId, pkgId),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        )
      : and(
          eq(subscriptionsTable.status, "active"),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        );

    const rows = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        packageName: packagesTable.name,
      })
      .from(subscriptionsTable)
      .innerJoin(usersTable, eq(usersTable.id, subscriptionsTable.studentId))
      .innerJoin(packagesTable, eq(packagesTable.id, subscriptionsTable.packageId))
      .where(whereCond);

    for (const r of rows) {
      if (recipientMap.has(r.userId)) continue;
      recipientMap.set(r.userId, {
        userId: r.userId,
        name: r.name,
        email: r.email,
        phone: r.phone,
        role: r.role,
        packageName: r.packageName,
        reason: `مشترك في باقة ${r.packageName}`,
      });
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "inactive_students") {
    const days = clampInt(config.inactiveDays, 14, 1, 180);
    const cutoff = new Date(now.getTime() - days * DAY_MS);

    const recentSessions = await db
      .select({ studentId: sessionsTable.studentId })
      .from(sessionsTable)
      .where(gte(sessionsTable.scheduledAt, cutoff));
    const activeSet = new Set(recentSessions.map((s) => s.studentId));

    const students = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
      })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.role, "student"),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      );

    for (const s of students) {
      if (activeSet.has(s.userId)) continue;
      recipientMap.set(s.userId, {
        userId: s.userId,
        name: s.name,
        email: s.email,
        phone: s.phone,
        role: s.role,
        reason: `لا توجد جلسات خلال آخر ${days} يوماً`,
      });
    }
    return Array.from(recipientMap.values());
  }

  if (segmentType === "high_streak") {
    const minStreak = clampInt(config.minStreak, 7, 1, 365);
    const rows = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        phone: usersTable.phone,
        role: usersTable.role,
        streak: studentProfilesTable.streak,
      })
      .from(studentProfilesTable)
      .innerJoin(usersTable, eq(usersTable.id, studentProfilesTable.userId))
      .where(
        and(
          gte(studentProfilesTable.streak, minStreak),
          eq(usersTable.isActive, true),
          isNull(usersTable.deletedAt),
        ),
      )
      .orderBy(desc(studentProfilesTable.streak));

    for (const r of rows) {
      recipientMap.set(r.userId, {
        userId: r.userId,
        name: r.name,
        email: r.email,
        phone: r.phone,
        role: r.role,
        streak: r.streak,
        reason: `سلسلة مواظبة ${r.streak} يوماً`,
      });
    }
    return Array.from(recipientMap.values());
  }

  return [];
}

export interface DispatchResult {
  alreadySent?: boolean;
  targetCount: number;
  inAppSent: number;
  emailSent: number;
  whatsappSent: number;
}

export async function dispatchCampaign(campaignId: number): Promise<DispatchResult> {
  const claimedRows = await db
    .update(notificationCampaignsTable)
    .set({ status: "sent", sentAt: new Date() })
    .where(
      and(
        eq(notificationCampaignsTable.id, campaignId),
        inArray(notificationCampaignsTable.status, ["draft", "scheduled"]),
      ),
    )
    .returning();

  const campaign = claimedRows[0];
  if (!campaign) {
    return {
      alreadySent: true,
      targetCount: 0,
      inAppSent: 0,
      emailSent: 0,
      whatsappSent: 0,
    };
  }

  const channels = parseChannelsJson(campaign.channels);
  const segConfig = parseSegmentConfigJson(campaign.segmentConfig);

  let coupon: DiscountCoupon | null = null;
  if (campaign.couponId) {
    const [c] = await db
      .select()
      .from(discountCouponsTable)
      .where(eq(discountCouponsTable.id, campaign.couponId))
      .limit(1);
    coupon = c ?? null;
  }

  const recipients = await resolveSegmentRecipients(
    campaign.segmentType as SegmentType,
    segConfig,
  );

  const userIds = recipients.map((r) => r.userId);
  const prefsMap = new Map<
    number,
    typeof notificationPreferencesTable.$inferSelect
  >();
  if (userIds.length > 0) {
    const prefs = await db
      .select()
      .from(notificationPreferencesTable)
      .where(inArray(notificationPreferencesTable.userId, userIds));
    for (const p of prefs) {
      prefsMap.set(p.userId, p);
    }
  }

  const notifType =
    campaign.category === "discount"
      ? "discount"
      : campaign.category === "renewal"
        ? "subscription"
        : campaign.category === "billing"
          ? "payment"
          : "campaign";

  const discountLabel = formatCouponDiscount(coupon);
  const couponCode = coupon?.code ?? null;

  let inAppSent = 0;
  let emailSent = 0;
  let whatsappSent = 0;
  const inAppRows: Array<typeof notificationsTable.$inferInsert> = [];
  const emailTasks: Array<{
    userId: number;
    to: string;
    subject: string;
    text: string;
  }> = [];
  const whatsappTasks: Array<{
    userId: number;
    to: string;
    body: string;
  }> = [];

  for (const r of recipients) {
    const pref = prefsMap.get(r.userId);
    if (campaign.category === "discount" && pref && !pref.promotionsEnabled) {
      continue;
    }

    const vars: Record<string, string> = {
      name: r.name,
      package: r.packageName ?? "باقتك الحالية",
      daysLeft: r.daysLeft !== undefined ? String(r.daysLeft) : "",
      coupon: couponCode ?? "",
      discount: discountLabel,
    };

    const renderedTitle = renderTemplate(campaign.title, vars).slice(0, 255);
    const renderedBody = renderTemplate(campaign.body, vars);
    const roleUrl = resolveActionUrlForRole(campaign.actionUrl, r.role);
    const finalUrl = appendCouponToUrl(roleUrl, couponCode);

    if (channels.includes("in_app") && (!pref || pref.inAppEnabled)) {
      inAppRows.push({
        userId: r.userId,
        type: notifType,
        title: renderedTitle,
        body: renderedBody,
        priority: campaign.priority || "normal",
        actionUrl: finalUrl,
        actionLabel: campaign.actionLabel || null,
        campaignId: campaign.id,
        couponCode,
      });
    }

    if (channels.includes("email") && (!pref || pref.emailEnabled)) {
      const couponFooter = couponCode
        ? `\n\nكود الخصم: ${couponCode} (${discountLabel})`
        : "";
      emailTasks.push({
        userId: r.userId,
        to: r.email,
        subject: renderedTitle,
        text: `${renderedBody}${couponFooter}`,
      });
    }

    if (
      channels.includes("whatsapp") &&
      r.phone &&
      r.phone.trim().length > 0 &&
      (!pref || pref.whatsappEnabled)
    ) {
      const couponLine = couponCode
        ? `\nكود الخصم: ${couponCode} (${discountLabel})`
        : "";
      whatsappTasks.push({
        userId: r.userId,
        to: r.phone,
        body: `${renderedTitle}\n${renderedBody}${couponLine}`,
      });
    }
  }

  if (inAppRows.length > 0) {
    const chunkSize = 200;
    for (let i = 0; i < inAppRows.length; i += chunkSize) {
      const inserted = await db
        .insert(notificationsTable)
        .values(inAppRows.slice(i, i + chunkSize))
        .returning();
      emitUserNotifications(inserted);
    }
    inAppSent = inAppRows.length;
  }

  for (const task of emailTasks) {
    await sendEmail({
      to: task.to,
      subject: task.subject,
      text: task.text,
      template: `campaign_${campaign.category}`,
      userId: task.userId,
    });
    emailSent++;
  }

  for (const task of whatsappTasks) {
    await sendWhatsApp({
      to: task.to,
      body: task.body,
      template: `campaign_${campaign.category}`,
      userId: task.userId,
    });
    whatsappSent++;
  }

  await db
    .update(notificationCampaignsTable)
    .set({
      targetCount: recipients.length,
      inAppSent,
      emailSent,
      whatsappSent,
    })
    .where(eq(notificationCampaignsTable.id, campaign.id));

  return {
    targetCount: recipients.length,
    inAppSent,
    emailSent,
    whatsappSent,
  };
}

const DEFAULT_AUTOMATION_RULES = [
  {
    key: "sub_expiring_7d",
    name: "تذكير قبل انتهاء الاشتراك بـ 7 أيام",
    description:
      "يُرسل تذكيراً ودياً للطالب وولي الأمر قبل انتهاء الباقة بسبعة أيام لتجديد الاشتراك دون انقطاع.",
    triggerType: "subscription_expiring",
    thresholdDays: 7,
    cooldownDays: 7,
    includeParents: true,
    channels: JSON.stringify(["in_app", "email"]),
    titleTemplate: "اشتراكك في {{package}} ينتهي خلال {{daysLeft}} أيام",
    bodyTemplate:
      "مرحباً {{name}}، اقترب موعد تجديد اشتراكك في {{package}}. يمكنك التجديد الآن لضمان استمرار حلقاتك القرآنية دون انقطاع.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "تجديد الاشتراك",
    isEnabled: true,
  },
  {
    key: "sub_expiring_3d",
    name: "تنبيه عاجل قبل انتهاء الاشتراك بـ 3 أيام",
    description:
      "تنبيه ذو أولوية عالية قبل انتهاء الاشتراك بـ 3 أيام مع إمكانية ربط كود خصم للتجديد المبكر.",
    triggerType: "subscription_expiring",
    thresholdDays: 3,
    cooldownDays: 5,
    includeParents: true,
    channels: JSON.stringify(["in_app", "email", "whatsapp"]),
    titleTemplate: "تنبيه عاجل: متبقٍ {{daysLeft}} أيام على انتهاء اشتراكك",
    bodyTemplate:
      "مرحباً {{name}}، نود تذكيرك بأن اشتراك {{package}} سينتهي قريباً. جدّد الآن وحافظ على تقدمك ومواعيد معلمك.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "جدّد الآن",
    isEnabled: true,
  },
  {
    key: "sub_expired_winback",
    name: "حملة استعادة الاشتراكات المنتهية",
    description:
      "يُرسل عرض عودة مخصص للطلاب الذين انتهت اشتراكاتهم أو أُلغيت. اربطه بكوبون خصم قبل التفعيل.",
    triggerType: "subscription_expired",
    thresholdDays: 1,
    cooldownDays: 14,
    includeParents: true,
    channels: JSON.stringify(["in_app", "email"]),
    titleTemplate: "اشتقنا لك في أكاديمية عاكفين — عرض خاص للعودة",
    bodyTemplate:
      "مرحباً {{name}}، نرحب بعودتك لإكمال رحلتك مع القرآن الكريم. جدّد اشتراكك الآن واستفد من العرض المتاح.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "تفعيل العرض",
    isEnabled: false,
  },
  {
    key: "student_inactive_14d",
    name: "تذكير الطلاب المنقطعين",
    description:
      "يتابع الطلاب الذين لم يحضروا أو يُجدول لهم جلسات خلال آخر 14 يوماً لتشجيعهم على العودة.",
    triggerType: "student_inactive",
    thresholdDays: 14,
    cooldownDays: 14,
    includeParents: false,
    channels: JSON.stringify(["in_app"]),
    titleTemplate: "لا تفوّت وردك القرآني هذا الأسبوع",
    bodyTemplate:
      "مرحباً {{name}}، لاحظنا توقفك عن الجلسات منذ مدة. يسعدنا عودتك وحجز موعدك القادم مع معلمك.",
    actionUrl: "/dashboard/student/sessions",
    actionLabel: "عرض الجدول",
    isEnabled: true,
  },
];

export async function ensureDefaultAutomationRules(): Promise<void> {
  for (const rule of DEFAULT_AUTOMATION_RULES) {
    await db
      .insert(notificationAutomationRulesTable)
      .values(rule)
      .onConflictDoNothing({ target: notificationAutomationRulesTable.key });
  }
}

export async function runAutomationRule(ruleId: number): Promise<{
  triggeredCount: number;
  emailSent: number;
  whatsappSent: number;
}> {
  const [rule] = await db
    .select()
    .from(notificationAutomationRulesTable)
    .where(eq(notificationAutomationRulesTable.id, ruleId))
    .limit(1);

  if (!rule) {
    return { triggeredCount: 0, emailSent: 0, whatsappSent: 0 };
  }

  let segmentType: SegmentType = "expiring_subscriptions";
  const segConfig: SegmentConfig = { includeParents: rule.includeParents };
  if (rule.triggerType === "subscription_expiring") {
    segmentType = "expiring_subscriptions";
    segConfig.expiringWithinDays = rule.thresholdDays;
  } else if (rule.triggerType === "subscription_expired") {
    segmentType = "expired_subscriptions";
  } else if (rule.triggerType === "student_inactive") {
    segmentType = "inactive_students";
    segConfig.inactiveDays = rule.thresholdDays;
  } else if (rule.triggerType === "pending_payment") {
    segmentType = "pending_payment";
  }

  const recipients = await resolveSegmentRecipients(segmentType, segConfig);
  const autoType = `auto:${rule.key}`;
  const cooldownCutoff = new Date(Date.now() - Math.max(1, rule.cooldownDays) * DAY_MS);

  let coupon: DiscountCoupon | null = null;
  if (rule.couponId) {
    const [c] = await db
      .select()
      .from(discountCouponsTable)
      .where(
        and(
          eq(discountCouponsTable.id, rule.couponId),
          eq(discountCouponsTable.isActive, true),
        ),
      )
      .limit(1);
    if (c && (!c.expiresAt || new Date(c.expiresAt).getTime() > Date.now())) {
      coupon = c;
    }
  }

  const channels = parseChannelsJson(rule.channels);
  const discountLabel = formatCouponDiscount(coupon);
  const couponCode = coupon?.code ?? null;
  const userIds = recipients.map((r) => r.userId);

  const recentSet = new Set<number>();
  const prefsMap = new Map<
    number,
    typeof notificationPreferencesTable.$inferSelect
  >();

  if (userIds.length > 0) {
    const [recentRows, prefsRows] = await Promise.all([
      db
        .select({ userId: notificationsTable.userId })
        .from(notificationsTable)
        .where(
          and(
            eq(notificationsTable.type, autoType),
            inArray(notificationsTable.userId, userIds),
            gte(notificationsTable.createdAt, cooldownCutoff),
          ),
        ),
      db
        .select()
        .from(notificationPreferencesTable)
        .where(inArray(notificationPreferencesTable.userId, userIds)),
    ]);
    for (const row of recentRows) recentSet.add(row.userId);
    for (const p of prefsRows) prefsMap.set(p.userId, p);
  }

  let triggeredCount = 0;
  let emailSent = 0;
  let whatsappSent = 0;
  const inAppRows: Array<typeof notificationsTable.$inferInsert> = [];
  const emailTasks: Array<{
    userId: number;
    to: string;
    subject: string;
    text: string;
  }> = [];
  const whatsappTasks: Array<{
    userId: number;
    to: string;
    body: string;
  }> = [];

  for (const r of recipients) {
    if (recentSet.has(r.userId)) continue;
    const pref = prefsMap.get(r.userId);

    const isBillingRule =
      rule.triggerType === "subscription_expiring" ||
      rule.triggerType === "subscription_expired" ||
      rule.triggerType === "pending_payment";

    if (isBillingRule && pref && !pref.billingAlertsEnabled) continue;
    if (!isBillingRule && pref && !pref.sessionRemindersEnabled) continue;

    const vars: Record<string, string> = {
      name: r.name,
      package: r.packageName ?? "باقتك",
      daysLeft: r.daysLeft !== undefined ? String(r.daysLeft) : "",
      coupon: couponCode ?? "",
      discount: discountLabel,
    };
    const title = renderTemplate(rule.titleTemplate, vars).slice(0, 255);
    const body = renderTemplate(rule.bodyTemplate, vars);
    const finalUrl = appendCouponToUrl(
      resolveActionUrlForRole(rule.actionUrl, r.role),
      couponCode,
    );

    if (channels.includes("in_app") && (!pref || pref.inAppEnabled)) {
      inAppRows.push({
        userId: r.userId,
        type: autoType,
        title,
        body,
        priority: rule.thresholdDays <= 3 && isBillingRule ? "urgent" : "high",
        actionUrl: finalUrl,
        actionLabel: rule.actionLabel || null,
        couponCode,
      });
    }
    if (channels.includes("email") && (!pref || pref.emailEnabled)) {
      const couponFooter = couponCode
        ? `\n\nكود الخصم: ${couponCode} (${discountLabel})`
        : "";
      emailTasks.push({
        userId: r.userId,
        to: r.email,
        subject: title,
        text: `${body}${couponFooter}`,
      });
    }
    if (
      channels.includes("whatsapp") &&
      r.phone &&
      r.phone.trim().length > 0 &&
      (!pref || pref.whatsappEnabled)
    ) {
      const couponLine = couponCode
        ? `\nكود الخصم: ${couponCode} (${discountLabel})`
        : "";
      whatsappTasks.push({
        userId: r.userId,
        to: r.phone,
        body: `${title}\n${body}${couponLine}`,
      });
    }
    triggeredCount++;
  }

  if (inAppRows.length > 0) {
    const inserted = await db
      .insert(notificationsTable)
      .values(inAppRows)
      .returning();
    emitUserNotifications(inserted);
  }
  for (const task of emailTasks) {
    await sendEmail({
      to: task.to,
      subject: task.subject,
      text: task.text,
      template: autoType,
      userId: task.userId,
    });
    emailSent++;
  }
  for (const task of whatsappTasks) {
    await sendWhatsApp({
      to: task.to,
      body: task.body,
      template: autoType,
      userId: task.userId,
    });
    whatsappSent++;
  }

  await db
    .update(notificationAutomationRulesTable)
    .set({
      lastRunAt: new Date(),
      totalTriggered: sql`${notificationAutomationRulesTable.totalTriggered} + ${triggeredCount}`,
      updatedAt: new Date(),
    })
    .where(eq(notificationAutomationRulesTable.id, rule.id));

  return { triggeredCount, emailSent, whatsappSent };
}

export async function processScheduledCampaigns(): Promise<void> {
  const due = await db
    .select({ id: notificationCampaignsTable.id })
    .from(notificationCampaignsTable)
    .where(
      and(
        eq(notificationCampaignsTable.status, "scheduled"),
        lte(notificationCampaignsTable.scheduledAt, new Date()),
      ),
    )
    .limit(20);

  for (const c of due) {
    try {
      await dispatchCampaign(c.id);
    } catch (err) {
      logger.warn({ err, campaignId: c.id }, "Scheduled campaign dispatch failed");
    }
  }
}

export async function runAllEnabledAutomations(): Promise<void> {
  await ensureDefaultAutomationRules();
  const enabled: Array<Pick<NotificationAutomationRule, "id">> = await db
    .select({ id: notificationAutomationRulesTable.id })
    .from(notificationAutomationRulesTable)
    .where(eq(notificationAutomationRulesTable.isEnabled, true));

  for (const rule of enabled) {
    try {
      await runAutomationRule(rule.id);
    } catch (err) {
      logger.warn({ err, ruleId: rule.id }, "Automation rule run failed");
    }
  }
}
