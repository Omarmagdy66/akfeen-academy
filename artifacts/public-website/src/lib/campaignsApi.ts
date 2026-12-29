export type SegmentType =
  | "all"
  | "role"
  | "expiring_subscriptions"
  | "expired_subscriptions"
  | "no_subscription"
  | "pending_payment"
  | "package_holders"
  | "inactive_students"
  | "high_streak"
  | "custom_users";

export type ChannelType = "in_app" | "email" | "whatsapp";
export type CampaignCategory =
  | "announcement"
  | "renewal"
  | "discount"
  | "engagement"
  | "billing";
export type NotificationPriority = "normal" | "high" | "urgent";

export interface RichNotification {
  id: number;
  userId: number;
  type: string;
  title: string;
  body: string;
  priority?: NotificationPriority | string;
  actionUrl?: string | null;
  actionLabel?: string | null;
  campaignId?: number | null;
  couponCode?: string | null;
  relatedId?: number | null;
  read: boolean;
  createdAt: string;
}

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

export interface NotificationOverview {
  kpis: {
    totalNotificationsSent: number;
    unreadNotifications: number;
    readRatePct: number;
    campaignsSent: number;
    campaignsScheduled: number;
    activeCoupons: number;
    totalCouponUses: number;
    enabledAutomations: number;
  };
  segments: {
    expiring7d: number;
    expiring3d: number;
    expired: number;
    noSubscription: number;
    pendingPayment: number;
    inactive14d: number;
    highStreak: number;
  };
}

export interface DiscountCouponItem {
  id: number;
  code: string;
  title: string;
  description: string | null;
  discountType: "percent" | "fixed";
  discountValue: string;
  discountLabel: string;
  packageId: number | null;
  packageName: string | null;
  maxUses: number | null;
  usedCount: number;
  minAmount: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CampaignItem {
  id: number;
  name: string;
  category: CampaignCategory;
  segmentType: SegmentType;
  segmentConfig: SegmentConfig;
  title: string;
  body: string;
  priority: NotificationPriority;
  channels: ChannelType[];
  actionUrl: string | null;
  actionLabel: string | null;
  couponId: number | null;
  coupon: {
    code: string;
    title: string | null;
    discountLabel: string;
  } | null;
  status: "draft" | "scheduled" | "sent" | "cancelled";
  scheduledAt: string | null;
  sentAt: string | null;
  targetCount: number;
  inAppSent: number;
  emailSent: number;
  whatsappSent: number;
  readCount: number;
  readRatePct: number;
  createdAt: string;
}

export interface AutomationRuleItem {
  id: number;
  key: string;
  name: string;
  description: string | null;
  triggerType: string;
  thresholdDays: number;
  cooldownDays: number;
  includeParents: boolean;
  channels: ChannelType[];
  titleTemplate: string;
  bodyTemplate: string;
  actionUrl: string | null;
  actionLabel: string | null;
  couponId: number | null;
  coupon: { code: string; discountLabel: string } | null;
  isEnabled: boolean;
  lastRunAt: string | null;
  totalTriggered: number;
}

export interface NotificationPreferences {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  promotionsEnabled: boolean;
  sessionRemindersEnabled: boolean;
  billingAlertsEnabled: boolean;
}

export interface ValidateCouponResponse {
  valid: true;
  coupon: {
    id: number;
    code: string;
    title: string;
    discountType: "percent" | "fixed";
    discountValue: string;
  };
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
}

export const SAFE_ACTION_URL_RE = /^\/[A-Za-z0-9\-_/?=&%#]*$/;

export function isSafeInternalActionUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.startsWith("//") &&
    SAFE_ACTION_URL_RE.test(trimmed)
  );
}

async function jsonReq<T>(url: string, init?: RequestInit): Promise<T> {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${base}${url}`, {
    credentials: "include",
    ...init,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error ?? data?.message ?? "حدث خطأ غير متوقع");
  }
  return data as T;
}

export const fetchNotificationOverview = () =>
  jsonReq<NotificationOverview>("/api/admin/notifications/overview");

export const previewNotificationSegment = (
  segmentType: SegmentType,
  segmentConfig: SegmentConfig,
) =>
  jsonReq<{ count: number; sample: ResolvedRecipient[] }>(
    "/api/admin/notifications/segments/preview",
    {
      method: "POST",
      body: JSON.stringify({ segmentType, segmentConfig }),
    },
  );

export const fetchCampaigns = () =>
  jsonReq<{ campaigns: CampaignItem[] }>("/api/admin/notifications/campaigns");

export const createCampaign = (payload: {
  name: string;
  category: CampaignCategory;
  segmentType: SegmentType;
  segmentConfig: SegmentConfig;
  title: string;
  body: string;
  priority: NotificationPriority;
  channels: ChannelType[];
  actionUrl?: string | null;
  actionLabel?: string | null;
  couponId?: number | null;
  mode: "send_now" | "schedule" | "draft";
  scheduledAt?: string | null;
}) =>
  jsonReq<{
    campaign: CampaignItem;
    dispatch?: {
      targetCount: number;
      inAppSent: number;
      emailSent: number;
      whatsappSent: number;
    };
  }>("/api/admin/notifications/campaigns", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const sendCampaignNow = (id: number) =>
  jsonReq<{
    ok: true;
    dispatch: {
      targetCount: number;
      inAppSent: number;
      emailSent: number;
      whatsappSent: number;
    };
  }>(`/api/admin/notifications/campaigns/${id}/send`, { method: "POST" });

export const cancelCampaign = (id: number) =>
  jsonReq<{ ok: true }>(`/api/admin/notifications/campaigns/${id}/cancel`, {
    method: "PATCH",
  });

export const deleteCampaign = (id: number) =>
  jsonReq<{ ok: true }>(`/api/admin/notifications/campaigns/${id}`, {
    method: "DELETE",
  });

export const fetchCoupons = () =>
  jsonReq<{ coupons: DiscountCouponItem[] }>("/api/admin/coupons");

export const createCoupon = (payload: {
  code: string;
  title: string;
  description?: string | null;
  discountType: "percent" | "fixed";
  discountValue: number;
  packageId?: number | null;
  maxUses?: number | null;
  minAmount?: number | null;
  expiresAt?: string | null;
}) =>
  jsonReq<{ coupon: DiscountCouponItem }>("/api/admin/coupons", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateCoupon = (
  id: number,
  payload: {
    title?: string;
    isActive?: boolean;
    maxUses?: number | null;
    expiresAt?: string | null;
  },
) =>
  jsonReq<{ coupon: DiscountCouponItem }>(`/api/admin/coupons/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteCoupon = (id: number) =>
  jsonReq<{ ok: true; deleted?: boolean; deactivated?: boolean }>(
    `/api/admin/coupons/${id}`,
    { method: "DELETE" },
  );

export const fetchAutomations = () =>
  jsonReq<{ rules: AutomationRuleItem[] }>(
    "/api/admin/notifications/automations",
  );

export const updateAutomation = (
  id: number,
  payload: Partial<{
    isEnabled: boolean;
    thresholdDays: number;
    cooldownDays: number;
    includeParents: boolean;
    channels: ChannelType[];
    titleTemplate: string;
    bodyTemplate: string;
    actionUrl: string | null;
    actionLabel: string | null;
    couponId: number | null;
  }>,
) =>
  jsonReq<{ rule: AutomationRuleItem }>(
    `/api/admin/notifications/automations/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );

export const runAutomationNow = (id: number) =>
  jsonReq<{
    ok: true;
    triggeredCount: number;
    emailSent: number;
    whatsappSent: number;
  }>(`/api/admin/notifications/automations/${id}/run`, { method: "POST" });

export const fetchNotificationPreferences = () =>
  jsonReq<{ preferences: NotificationPreferences }>(
    "/api/notifications/preferences",
  );

export const updateNotificationPreferences = (
  payload: Partial<NotificationPreferences>,
) =>
  jsonReq<{ preferences: NotificationPreferences }>(
    "/api/notifications/preferences",
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );

export const validateBillingCoupon = (code: string, packageId: number) =>
  jsonReq<ValidateCouponResponse>("/api/billing/validate-coupon", {
    method: "POST",
    body: JSON.stringify({ code, packageId }),
  });

export const createCheckoutWithCoupon = (payload: {
  packageId: number;
  studentId?: number;
  provider: "stripe" | "moyasar" | "bank_transfer";
  reference?: string;
  notes?: string;
  couponCode?: string;
}) =>
  jsonReq<{
    payment: {
      id: number;
      invoiceNumber: string;
      amount: string;
      couponCode?: string | null;
      discountAmount?: string | null;
    };
    checkoutUrl?: string | null;
  }>("/api/billing/checkout", {
    method: "POST",
    body: JSON.stringify(payload),
  });
