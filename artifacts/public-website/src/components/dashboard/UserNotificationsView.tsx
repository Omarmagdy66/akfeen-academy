import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCheck,
  Trash2,
  Tag,
  Copy,
  ArrowLeft,
  SlidersHorizontal,
  Bell,
  Save,
} from "lucide-react";
import {
  useGetNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  useDeleteNotification,
  getGetNotificationsQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout, { type NavItem } from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { formatArabicShortDate, formatArabicTime } from "@/lib/apiHelpers";
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
  isSafeInternalActionUrl,
  type NotificationPreferences,
  type RichNotification,
} from "@/lib/campaignsApi";
import { useToast } from "@/hooks/use-toast";

const typeLabelAr: Record<string, string> = {
  discount: "عرض / خصم",
  subscription: "اشتراك",
  campaign: "إعلان",
  session_reminder: "تذكير جلسة",
  session: "جلسة",
  homework: "واجب",
  evaluation: "تقييم",
  payment: "دفع",
  payout: "مستحقات",
  certificate: "شهادة",
  warning: "تنبيه",
  info: "عام",
};

const typeBadgeCls: Record<string, string> = {
  discount: "bg-emerald-500/15 border-emerald-500/35 text-emerald-300",
  subscription: "bg-amber-500/15 border-amber-500/35 text-amber-300",
  campaign: "bg-blue-500/15 border-blue-500/35 text-blue-300",
  session_reminder: "bg-purple-500/15 border-purple-500/35 text-purple-300",
  warning: "bg-red-500/15 border-red-500/35 text-red-300",
};

const priorityBorderCls: Record<string, string> = {
  urgent: "border-r-4 border-r-red-400",
  high: "border-r-4 border-r-[#C9A84C]",
};

interface Props {
  navItems: NavItem[];
  roleLabel: string;
  roleBadgeClass: string;
}

export default function UserNotificationsView({
  navItems,
  roleLabel,
  roleBadgeClass,
}: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data, isLoading, isError, refetch } = useGetNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteNotif = useDeleteNotification();

  const { data: prefsData, isLoading: prefsLoading } = useQuery({
    queryKey: ["/api/notifications/preferences"],
    queryFn: fetchNotificationPreferences,
  });

  const [section, setSection] = useState<"inbox" | "preferences">("inbox");
  const [tab, setTab] = useState<"all" | "unread" | "discount" | "subscription">("all");
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    inAppEnabled: true,
    emailEnabled: true,
    whatsappEnabled: true,
    promotionsEnabled: true,
    sessionRemindersEnabled: true,
    billingAlertsEnabled: true,
  });

  useEffect(() => {
    if (prefsData?.preferences) {
      setPrefs(prefsData.preferences);
    }
  }, [prefsData]);

  const notifications = (data?.notifications ?? []) as RichNotification[];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const filtered = notifications.filter((n) => {
    if (tab === "all") return true;
    if (tab === "unread") return !n.read;
    if (tab === "subscription") {
      return n.type === "subscription" || n.type.startsWith("auto:sub_") || n.type === "payment";
    }
    return n.type === tab;
  });

  const handleMarkOne = async (id: number) => {
    try {
      await markRead.mutateAsync({ id });
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
    } catch {
      toast({ variant: "destructive", title: "تعذر تحديث الإشعار" });
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllRead.mutateAsync();
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
      toast({ title: "تم تحديد جميع الإشعارات كمقروءة" });
    } catch {
      toast({ variant: "destructive", title: "تعذر التحديث" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteNotif.mutateAsync({ id });
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
      toast({ title: "تم حذف الإشعار" });
    } catch {
      toast({ variant: "destructive", title: "تعذر حذف الإشعار" });
    }
  };

  const handleCopyCoupon = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast({ title: `تم نسخ كود الخصم: ${code}` });
    } catch {
      toast({ title: `كود الخصم: ${code}` });
    }
  };

  const handleActionClick = async (n: RichNotification) => {
    if (!n.read) {
      await markRead.mutateAsync({ id: n.id }).catch(() => undefined);
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
    }
    if (isSafeInternalActionUrl(n.actionUrl)) {
      navigate(n.actionUrl);
    }
  };

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const res = await updateNotificationPreferences(prefs);
      setPrefs(res.preferences);
      qc.invalidateQueries({ queryKey: ["/api/notifications/preferences"] });
      toast({ title: "تم حفظ تفضيلات الإشعارات بنجاح" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر حفظ التفضيلات",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const prefItems: Array<{
    key: keyof NotificationPreferences;
    label: string;
    desc: string;
  }> = [
    {
      key: "inAppEnabled",
      label: "إشعارات داخل المنصة",
      desc: "استلام التنبيهات والرسائل داخل جرس الإشعارات باللوحة.",
    },
    {
      key: "emailEnabled",
      label: "البريد الإلكتروني",
      desc: "استلام التذكيرات والملخصات والعروض عبر البريد المسجّل.",
    },
    {
      key: "whatsappEnabled",
      label: "رسائل واتساب",
      desc: "استلام التنبيهات العاجلة وتذكير تجديد الاشتراك على واتساب.",
    },
    {
      key: "billingAlertsEnabled",
      label: "تنبيهات الاشتراك والفواتير",
      desc: "التذكير قبل انتهاء الباقة ومتابعة حالة المدفوعات.",
    },
    {
      key: "sessionRemindersEnabled",
      label: "تذكيرات الحلقات والمتابعة",
      desc: "التنبيه قبل موعد الحلقة ورسائل التشجيع على المواظبة.",
    },
    {
      key: "promotionsEnabled",
      label: "العروض وكوبونات الخصم",
      desc: "استلام حملات الخصم الموسمية وعروض التجديد المبكر.",
    },
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      roleLabel={roleLabel}
      roleBadgeClass={roleBadgeClass}
      pageTitle="الإشعارات والتنبيهات"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabBar
            tabs={[
              { label: "صندوق الإشعارات", value: "inbox", count: unreadCount },
              { label: "تفضيلات الإشعارات", value: "preferences" },
            ]}
            active={section}
            onChange={setSection}
          />
          {section === "inbox" && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAll()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25"
            >
              <CheckCheck className="w-3.5 h-3.5" /> تحديد الكل كمقروء
            </button>
          )}
        </div>

        {section === "inbox" ? (
          <>
            <TabBar
              tabs={[
                { label: "الكل", value: "all", count: notifications.length },
                { label: "غير مقروءة", value: "unread", count: unreadCount },
                { label: "العروض والخصومات", value: "discount" },
                { label: "الاشتراكات والفواتير", value: "subscription" },
              ]}
              active={tab}
              onChange={setTab}
            />

            {isLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : isError ? (
              <ErrorState onRetry={() => refetch()} />
            ) : filtered.length === 0 ? (
              <EmptyState
                title="لا توجد إشعارات"
                message="ستظهر هنا جميع التذكيرات والعروض والتحديثات الخاصة بك."
              />
            ) : (
              <DashCard className="divide-y divide-[#C9A84C]/10 overflow-hidden">
                {filtered.map((n) => {
                  const typeKey = n.type.startsWith("auto:sub_")
                    ? "subscription"
                    : n.type.startsWith("auto:")
                      ? "session_reminder"
                      : n.type;
                  const badgeCls =
                    typeBadgeCls[typeKey] ??
                    "border-[#C9A84C]/25 bg-[#0B1F14] text-[#C9A84C]";
                  const borderAccent =
                    priorityBorderCls[n.priority ?? "normal"] ?? "";
                  return (
                    <div
                      key={n.id}
                      className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${borderAccent} ${
                        !n.read ? "bg-[#C9A84C]/5" : ""
                      }`}
                    >
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-[#C9A84C] shrink-0" />
                          )}
                          <h3 className="text-[#F0E6D3] font-bold text-sm">
                            {n.title}
                          </h3>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${badgeCls}`}
                          >
                            {typeLabelAr[typeKey] ?? n.type}
                          </span>
                          {n.priority === "urgent" && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full border border-red-500/40 bg-red-500/15 text-red-300 font-bold">
                              عاجل
                            </span>
                          )}
                        </div>
                        <p className="text-[#C8B89A]/80 text-xs leading-relaxed whitespace-pre-line">
                          {n.body}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap pt-0.5">
                          {n.couponCode && (
                            <button
                              type="button"
                              onClick={() => void handleCopyCoupon(n.couponCode!)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C9A84C]/15 border border-dashed border-[#C9A84C]/50 text-[#E2C06E] text-[11px] font-bold hover:bg-[#C9A84C]/25"
                            >
                              <Tag className="w-3 h-3" />
                              <span dir="ltr" className="font-mono">
                                {n.couponCode}
                              </span>
                              <Copy className="w-3 h-3 opacity-80" />
                            </button>
                          )}
                          {isSafeInternalActionUrl(n.actionUrl) && (
                            <button
                              type="button"
                              onClick={() => void handleActionClick(n)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-[11px] font-bold hover:bg-[#E2C06E]"
                            >
                              {n.actionLabel || "فتح التفاصيل"}
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <p className="text-[#C8B89A]/40 text-[10px]">
                          {formatArabicShortDate(n.createdAt)} ·{" "}
                          {formatArabicTime(n.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => void handleMarkOne(n.id)}
                            className="text-xs text-[#C9A84C] font-bold hover:underline px-2 py-1"
                          >
                            قراءة
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="حذف الإشعار"
                          onClick={() => void handleDelete(n.id)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </DashCard>
            )}
          </>
        ) : prefsLoading ? (
          <div className="h-60 bg-[#162F20] rounded-2xl animate-pulse" />
        ) : (
          <DashCard className="p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-[#C9A84C]" />
              <div>
                <h2 className="text-[#F0E6D3] font-bold text-sm">
                  إدارة قنوات وأنواع الإشعارات
                </h2>
                <p className="text-[#C8B89A]/60 text-xs mt-0.5">
                  تحكّم في الإشعارات والعروض التي ترغب في استلامها.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#C9A84C]/10">
              {prefItems.map((item) => (
                <label
                  key={item.key}
                  className="py-3.5 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <p className="text-[#F0E6D3] text-sm font-bold">
                      {item.label}
                    </p>
                    <p className="text-[#C8B89A]/60 text-xs mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(e) =>
                      setPrefs((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="w-5 h-5 accent-[#C9A84C] shrink-0"
                  />
                </label>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => void handleSavePrefs()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingPrefs ? "جارٍ الحفظ..." : "حفظ التفضيلات"}
              </button>
            </div>
          </DashCard>
        )}
      </div>
    </DashboardLayout>
  );
}
