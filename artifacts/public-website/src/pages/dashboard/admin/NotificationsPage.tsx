import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CheckCheck,
  Trash2,
  Send,
  X,
  Mail,
  MessageSquare,
  Megaphone,
  Tag,
  Zap,
  Users,
  CalendarClock,
  Copy,
  Play,
  Plus,
  Sparkles,
  Save,
  ArrowLeft,
  Eye,
  Clock,
  TrendingUp,
  AlertTriangle,
  Ban,
} from "lucide-react";
import {
  useGetNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  useDeleteNotification,
  useListDeliveryLogs,
  useSendTestDelivery,
  useGetPublicPackages,
  useListStudents,
  useListTeachers,
  getGetNotificationsQueryKey,
  getListDeliveryLogsQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { formatArabicShortDate, formatArabicTime } from "@/lib/apiHelpers";
import {
  fetchNotificationOverview,
  previewNotificationSegment,
  fetchCampaigns,
  createCampaign,
  sendCampaignNow,
  cancelCampaign,
  deleteCampaign,
  fetchCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  fetchAutomations,
  updateAutomation,
  runAutomationNow,
  isSafeInternalActionUrl,
  type AutomationRuleItem,
  type CampaignCategory,
  type CampaignItem,
  type ChannelType,
  type DiscountCouponItem,
  type NotificationPriority,
  type ResolvedRecipient,
  type RichNotification,
  type SegmentConfig,
  type SegmentType,
} from "@/lib/campaignsApi";
import { useToast } from "@/hooks/use-toast";

const typeLabelAr: Record<string, string> = {
  discount: "عرض / خصم",
  subscription: "اشتراك",
  campaign: "حملة",
  session_reminder: "تذكير جلسة",
  evaluation: "تقييم",
  homework: "واجب",
  session: "جلسة",
  attendance: "حضور",
  payment: "دفع",
  payout: "مستحقات",
  certificate: "شهادة",
  inquiry: "استفسار",
  warning: "تنبيه",
  info: "معلومة",
};

const deliveryStatusAr: Record<string, { label: string; cls: string }> = {
  sent: {
    label: "تم الإرسال",
    cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400",
  },
  simulated: {
    label: "محاكاة (محلي)",
    cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]",
  },
  failed: {
    label: "فشل",
    cls: "bg-red-500/15 border-red-500/30 text-red-400",
  },
};

const segmentLabels: Record<SegmentType, string> = {
  all: "جميع المستخدمين النشطين",
  role: "حسب الدور (طلاب / معلمون / أولياء أمور)",
  expiring_subscriptions: "اشتراكات قربت على الانتهاء",
  expired_subscriptions: "اشتراكات منتهية أو ملغاة",
  no_subscription: "طلاب بدون اشتراك نشط",
  pending_payment: "دفعات / فواتير معلّقة",
  package_holders: "المشتركون في باقة محددة",
  inactive_students: "طلاب منقطعون عن الجلسات",
  high_streak: "الطلاب المتميزون (سلسلة مواظبة)",
  custom_users: "اختيار مستخدمين محددين",
};

const categoryLabels: Record<CampaignCategory, { label: string; cls: string }> = {
  announcement: {
    label: "إعلان",
    cls: "bg-blue-500/15 border-blue-500/30 text-blue-300",
  },
  renewal: {
    label: "تجديد اشتراك",
    cls: "bg-amber-500/15 border-amber-500/30 text-amber-300",
  },
  discount: {
    label: "حملة خصم",
    cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300",
  },
  engagement: {
    label: "تشجيع ومتابعة",
    cls: "bg-purple-500/15 border-purple-500/30 text-purple-300",
  },
  billing: {
    label: "مالية وفواتير",
    cls: "bg-cyan-500/15 border-cyan-500/30 text-cyan-300",
  },
};

const campaignStatusAr: Record<string, { label: string; cls: string }> = {
  sent: {
    label: "مرسلة",
    cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300",
  },
  scheduled: {
    label: "مجدولة",
    cls: "bg-blue-500/15 border-blue-500/30 text-blue-300",
  },
  draft: {
    label: "مسودة",
    cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#E2C06E]",
  },
  cancelled: {
    label: "ملغاة",
    cls: "bg-red-500/15 border-red-500/30 text-red-300",
  },
};

interface QuickTemplate {
  key: string;
  label: string;
  badge: string;
  name: string;
  category: CampaignCategory;
  segmentType: SegmentType;
  segmentConfig: SegmentConfig;
  priority: NotificationPriority;
  channels: ChannelType[];
  title: string;
  body: string;
  actionUrl: string;
  actionLabel: string;
}

const QUICK_TEMPLATES: QuickTemplate[] = [
  {
    key: "expiring_7d",
    label: "تجديد الاشتراك القريب (7 أيام)",
    badge: "تجديد",
    name: "تذكير تجديد الاشتراكات القادمة",
    category: "renewal",
    segmentType: "expiring_subscriptions",
    segmentConfig: { expiringWithinDays: 7, includeParents: true },
    priority: "high",
    channels: ["in_app", "email"],
    title: "اشتراكك في {{package}} ينتهي خلال {{daysLeft}} أيام",
    body: "مرحباً {{name}}، اقترب موعد انتهاء اشتراكك في {{package}}. جدّد الآن لضمان استمرار حلقاتك القرآنية مع معلمك دون انقطاع.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "تجديد الاشتراك",
  },
  {
    key: "expired_discount",
    label: "حملة خصم للمنتهية اشتراكاتهم",
    badge: "خصم",
    name: "عرض العودة للاشتراكات المنتهية",
    category: "discount",
    segmentType: "expired_subscriptions",
    segmentConfig: { includeParents: true },
    priority: "high",
    channels: ["in_app", "email", "whatsapp"],
    title: "عرض خاص لك: خصم {{discount}} عند العودة لأكاديمية عاكفين",
    body: "مرحباً {{name}}، اشتقنا لك في حلقات القرآن الكريم. استخدم كود الخصم {{coupon}} واحصل على خصم {{discount}} عند إعادة تفعيل باقتك.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "تفعيل العرض",
  },
  {
    key: "no_sub_offer",
    label: "عرض للطلاب بدون اشتراك",
    badge: "تحويل",
    name: "تحويل الطلاب الجدد للاشتراك",
    category: "discount",
    segmentType: "no_subscription",
    segmentConfig: {},
    priority: "normal",
    channels: ["in_app", "email"],
    title: "ابدأ رحلتك القرآنية بخصم {{discount}}",
    body: "مرحباً {{name}}، اختر باقتك المناسبة الآن وفعّل كود {{coupon}} للاستفادة من خصم خاص على أول شهر.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "اختر باقتك",
  },
  {
    key: "inactive_14d",
    label: "استعادة الطلاب المنقطعين (14 يوماً)",
    badge: "متابعة",
    name: "تذكير الطلاب المنقطعين عن الحلقات",
    category: "engagement",
    segmentType: "inactive_students",
    segmentConfig: { inactiveDays: 14 },
    priority: "normal",
    channels: ["in_app", "email"],
    title: "ننتظرك في حلقتك القادمة يا {{name}}",
    body: "مرحباً {{name}}، لاحظنا غيابك عن الحلقات مؤخراً. لا تفوّت وردك القرآني واحجز موعداً مناسباً هذا الأسبوع.",
    actionUrl: "/dashboard/student/sessions",
    actionLabel: "عرض الجدول",
  },
  {
    key: "pending_pay",
    label: "متابعة الدفعات المعلّقة",
    badge: "مالية",
    name: "تذكير بإكمال الفواتير المعلّقة",
    category: "billing",
    segmentType: "pending_payment",
    segmentConfig: { includeParents: true },
    priority: "high",
    channels: ["in_app", "email"],
    title: "تذكير: لديك فاتورة بانتظار إكمال السداد",
    body: "مرحباً {{name}}، يوجد طلب اشتراك قيد انتظار تأكيد السداد. يرجى مراجعة صفحة الفواتير لتأكيد التحويل وتفعيل الباقة فوراً.",
    actionUrl: "/dashboard/student/billing",
    actionLabel: "مراجعة الفاتورة",
  },
];

const VARIABLES = [
  { token: "{{name}}", label: "اسم المستلم" },
  { token: "{{package}}", label: "الباقة" },
  { token: "{{daysLeft}}", label: "الأيام المتبقية" },
  { token: "{{coupon}}", label: "كود الخصم" },
  { token: "{{discount}}", label: "قيمة الخصم" },
];

const ACTION_PRESETS = [
  { label: "صفحة الفواتير والاشتراك", url: "/dashboard/student/billing" },
  { label: "صفحة الجلسات", url: "/dashboard/student/sessions" },
  { label: "المسمّع الذكي", url: "/dashboard/student/ai-tutor" },
  { label: "خطة الحفظ الذكية", url: "/dashboard/student/hifz-plan" },
  { label: "الإنجازات والشهادات", url: "/dashboard/student/achievements" },
  { label: "الباقات العامة", url: "/packages" },
];

export default function AdminNotificationsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: overviewData } = useQuery({
    queryKey: ["/api/admin/notifications/overview"],
    queryFn: fetchNotificationOverview,
  });
  const { data: campaignsData, isLoading: campaignsLoading } = useQuery({
    queryKey: ["/api/admin/notifications/campaigns"],
    queryFn: fetchCampaigns,
  });
  const { data: couponsData, isLoading: couponsLoading } = useQuery({
    queryKey: ["/api/admin/coupons"],
    queryFn: fetchCoupons,
  });
  const { data: autosData, isLoading: autosLoading } = useQuery({
    queryKey: ["/api/admin/notifications/automations"],
    queryFn: fetchAutomations,
  });

  const { data, isLoading, isError, refetch } = useGetNotifications();
  const { data: logsData, isLoading: logsLoading } = useListDeliveryLogs();
  const { data: pkgData } = useGetPublicPackages();
  const { data: studentsData } = useListStudents();
  const { data: teachersData } = useListTeachers();

  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteNotif = useDeleteNotification();
  const sendTest = useSendTestDelivery();

  const [section, setSection] = useState<
    "campaigns" | "coupons" | "automations" | "inbox" | "delivery"
  >("campaigns");
  const [inboxTab, setInboxTab] = useState<
    "all" | "unread" | "discount" | "subscription" | "campaign"
  >("all");
  const [logChannelFilter, setLogChannelFilter] = useState<"all" | "email" | "whatsapp">("all");

  // Campaign Builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [cName, setCName] = useState("");
  const [cCategory, setCCategory] = useState<CampaignCategory>("renewal");
  const [cSegment, setCSegment] = useState<SegmentType>("expiring_subscriptions");
  const [cRole, setCRole] = useState<"student" | "teacher" | "parent">("student");
  const [cExpDays, setCExpDays] = useState(7);
  const [cInactiveDays, setCInactiveDays] = useState(14);
  const [cMinStreak, setCMinStreak] = useState(7);
  const [cPackageId, setCPackageId] = useState<number | "">("");
  const [cIncludeParents, setCIncludeParents] = useState(true);
  const [cCustomIds, setCCustomIds] = useState<number[]>([]);
  const [cUserSearch, setCUserSearch] = useState("");
  const [cTitle, setCTitle] = useState("");
  const [cBody, setCBody] = useState("");
  const [cPriority, setCPriority] = useState<NotificationPriority>("high");
  const [cChannels, setCChannels] = useState<ChannelType[]>(["in_app", "email"]);
  const [cCouponId, setCCouponId] = useState<number | "">("");
  const [cActionUrl, setCActionUrl] = useState("/dashboard/student/billing");
  const [cActionLabel, setCActionLabel] = useState("تجديد الاشتراك");
  const [cMode, setCMode] = useState<"send_now" | "schedule" | "draft">("send_now");
  const [cScheduledAt, setCScheduledAt] = useState("");
  const [cSubmitting, setCSubmitting] = useState(false);

  const [previewCount, setPreviewCount] = useState<number>(0);
  const [previewSample, setPreviewSample] = useState<ResolvedRecipient[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Coupon Modal state
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [cpCode, setCpCode] = useState("");
  const [cpTitle, setCpTitle] = useState("");
  const [cpType, setCpType] = useState<"percent" | "fixed">("percent");
  const [cpValue, setCpValue] = useState("20");
  const [cpPackageId, setCpPackageId] = useState<string>("");
  const [cpMaxUses, setCpMaxUses] = useState<string>("");
  const [cpExpiresAt, setCpExpiresAt] = useState<string>("");
  const [cpSubmitting, setCpSubmitting] = useState(false);

  // Test delivery modal
  const [showTest, setShowTest] = useState(false);
  const [testChannel, setTestChannel] = useState<"email" | "whatsapp">("email");
  const [testRecipient, setTestRecipient] = useState("");
  const [testMsg, setTestMsg] = useState("");

  const kpis = overviewData?.kpis;
  const segCounts = overviewData?.segments;
  const campaigns = campaignsData?.campaigns ?? [];
  const coupons = couponsData?.coupons ?? [];
  const activeCoupons = coupons.filter((c) => c.isActive);
  const automations = autosData?.rules ?? [];
  const packages = pkgData?.packages ?? [];
  const notifications = (data?.notifications ?? []) as RichNotification[];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const logs = (logsData?.logs ?? []).filter((l) =>
    logChannelFilter === "all" ? true : l.channel === logChannelFilter,
  );
  const providers = logsData?.providers;

  const customCandidates = [
    ...(studentsData?.students ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      role: "طالب",
    })),
    ...(teachersData?.teachers ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      email: t.email,
      role: "معلم",
    })),
  ].filter((u) => {
    const q = cUserSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  });

  const currentSegConfig: SegmentConfig = {
    ...(cSegment === "role" ? { role: cRole } : {}),
    ...(cSegment === "expiring_subscriptions"
      ? { expiringWithinDays: cExpDays, includeParents: cIncludeParents }
      : {}),
    ...(cSegment === "expired_subscriptions" || cSegment === "pending_payment"
      ? { includeParents: cIncludeParents }
      : {}),
    ...(cSegment === "inactive_students" ? { inactiveDays: cInactiveDays } : {}),
    ...(cSegment === "high_streak" ? { minStreak: cMinStreak } : {}),
    ...(cSegment === "package_holders" && cPackageId
      ? { packageId: Number(cPackageId) }
      : {}),
    ...(cSegment === "custom_users" ? { userIds: cCustomIds } : {}),
  };

  useEffect(() => {
    if (!showBuilder) return;
    let active = true;
    const t = setTimeout(() => {
      setPreviewLoading(true);
      previewNotificationSegment(cSegment, currentSegConfig)
        .then((res) => {
          if (!active) return;
          setPreviewCount(res.count);
          setPreviewSample(res.sample);
        })
        .catch(() => {
          if (!active) return;
          setPreviewCount(0);
          setPreviewSample([]);
        })
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [
    showBuilder,
    cSegment,
    cRole,
    cExpDays,
    cInactiveDays,
    cMinStreak,
    cPackageId,
    cIncludeParents,
    cCustomIds.join(","),
  ]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["/api/admin/notifications/overview"] });
    qc.invalidateQueries({ queryKey: ["/api/admin/notifications/campaigns"] });
    qc.invalidateQueries({ queryKey: ["/api/admin/coupons"] });
    qc.invalidateQueries({ queryKey: ["/api/admin/notifications/automations"] });
    qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
    qc.invalidateQueries({ queryKey: getListDeliveryLogsQueryKey() });
  };

  const openBlankBuilder = () => {
    setCName("");
    setCCategory("announcement");
    setCSegment("all");
    setCTitle("");
    setCBody("");
    setCPriority("normal");
    setCChannels(["in_app"]);
    setCCouponId("");
    setCActionUrl("");
    setCActionLabel("");
    setCMode("send_now");
    setCScheduledAt("");
    setCCustomIds([]);
    setShowBuilder(true);
  };

  const applyTemplate = (tpl: QuickTemplate, coupon?: DiscountCouponItem) => {
    setCName(tpl.name);
    setCCategory(tpl.category);
    setCSegment(tpl.segmentType);
    setCExpDays(tpl.segmentConfig.expiringWithinDays ?? 7);
    setCInactiveDays(tpl.segmentConfig.inactiveDays ?? 14);
    setCIncludeParents(tpl.segmentConfig.includeParents ?? true);
    setCPriority(tpl.priority);
    setCChannels(tpl.channels);
    setCTitle(tpl.title);
    setCBody(tpl.body);
    setCActionUrl(tpl.actionUrl);
    setCActionLabel(tpl.actionLabel);
    setCCouponId(coupon ? coupon.id : activeCoupons[0]?.id ?? "");
    setCMode("send_now");
    setCScheduledAt("");
    setShowBuilder(true);
  };

  const launchCampaignWithCoupon = (coupon: DiscountCouponItem) => {
    setCName(`حملة خصم ${coupon.code}`);
    setCCategory("discount");
    setCSegment("expiring_subscriptions");
    setCExpDays(7);
    setCIncludeParents(true);
    setCPriority("high");
    setCChannels(["in_app", "email"]);
    setCTitle(`خصم خاص ${coupon.discountLabel} على تجديد اشتراكك!`);
    setCBody(
      `مرحباً {{name}}، يسعدنا تقديم خصم ${coupon.discountLabel} على باقتك. استخدم الكود ${coupon.code} عند الدفع قبل انتهاء العرض.`,
    );
    setCCouponId(coupon.id);
    setCActionUrl("/dashboard/student/billing");
    setCActionLabel("استخدم الخصم الآن");
    setCMode("send_now");
    setShowBuilder(true);
  };

  const toggleChannel = (ch: ChannelType) => {
    setCChannels((prev) =>
      prev.includes(ch)
        ? prev.length > 1
          ? prev.filter((x) => x !== ch)
          : prev
        : [...prev, ch],
    );
  };

  const selectedCouponObj = activeCoupons.find((c) => c.id === Number(cCouponId));
  const renderPreviewText = (tpl: string) =>
    tpl
      .replace(/\{\{\s*name\s*\}\}/g, previewSample[0]?.name ?? "محمد")
      .replace(/\{\{\s*package\s*\}\}/g, previewSample[0]?.packageName ?? "الباقة الذهبية")
      .replace(
        /\{\{\s*daysLeft\s*\}\}/g,
        previewSample[0]?.daysLeft !== undefined
          ? String(previewSample[0].daysLeft)
          : "5",
      )
      .replace(/\{\{\s*coupon\s*\}\}/g, selectedCouponObj?.code ?? "AKFEEN20")
      .replace(
        /\{\{\s*discount\s*\}\}/g,
        selectedCouponObj?.discountLabel ?? "20%",
      );

  const handleSubmitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCSubmitting(true);
    try {
      const res = await createCampaign({
        name: cName.trim(),
        category: cCategory,
        segmentType: cSegment,
        segmentConfig: currentSegConfig,
        title: cTitle.trim(),
        body: cBody.trim(),
        priority: cPriority,
        channels: cChannels,
        actionUrl: cActionUrl.trim() || null,
        actionLabel: cActionLabel.trim() || null,
        couponId: cCouponId ? Number(cCouponId) : null,
        mode: cMode,
        scheduledAt:
          cMode === "schedule" && cScheduledAt
            ? new Date(cScheduledAt).toISOString()
            : null,
      });
      invalidateAll();
      if (cMode === "send_now" && res.dispatch) {
        toast({
          title: `تم إطلاق الحملة لـ ${res.dispatch.targetCount} مستلم`,
          description: `داخل المنصة: ${res.dispatch.inAppSent} · بريد: ${res.dispatch.emailSent} · واتساب: ${res.dispatch.whatsappSent}`,
        });
      } else if (cMode === "schedule") {
        toast({ title: "تمت جدولة الحملة بنجاح" });
      } else {
        toast({ title: "تم حفظ الحملة كمسودة" });
      }
      setShowBuilder(false);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر إنشاء الحملة",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCSubmitting(false);
    }
  };

  const handleSendCampaign = async (id: number) => {
    try {
      const res = await sendCampaignNow(id);
      invalidateAll();
      toast({
        title: `تم إرسال الحملة (${res.dispatch.targetCount} مستلم)`,
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر الإرسال",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleCancelCampaign = async (id: number) => {
    try {
      await cancelCampaign(id);
      invalidateAll();
      toast({ title: "تم إلغاء جدولة الحملة" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر الإلغاء",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteCampaign = async (id: number) => {
    try {
      await deleteCampaign(id);
      invalidateAll();
      toast({ title: "تم حذف الحملة" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر الحذف",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCpSubmitting(true);
    try {
      await createCoupon({
        code: cpCode.trim().toUpperCase(),
        title: cpTitle.trim(),
        discountType: cpType,
        discountValue: Number(cpValue),
        packageId: cpPackageId ? Number(cpPackageId) : null,
        maxUses: cpMaxUses ? Number(cpMaxUses) : null,
        expiresAt: cpExpiresAt ? new Date(`${cpExpiresAt}T23:59:59Z`).toISOString() : null,
      });
      invalidateAll();
      toast({ title: `تم إنشاء كوبون الخصم ${cpCode.toUpperCase()}` });
      setShowCouponModal(false);
      setCpCode("");
      setCpTitle("");
      setCpValue("20");
      setCpPackageId("");
      setCpMaxUses("");
      setCpExpiresAt("");
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر إنشاء الكوبون",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCpSubmitting(false);
    }
  };

  const handleToggleCoupon = async (c: DiscountCouponItem) => {
    try {
      await updateCoupon(c.id, { isActive: !c.isActive });
      invalidateAll();
      toast({ title: c.isActive ? "تم إيقاف الكوبون" : "تم تفعيل الكوبون" });
    } catch {
      toast({ variant: "destructive", title: "تعذر تحديث الكوبون" });
    }
  };

  const handleDeleteCoupon = async (c: DiscountCouponItem) => {
    try {
      const res = await deleteCoupon(c.id);
      invalidateAll();
      toast({
        title: res.deactivated
          ? "تم تعطيل الكوبون لوجود استخدامات سابقة"
          : "تم حذف الكوبون",
      });
    } catch {
      toast({ variant: "destructive", title: "تعذر حذف الكوبون" });
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast({ title: `تم نسخ الكود: ${code}` });
    } catch {
      toast({ title: code });
    }
  };

  const filteredInbox = notifications.filter((n) => {
    if (inboxTab === "all") return true;
    if (inboxTab === "unread") return !n.read;
    if (inboxTab === "subscription") {
      return n.type === "subscription" || n.type.startsWith("auto:sub_") || n.type === "payment";
    }
    return n.type === inboxTab;
  });

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await sendTest.mutateAsync({
        data: {
          channel: testChannel,
          recipient: testRecipient.trim(),
          ...(testMsg.trim() ? { message: testMsg.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListDeliveryLogsQueryKey() });
      toast({
        title: `تم تسجيل رسالة الاختبار (${deliveryStatusAr[res.log.status]?.label ?? res.log.status})`,
      });
      setShowTest(false);
      setTestRecipient("");
      setTestMsg("");
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إرسال الاختبار",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="مركز الإشعارات والحملات الذكي"
    >
      <div className="space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            icon={Bell}
            value={kpis?.totalNotificationsSent ?? notifications.length}
            label="إجمالي الإشعارات المرسلة"
            sub={`نسبة القراءة: ${kpis?.readRatePct ?? 0}٪`}
          />
          <StatCard
            icon={AlertTriangle}
            value={segCounts?.expiring7d ?? 0}
            label="اشتراكات تنتهي خلال 7 أيام"
            sub={`خلال 3 أيام: ${segCounts?.expiring3d ?? 0} · منتهية: ${segCounts?.expired ?? 0}`}
            color="text-amber-400"
            borderColor="border-amber-500/25"
          />
          <StatCard
            icon={Megaphone}
            value={kpis?.campaignsSent ?? campaigns.filter((c) => c.status === "sent").length}
            label="حملات مرسلة"
            sub={`مجدولة: ${kpis?.campaignsScheduled ?? 0} · أتمتة مفعّلة: ${kpis?.enabledAutomations ?? 0}`}
            color="text-blue-400"
            borderColor="border-blue-500/25"
          />
          <StatCard
            icon={Tag}
            value={kpis?.activeCoupons ?? activeCoupons.length}
            label="كوبونات خصم فعّالة"
            sub={`مرات الاستخدام: ${kpis?.totalCouponUses ?? 0}`}
            color="text-emerald-400"
            borderColor="border-emerald-500/25"
          />
        </div>

        {/* Live Action Alert if subscriptions expiring */}
        {(segCounts?.expiring7d ?? 0) > 0 && (
          <DashCard className="p-4 border-amber-500/35 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <Sparkles className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" />
              <div>
                <p className="text-[#F0E6D3] font-bold">
                  يوجد {segCounts?.expiring7d} اشتراك يقترب من الانتهاء خلال 7 أيام!
                </p>
                <p className="text-[#C8B89A]/70 mt-0.5">
                  أطلق حملة تجديد أو خصم مبكر الآن للحفاظ على استمرارية الطلاب.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => applyTemplate(QUICK_TEMPLATES[0])}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] shrink-0"
            >
              <Send className="w-3.5 h-3.5" /> إطلاق حملة تجديد
            </button>
          </DashCard>
        )}

        {/* Section Tabs + Primary CTAs */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <TabBar
            tabs={[
              { label: "الحملات والاستهداف", value: "campaigns", count: campaigns.length },
              { label: "كوبونات الخصم", value: "coupons", count: coupons.length },
              { label: "الأتمتة التلقائية", value: "automations", count: automations.filter((a) => a.isEnabled).length },
              { label: "صندوق الإشعارات", value: "inbox", count: unreadCount },
              { label: "سجل الإرسال", value: "delivery", count: logsData?.logs?.length ?? 0 },
            ]}
            active={section}
            onChange={setSection}
          />
          <div className="flex items-center gap-2 flex-wrap">
            {section === "coupons" ? (
              <button
                type="button"
                onClick={() => setShowCouponModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E]"
              >
                <Plus className="w-3.5 h-3.5" /> كوبون خصم جديد
              </button>
            ) : section === "delivery" ? (
              <button
                type="button"
                onClick={() => setShowTest(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold"
              >
                <Mail className="w-3.5 h-3.5" /> إرسال اختبار
              </button>
            ) : section === "inbox" && unreadCount > 0 ? (
              <button
                type="button"
                onClick={async () => {
                  await markAllRead.mutateAsync().catch(() => undefined);
                  invalidateAll();
                  toast({ title: "تم تحديد الكل كمقروء" });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold"
              >
                <CheckCheck className="w-3.5 h-3.5" /> قراءة الكل
              </button>
            ) : null}

            <button
              type="button"
              onClick={openBlankBuilder}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E]"
            >
              <Megaphone className="w-3.5 h-3.5" /> حملة جديدة
            </button>
          </div>
        </div>

        {/* ── TAB 1: CAMPAIGNS & SEGMENTATION ── */}
        {section === "campaigns" && (
          <div className="space-y-5">
            {/* Smart Templates */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C9A84C]" />
                <h2 className="text-[#F0E6D3] font-bold text-sm">
                  قوالب ذكية جاهزة بضغطة واحدة
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {QUICK_TEMPLATES.map((tpl) => {
                  const liveCount =
                    tpl.key === "expiring_7d"
                      ? segCounts?.expiring7d
                      : tpl.key === "expired_discount"
                        ? segCounts?.expired
                        : tpl.key === "no_sub_offer"
                          ? segCounts?.noSubscription
                          : tpl.key === "inactive_14d"
                            ? segCounts?.inactive14d
                            : segCounts?.pendingPayment;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="text-right p-4 rounded-2xl bg-[#162F20]/80 border border-[#C9A84C]/15 hover:border-[#C9A84C]/45 hover:bg-[#162F20] transition-all flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C9A84C]/15 text-[#E2C06E] border border-[#C9A84C]/25">
                            {tpl.badge}
                          </span>
                          <span className="text-[11px] font-black text-[#F0E6D3]">
                            {liveCount ?? 0} مستهدف
                          </span>
                        </div>
                        <p className="text-[#F0E6D3] text-xs font-bold leading-snug">
                          {tpl.label}
                        </p>
                      </div>
                      <span className="text-[11px] text-[#C9A84C] font-bold inline-flex items-center gap-1">
                        تخصيص وإرسال <ArrowLeft className="w-3 h-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Campaigns Table */}
            <DashCard>
              <div className="px-5 py-4 border-b border-[#C9A84C]/10 flex items-center justify-between gap-2">
                <h2 className="text-[#F0E6D3] font-bold text-sm">
                  سجل الحملات والاستهداف
                </h2>
                <span className="text-[11px] text-[#C8B89A]/60">
                  {campaigns.length} حملة
                </span>
              </div>
              {campaignsLoading ? (
                <div className="p-6 h-40 animate-pulse bg-[#0D2318]/40" />
              ) : campaigns.length === 0 ? (
                <EmptyState
                  title="لا توجد حملات بعد"
                  message="ابدأ بأحد القوالب الذكية أعلاه أو اضغط على حملة جديدة لاستهداف شريحة محددة."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-xs text-right">
                    <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                      <tr>
                        <th className="px-4 py-3">الحملة</th>
                        <th className="px-4 py-3">الشريحة</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">الكوبون</th>
                        <th className="px-4 py-3">الإرسال</th>
                        <th className="px-4 py-3">نسبة القراءة</th>
                        <th className="px-4 py-3">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C9A84C]/10">
                      {campaigns.map((c: CampaignItem) => {
                        const cat = categoryLabels[c.category] ?? categoryLabels.announcement;
                        const st = campaignStatusAr[c.status] ?? campaignStatusAr.draft;
                        return (
                          <tr key={c.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <p className="text-[#F0E6D3] font-bold">{c.name}</p>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${cat.cls}`}>
                                  {cat.label}
                                </span>
                                <span className="text-[10px] text-[#C8B89A]/50">
                                  {formatArabicShortDate(c.sentAt ?? c.scheduledAt ?? c.createdAt)}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]">
                              {segmentLabels[c.segmentType] ?? c.segmentType}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                                {st.label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {c.coupon ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#E2C06E] font-mono text-[10px] font-bold">
                                  <Tag className="w-2.5 h-2.5" />
                                  {c.coupon.code}
                                </span>
                              ) : (
                                <span className="text-[#C8B89A]/35">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A] space-y-0.5">
                              <p className="font-bold text-[#F0E6D3]">
                                {c.targetCount} مستلم
                              </p>
                              <p className="text-[10px] text-[#C8B89A]/60">
                                منصة: {c.inAppSent} · بريد: {c.emailSent} · واتساب: {c.whatsappSent}
                              </p>
                            </td>
                            <td className="px-4 py-3 w-32">
                              {c.status === "sent" && c.inAppSent > 0 ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="text-emerald-300 font-bold">
                                      {c.readRatePct}٪
                                    </span>
                                    <span className="text-[#C8B89A]/50">
                                      {c.readCount}/{c.inAppSent}
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-[#0B1F14] overflow-hidden">
                                    <div
                                      className="h-full bg-emerald-400 rounded-full"
                                      style={{ width: `${c.readRatePct}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[#C8B89A]/35">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                {(c.status === "draft" || c.status === "scheduled") && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSendCampaign(c.id)}
                                    className="px-2.5 py-1 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-[10px] font-bold hover:bg-[#E2C06E]"
                                  >
                                    إرسال الآن
                                  </button>
                                )}
                                {c.status === "scheduled" && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCancelCampaign(c.id)}
                                    aria-label="إلغاء الجدولة"
                                    className="p-1.5 rounded-lg text-amber-300 hover:bg-amber-500/10"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {c.status !== "sent" && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteCampaign(c.id)}
                                    aria-label="حذف الحملة"
                                    className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </DashCard>
          </div>
        )}

        {/* ── TAB 2: DISCOUNT COUPONS ── */}
        {section === "coupons" && (
          <div className="space-y-4">
            {couponsLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : coupons.length === 0 ? (
              <DashCard className="p-8 text-center space-y-3">
                <EmptyState
                  title="لا توجد كوبونات خصم بعد"
                  message="أنشئ كود خصم (مثل RAMADAN20 أو RENEW15) واربطه بحملات التجديد أو الأتمتة التلقائية."
                />
                <button
                  type="button"
                  onClick={() => setShowCouponModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> إنشاء أول كوبون
                </button>
              </DashCard>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {coupons.map((c) => {
                  const expired =
                    c.expiresAt !== null &&
                    new Date(c.expiresAt).getTime() <= Date.now();
                  const usagePct =
                    c.maxUses && c.maxUses > 0
                      ? Math.min(100, Math.round((c.usedCount / c.maxUses) * 100))
                      : null;
                  return (
                    <DashCard
                      key={c.id}
                      className={`p-5 flex flex-col justify-between gap-4 ${
                        c.isActive && !expired
                          ? "border-[#C9A84C]/30"
                          : "opacity-70 border-[#C9A84C]/10"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => void copyCode(c.code)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#C9A84C]/15 border border-dashed border-[#C9A84C]/50 text-[#E2C06E] font-mono text-sm font-black hover:bg-[#C9A84C]/25"
                          >
                            <span dir="ltr">{c.code}</span>
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black">
                            خصم {c.discountLabel}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-[#F0E6D3] font-bold text-sm">
                            {c.title}
                          </h3>
                          <p className="text-[#C8B89A]/60 text-xs mt-1">
                            {c.packageName
                              ? `مخصص لباقة: ${c.packageName}`
                              : "صالح لجميع الباقات"}
                            {c.expiresAt
                              ? ` · ينتهي ${formatArabicShortDate(c.expiresAt)}`
                              : " · بدون تاريخ انتهاء"}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-[#C8B89A]/70">
                            <span>الاستخدام</span>
                            <span className="font-bold text-[#F0E6D3]">
                              {c.usedCount} / {c.maxUses ?? "∞"}
                            </span>
                          </div>
                          {usagePct !== null && (
                            <div className="h-1.5 rounded-full bg-[#0B1F14] overflow-hidden">
                              <div
                                className="h-full bg-[#C9A84C] rounded-full"
                                style={{ width: `${usagePct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C9A84C]/10">
                        <button
                          type="button"
                          onClick={() => launchCampaignWithCoupon(c)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-[11px] font-bold hover:bg-[#E2C06E]"
                        >
                          <Megaphone className="w-3 h-3" /> أطلق حملة
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleCoupon(c)}
                            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold ${
                              c.isActive && !expired
                                ? "border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                                : "border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
                            }`}
                          >
                            {c.isActive ? "إيقاف" : "تفعيل"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCoupon(c)}
                            aria-label="حذف الكوبون"
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </DashCard>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: AUTOMATION RULES ── */}
        {section === "automations" && (
          <div className="space-y-4">
            <DashCard className="p-4 border-[#C9A84C]/20 flex items-start gap-2.5 text-xs text-[#C8B89A]/80">
              <Zap className="w-4 h-4 text-[#C9A84C] shrink-0 mt-0.5" />
              <p>
                تعمل القواعد المفعّلة تلقائياً في الخلفية كل 30 دقيقة، مع احترام فترة التهدئة (Cooldown) حتى لا يتكرر الإشعار لنفس الطالب أو ولي الأمر، كما يمكنك تشغيل أي قاعدة فوراً للتجربة.
              </p>
            </DashCard>

            {autosLoading ? (
              <div className="h-60 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : (
              <div className="grid lg:grid-cols-2 gap-4">
                {automations.map((rule) => (
                  <AutomationRuleCard
                    key={rule.id}
                    rule={rule}
                    coupons={coupons}
                    onUpdated={invalidateAll}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: ADMIN INBOX ── */}
        {section === "inbox" && (
          <>
            <TabBar
              tabs={[
                { label: "الكل", value: "all", count: notifications.length },
                { label: "غير مقروءة", value: "unread", count: unreadCount },
                { label: "خصومات", value: "discount" },
                { label: "اشتراكات", value: "subscription" },
                { label: "حملات", value: "campaign" },
              ]}
              active={inboxTab}
              onChange={setInboxTab}
            />

            {isLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : isError ? (
              <ErrorState onRetry={() => refetch()} />
            ) : filteredInbox.length === 0 ? (
              <EmptyState title="لا توجد إشعارات" />
            ) : (
              <DashCard className="divide-y divide-[#C9A84C]/10">
                {filteredInbox.map((n) => (
                  <div
                    key={n.id}
                    className={`p-5 flex items-start justify-between gap-4 ${
                      !n.read ? "bg-[#C9A84C]/5" : ""
                    }`}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-[#C9A84C]" />
                        )}
                        <h3 className="text-[#F0E6D3] font-bold text-sm">
                          {n.title}
                        </h3>
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-[#C9A84C]/25 bg-[#0B1F14] text-[#C9A84C] font-bold">
                          {typeLabelAr[n.type] ?? n.type}
                        </span>
                      </div>
                      <p className="text-[#C8B89A]/75 text-xs leading-relaxed">
                        {n.body}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        {n.couponCode && (
                          <button
                            type="button"
                            onClick={() => void copyCode(n.couponCode!)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#C9A84C]/15 border border-dashed border-[#C9A84C]/40 text-[#E2C06E] text-[10px] font-mono font-bold"
                          >
                            <Tag className="w-2.5 h-2.5" /> {n.couponCode}
                          </button>
                        )}
                        {isSafeInternalActionUrl(n.actionUrl) && (
                          <button
                            type="button"
                            onClick={() => navigate(n.actionUrl!)}
                            className="text-[11px] text-[#C9A84C] font-bold hover:underline"
                          >
                            {n.actionLabel || "فتح الرابط"} ←
                          </button>
                        )}
                      </div>
                      <p className="text-[#C8B89A]/40 text-[10px]">
                        {formatArabicShortDate(n.createdAt)} ·{" "}
                        {formatArabicTime(n.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!n.read && (
                        <button
                          type="button"
                          onClick={async () => {
                            await markRead.mutateAsync({ id: n.id }).catch(() => undefined);
                            invalidateAll();
                          }}
                          className="text-xs text-[#C9A84C] font-bold hover:underline"
                        >
                          قراءة
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="حذف الإشعار"
                        onClick={async () => {
                          await deleteNotif.mutateAsync({ id: n.id }).catch(() => undefined);
                          invalidateAll();
                        }}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </DashCard>
            )}
          </>
        )}

        {/* ── TAB 5: DELIVERY LOGS ── */}
        {section === "delivery" && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <DashCard className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-xs">
                  <Mail className="w-4 h-4 text-[#C9A84C]" />
                  <div>
                    <p className="text-[#F0E6D3] font-bold">مزوّد البريد الإلكتروني</p>
                    <p className="text-[#C8B89A]/60">
                      {providers?.emailProvider ?? "simulated"}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                    providers?.emailConfigured
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                      : "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]"
                  }`}
                >
                  {providers?.emailConfigured ? "مربوط فعلياً" : "وضع المحاكاة"}
                </span>
              </DashCard>

              <DashCard className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-xs">
                  <MessageSquare className="w-4 h-4 text-emerald-400" />
                  <div>
                    <p className="text-[#F0E6D3] font-bold">مزوّد الواتساب</p>
                    <p className="text-[#C8B89A]/60">
                      {providers?.whatsappProvider ?? "simulated"}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                    providers?.whatsappConfigured
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                      : "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]"
                  }`}
                >
                  {providers?.whatsappConfigured ? "مربوط فعلياً" : "وضع المحاكاة"}
                </span>
              </DashCard>
            </div>

            <TabBar
              tabs={[
                { label: "الكل", value: "all" },
                { label: "بريد إلكتروني", value: "email" },
                { label: "واتساب", value: "whatsapp" },
              ]}
              active={logChannelFilter}
              onChange={setLogChannelFilter}
            />

            {logsLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : logs.length === 0 ? (
              <EmptyState title="لا توجد سجلات إرسال بعد" />
            ) : (
              <DashCard>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-xs text-right">
                    <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                      <tr>
                        <th className="px-4 py-3">القناة</th>
                        <th className="px-4 py-3">المستلم</th>
                        <th className="px-4 py-3">القالب / العنوان</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">الوقت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C9A84C]/10">
                      {logs.map((log) => {
                        const st =
                          deliveryStatusAr[log.status] ??
                          deliveryStatusAr.simulated;
                        return (
                          <tr key={log.id}>
                            <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                              {log.channel === "email"
                                ? "بريد إلكتروني"
                                : "واتساب"}
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]" dir="ltr">
                              {log.recipient}
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A] max-w-xs truncate">
                              {log.subject ?? log.template}
                              <span className="block text-[10px] opacity-60 truncate">
                                {log.body}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}
                              >
                                {st.label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]/60">
                              {formatArabicShortDate(log.createdAt)} ·{" "}
                              {formatArabicTime(log.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </DashCard>
            )}
          </div>
        )}
      </div>

      {/* ── CAMPAIGN BUILDER MODAL ── */}
      {showBuilder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 bg-black/80 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setShowBuilder(false)}
        >
          <form
            onSubmit={handleSubmitCampaign}
            onClick={(e) => e.stopPropagation()}
            className="my-auto bg-[#0D2318] border border-[#C9A84C]/30 rounded-2xl w-full max-w-4xl p-4 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#C9A84C]/15 pb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[#C9A84C]" />
                <h3 className="text-[#F0E6D3] font-bold text-base">
                  منشئ الحملات والاستهداف الذكي
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowBuilder(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid lg:grid-cols-5 gap-5">
              {/* Right Column: Form */}
              <div className="lg:col-span-3 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      اسم الحملة الداخلي
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: خصم تجديد رمضان"
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2 text-sm text-[#F0E6D3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      نوع الحملة
                    </label>
                    <select
                      value={cCategory}
                      onChange={(e) => setCCategory(e.target.value as CampaignCategory)}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-sm text-[#F0E6D3]"
                    >
                      <option value="renewal">تجديد اشتراك</option>
                      <option value="discount">حملة خصم وعرض</option>
                      <option value="engagement">تشجيع ومتابعة</option>
                      <option value="billing">مالية وفواتير</option>
                      <option value="announcement">إعلان عام</option>
                    </select>
                  </div>
                </div>

                {/* Audience Selector */}
                <div className="p-3.5 rounded-xl bg-[#0B1F14]/70 border border-[#C9A84C]/15 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#C9A84C]">
                    <Users className="w-4 h-4" /> تحديد الشريحة المستهدفة
                  </div>
                  <select
                    value={cSegment}
                    onChange={(e) => setCSegment(e.target.value as SegmentType)}
                    className="w-full bg-[#0D2318] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-sm text-[#F0E6D3]"
                  >
                    {(Object.keys(segmentLabels) as SegmentType[]).map((k) => (
                      <option key={k} value={k}>
                        {segmentLabels[k]}
                      </option>
                    ))}
                  </select>

                  {cSegment === "role" && (
                    <select
                      value={cRole}
                      onChange={(e) => setCRole(e.target.value as any)}
                      className="w-full bg-[#0D2318] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                    >
                      <option value="student">الطلاب</option>
                      <option value="teacher">المعلمون</option>
                      <option value="parent">أولياء الأمور</option>
                    </select>
                  )}

                  {cSegment === "expiring_subscriptions" && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#C8B89A]">
                      <label className="flex items-center gap-2">
                        تنتهي خلال
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={cExpDays}
                          onChange={(e) => setCExpDays(Number(e.target.value) || 7)}
                          className="w-16 bg-[#0D2318] border border-[#C9A84C]/25 rounded-lg px-2 py-1 text-center text-[#F0E6D3]"
                        />
                        أيام
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cIncludeParents}
                          onChange={(e) => setCIncludeParents(e.target.checked)}
                          className="accent-[#C9A84C]"
                        />
                        تضمين أولياء الأمور تلقائياً
                      </label>
                    </div>
                  )}

                  {(cSegment === "expired_subscriptions" ||
                    cSegment === "pending_payment") && (
                    <label className="flex items-center gap-1.5 text-xs text-[#C8B89A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cIncludeParents}
                        onChange={(e) => setCIncludeParents(e.target.checked)}
                        className="accent-[#C9A84C]"
                      />
                      تضمين أولياء الأمور المرتبطين بالطلاب
                    </label>
                  )}

                  {cSegment === "inactive_students" && (
                    <label className="flex items-center gap-2 text-xs text-[#C8B89A]">
                      لا توجد جلسات خلال آخر
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={cInactiveDays}
                        onChange={(e) => setCInactiveDays(Number(e.target.value) || 14)}
                        className="w-16 bg-[#0D2318] border border-[#C9A84C]/25 rounded-lg px-2 py-1 text-center text-[#F0E6D3]"
                      />
                      يوماً
                    </label>
                  )}

                  {cSegment === "high_streak" && (
                    <label className="flex items-center gap-2 text-xs text-[#C8B89A]">
                      الحد الأدنى لسلسلة المواظبة
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={cMinStreak}
                        onChange={(e) => setCMinStreak(Number(e.target.value) || 7)}
                        className="w-16 bg-[#0D2318] border border-[#C9A84C]/25 rounded-lg px-2 py-1 text-center text-[#F0E6D3]"
                      />
                      يوم
                    </label>
                  )}

                  {cSegment === "package_holders" && (
                    <select
                      value={cPackageId}
                      onChange={(e) =>
                        setCPackageId(e.target.value ? Number(e.target.value) : "")
                      }
                      className="w-full bg-[#0D2318] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                    >
                      <option value="">جميع الباقات النشطة</option>
                      {packages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({Number(p.priceMonthly)} ر.س)
                        </option>
                      ))}
                    </select>
                  )}

                  {cSegment === "custom_users" && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="ابحث بالاسم أو البريد..."
                        value={cUserSearch}
                        onChange={(e) => setCUserSearch(e.target.value)}
                        className="w-full bg-[#0D2318] border border-[#C9A84C]/20 rounded-lg px-3 py-1.5 text-xs text-[#F0E6D3]"
                      />
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                        {customCandidates.map((u) => (
                          <label
                            key={u.id}
                            className="flex items-center justify-between gap-2 text-xs text-[#C8B89A] px-2 py-1 rounded-lg hover:bg-white/5 cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={cCustomIds.includes(u.id)}
                                onChange={(e) =>
                                  setCCustomIds((prev) =>
                                    e.target.checked
                                      ? [...prev, u.id]
                                      : prev.filter((id) => id !== u.id),
                                  )
                                }
                                className="accent-[#C9A84C]"
                              />
                              <span className="text-[#F0E6D3]">{u.name}</span>
                            </span>
                            <span className="text-[10px] opacity-60">{u.role}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Title & Body + Variable Chips */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      عنوان ورسالة الإشعار
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {VARIABLES.map((v) => (
                        <button
                          key={v.token}
                          type="button"
                          onClick={() => setCBody((b) => `${b}${b ? " " : ""}${v.token}`)}
                          className="px-2 py-0.5 rounded-md bg-[#162F20] border border-[#C9A84C]/25 text-[#E2C06E] text-[10px] font-bold hover:bg-[#C9A84C]/15"
                          title={v.token}
                        >
                          + {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="عنوان الإشعار..."
                    value={cTitle}
                    onChange={(e) => setCTitle(e.target.value)}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2 text-sm text-[#F0E6D3]"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="اكتب نص الرسالة مع إمكانية إدراج المتغيرات أعلاه..."
                    value={cBody}
                    onChange={(e) => setCBody(e.target.value)}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2 text-sm text-[#F0E6D3] resize-none"
                  />
                </div>

                {/* Coupon + Priority + CTA */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      إرفاق كوبون خصم (اختياري)
                    </label>
                    <select
                      value={cCouponId}
                      onChange={(e) =>
                        setCCouponId(e.target.value ? Number(e.target.value) : "")
                      }
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                    >
                      <option value="">بدون كوبون</option>
                      {activeCoupons.map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.code} — خصم {cp.discountLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      الأولوية
                    </label>
                    <select
                      value={cPriority}
                      onChange={(e) =>
                        setCPriority(e.target.value as NotificationPriority)
                      }
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                    >
                      <option value="normal">عادي</option>
                      <option value="high">مرتفع (مهم)</option>
                      <option value="urgent">عاجل</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      نص زر الإجراء (اختياري)
                    </label>
                    <input
                      type="text"
                      placeholder="مثال: تجديد الاشتراك"
                      value={cActionLabel}
                      onChange={(e) => setCActionLabel(e.target.value)}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A]">
                      الرابط الداخلي عند الضغط
                    </label>
                    <select
                      value={
                        ACTION_PRESETS.some((p) => p.url === cActionUrl)
                          ? cActionUrl
                          : "custom"
                      }
                      onChange={(e) => {
                        if (e.target.value !== "custom") setCActionUrl(e.target.value);
                      }}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                    >
                      <option value="">بدون رابط</option>
                      {ACTION_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                      {cActionUrl &&
                        !ACTION_PRESETS.some((p) => p.url === cActionUrl) && (
                          <option value="custom">مخصص: {cActionUrl}</option>
                        )}
                    </select>
                  </div>
                </div>

                {/* Channels & Dispatch Mode */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#0B1F14]/70 border border-[#C9A84C]/15">
                  <div className="flex flex-wrap gap-3 text-xs text-[#C8B89A]">
                    {(
                      [
                        { id: "in_app", label: "داخل المنصة" },
                        { id: "email", label: "البريد الإلكتروني" },
                        { id: "whatsapp", label: "واتساب" },
                      ] as const
                    ).map((ch) => (
                      <label
                        key={ch.id}
                        className="flex items-center gap-1.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={cChannels.includes(ch.id)}
                          onChange={() => toggleChannel(ch.id)}
                          className="accent-[#C9A84C]"
                        />
                        {ch.label}
                      </label>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {(
                      [
                        { id: "send_now", label: "إرسال فوري" },
                        { id: "schedule", label: "جدولة" },
                        { id: "draft", label: "مسودة" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCMode(m.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                          cMode === m.id
                            ? "bg-[#C9A84C] text-[#0B1F14] border-[#C9A84C]"
                            : "border-[#C9A84C]/25 text-[#C8B89A]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {cMode === "schedule" && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#C8B89A] flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-[#C9A84C]" />
                      موعد الإرسال المجدول
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={cScheduledAt}
                      onChange={(e) => setCScheduledAt(e.target.value)}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-xs text-[#F0E6D3]"
                    />
                  </div>
                )}
              </div>

              {/* Left Column: Live Preview & Audience */}
              <div className="lg:col-span-2 space-y-4">
                <div className="p-4 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F0E6D3] flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-[#C9A84C]" /> معاينة الجمهور
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#C9A84C]/15 text-[#E2C06E] text-xs font-black">
                      {previewLoading ? "..." : `${previewCount} مستلم`}
                    </span>
                  </div>
                  {previewSample.length === 0 ? (
                    <p className="text-[11px] text-[#C8B89A]/50 py-2">
                      لا يوجد مستخدمون مطابقون لهذه الشريحة حالياً.
                    </p>
                  ) : (
                    <div className="max-h-44 overflow-y-auto divide-y divide-[#C9A84C]/10">
                      {previewSample.map((r) => (
                        <div key={r.userId} className="py-2 text-[11px]">
                          <p className="text-[#F0E6D3] font-bold">{r.name}</p>
                          <p className="text-[#C8B89A]/60 text-[10px]">
                            {r.reason}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Rendered Message Card */}
                <div className="p-4 rounded-xl bg-[#162F20] border border-[#C9A84C]/30 space-y-2.5">
                  <p className="text-[10px] text-[#C9A84C] font-bold">
                    معاينة شكل الإشعار عند المستلم
                  </p>
                  <div className="p-3.5 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#C9A84C]" />
                      <p className="text-xs font-bold text-[#F0E6D3]">
                        {cTitle ? renderPreviewText(cTitle) : "عنوان الإشعار"}
                      </p>
                    </div>
                    <p className="text-[11px] text-[#C8B89A]/80 leading-relaxed whitespace-pre-line">
                      {cBody
                        ? renderPreviewText(cBody)
                        : "سيظهر نص الرسالة المخصص لكل مستلم هنا..."}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {selectedCouponObj && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#C9A84C]/15 border border-dashed border-[#C9A84C]/50 text-[#E2C06E] font-mono text-[10px] font-bold">
                          <Tag className="w-2.5 h-2.5" />
                          {selectedCouponObj.code} ({selectedCouponObj.discountLabel})
                        </span>
                      )}
                      {cActionUrl && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-[10px] font-bold">
                          {cActionLabel || "فتح التفاصيل"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#C9A84C]/15">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-4 py-2 rounded-xl border border-[#C9A84C]/25 text-[#C8B89A] text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={cSubmitting || (cMode === "send_now" && previewCount === 0)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {cSubmitting
                  ? "جارٍ التنفيذ..."
                  : cMode === "send_now"
                    ? `إرسال الآن (${previewCount})`
                    : cMode === "schedule"
                      ? "جدولة الحملة"
                      : "حفظ كمسودة"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── CREATE COUPON MODAL ── */}
      {showCouponModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 bg-black/75 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setShowCouponModal(false)}
        >
          <form
            onSubmit={handleCreateCoupon}
            onClick={(e) => e.stopPropagation()}
            className="my-auto bg-[#0D2318] border border-[#C9A84C]/30 rounded-2xl w-full max-w-md p-5 sm:p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#C9A84C]" /> إنشاء كوبون خصم جديد
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowCouponModal(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                required
                dir="ltr"
                placeholder="RAMADAN20"
                value={cpCode}
                onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                className="flex-1 bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-sm font-mono text-[#E2C06E]"
              />
              <button
                type="button"
                onClick={() =>
                  setCpCode(
                    `AKF${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
                  )
                }
                className="px-3 py-2 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold"
              >
                توليد
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="عنوان العرض (مثال: خصم التجديد المبكر)"
              value={cpTitle}
              onChange={(e) => setCpTitle(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2 text-sm text-[#F0E6D3]"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={cpType}
                onChange={(e) =>
                  setCpType(e.target.value as "percent" | "fixed")
                }
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-sm text-[#F0E6D3]"
              >
                <option value="percent">نسبة مئوية (%)</option>
                <option value="fixed">مبلغ ثابت (ر.س)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                max={cpType === "percent" ? 90 : 5000}
                step="0.5"
                value={cpValue}
                onChange={(e) => setCpValue(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2 text-sm text-[#F0E6D3]"
              />
            </div>

            <select
              value={cpPackageId}
              onChange={(e) => setCpPackageId(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
            >
              <option value="">صالح لجميع الباقات</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  مخصص لباقة: {p.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] text-[#C8B89A]/70">
                  الحد الأقصى للاستخدام (اختياري)
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="∞"
                  value={cpMaxUses}
                  onChange={(e) => setCpMaxUses(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-[#C8B89A]/70">
                  تاريخ الانتهاء (اختياري)
                </label>
                <input
                  type="date"
                  value={cpExpiresAt}
                  onChange={(e) => setCpExpiresAt(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={cpSubmitting}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {cpSubmitting ? "جارٍ الإنشاء..." : "حفظ الكوبون"}
            </button>
          </form>
        </div>
      )}

      {/* ── TEST DELIVERY MODAL ── */}
      {showTest && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSendTest}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">
                إرسال رسالة اختبارية
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowTest(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={testChannel}
              onChange={(e) =>
                setTestChannel(e.target.value as "email" | "whatsapp")
              }
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="email">بريد إلكتروني</option>
              <option value="whatsapp">واتساب</option>
            </select>
            <input
              type="text"
              required
              dir="ltr"
              placeholder={
                testChannel === "email" ? "name@example.com" : "+9665XXXXXXXX"
              }
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={3}
              placeholder="نص رسالة الاختبار (اختياري)"
              value={testMsg}
              onChange={(e) => setTestMsg(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] resize-none"
            />
            <button
              type="submit"
              disabled={sendTest.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold"
            >
              {sendTest.isPending ? "جارٍ الإرسال..." : "إرسال الاختبار"}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}

function AutomationRuleCard({
  rule,
  coupons,
  onUpdated,
}: {
  rule: AutomationRuleItem;
  coupons: DiscountCouponItem[];
  onUpdated: () => void;
}) {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(rule.isEnabled);
  const [thresholdDays, setThresholdDays] = useState(rule.thresholdDays);
  const [cooldownDays, setCooldownDays] = useState(rule.cooldownDays);
  const [includeParents, setIncludeParents] = useState(rule.includeParents);
  const [channels, setChannels] = useState<ChannelType[]>(rule.channels);
  const [couponId, setCouponId] = useState<string>(
    rule.couponId ? String(rule.couponId) : "",
  );
  const [titleTemplate, setTitleTemplate] = useState(rule.titleTemplate);
  const [bodyTemplate, setBodyTemplate] = useState(rule.bodyTemplate);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  const toggleCh = (ch: ChannelType) => {
    setChannels((prev) =>
      prev.includes(ch)
        ? prev.length > 1
          ? prev.filter((x) => x !== ch)
          : prev
        : [...prev, ch],
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateAutomation(rule.id, {
        isEnabled: enabled,
        thresholdDays,
        cooldownDays,
        includeParents,
        channels,
        couponId: couponId ? Number(couponId) : null,
        titleTemplate: titleTemplate.trim(),
        bodyTemplate: bodyTemplate.trim(),
      });
      onUpdated();
      toast({ title: `تم حفظ قاعدة «${rule.name}»` });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر الحفظ",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await runAutomationNow(rule.id);
      onUpdated();
      toast({
        title: `تم تشغيل القاعدة`,
        description: `أُرسلت إلى ${res.triggeredCount} مستخدم (بريد: ${res.emailSent} · واتساب: ${res.whatsappSent})`,
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "تعذر التشغيل",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <DashCard className={`p-5 space-y-4 ${enabled ? "border-[#C9A84C]/30" : "opacity-80"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[#F0E6D3] font-bold text-sm">{rule.name}</h3>
          <p className="text-[#C8B89A]/65 text-xs mt-1 leading-relaxed">
            {rule.description}
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="w-4 h-4 accent-[#C9A84C]"
          />
          <span className={enabled ? "text-emerald-300" : "text-[#C8B89A]/50"}>
            {enabled ? "مفعّلة" : "متوقفة"}
          </span>
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="text-[10px] text-[#C8B89A]/70 block">المدة (أيام)</span>
          <input
            type="number"
            min={1}
            max={90}
            value={thresholdDays}
            onChange={(e) => setThresholdDays(Number(e.target.value) || 7)}
            className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-lg px-2.5 py-1.5 text-[#F0E6D3]"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-[#C8B89A]/70 block">عدم التكرار (أيام)</span>
          <input
            type="number"
            min={1}
            max={90}
            value={cooldownDays}
            onChange={(e) => setCooldownDays(Number(e.target.value) || 7)}
            className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-lg px-2.5 py-1.5 text-[#F0E6D3]"
          />
        </label>
        <label className="space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[10px] text-[#C8B89A]/70 block">كوبون خصم مرفق</span>
          <select
            value={couponId}
            onChange={(e) => setCouponId(e.target.value)}
            className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-lg px-2 py-1.5 text-[#F0E6D3]"
          >
            <option value="">بدون كوبون</option>
            {coupons.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} ({c.discountLabel})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-2">
        <input
          type="text"
          value={titleTemplate}
          onChange={(e) => setTitleTemplate(e.target.value)}
          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-lg px-3 py-1.5 text-xs text-[#F0E6D3]"
        />
        <textarea
          rows={2}
          value={bodyTemplate}
          onChange={(e) => setBodyTemplate(e.target.value)}
          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-lg px-3 py-1.5 text-xs text-[#F0E6D3] resize-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C8B89A]">
        <div className="flex flex-wrap gap-2.5">
          {(
            [
              { id: "in_app", label: "منصة" },
              { id: "email", label: "بريد" },
              { id: "whatsapp", label: "واتساب" },
            ] as const
          ).map((ch) => (
            <label key={ch.id} className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={channels.includes(ch.id)}
                onChange={() => toggleCh(ch.id)}
                className="accent-[#C9A84C]"
              />
              {ch.label}
            </label>
          ))}
        </div>
        <label className="flex items-center gap-1 cursor-pointer text-[11px]">
          <input
            type="checkbox"
            checked={includeParents}
            onChange={(e) => setIncludeParents(e.target.checked)}
            className="accent-[#C9A84C]"
          />
          مع أولياء الأمور
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C9A84C]/10 text-[10px] text-[#C8B89A]/60">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-[#C9A84C]" />
            مرسل: {rule.totalTriggered}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            آخر تشغيل: {rule.lastRunAt ? formatArabicShortDate(rule.lastRunAt) : "لم تعمل بعد"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRun()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162F20] border border-[#C9A84C]/25 text-[#C9A84C] text-[11px] font-bold hover:bg-[#C9A84C]/15 disabled:opacity-50"
          >
            <Play className="w-3 h-3" /> {running ? "جارٍ..." : "تشغيل الآن"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-[11px] font-bold hover:bg-[#E2C06E] disabled:opacity-50"
          >
            <Save className="w-3 h-3" /> {saving ? "..." : "حفظ"}
          </button>
        </div>
      </div>
    </DashCard>
  );
}
