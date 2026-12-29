import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  X,
  Play,
  CheckCircle,
  XCircle,
  ChevronRight,
  ChevronLeft,
  Clock,
  UserCheck,
  UserX,
  Video,
  Trash2,
  Save,
} from "lucide-react";
import {
  useGetMyTeacherSessions,
  useGetMyTeacherStudents,
  useCreateMyTeacherSession,
  useUpdateSession,
  useRecordSessionAttendance,
  useGetMyTeacherAvailability,
  useUpdateMyTeacherAvailability,
  getGetMyTeacherSessionsQueryKey,
  getGetMyTeacherAvailabilityQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./shared";
import {
  formatArabicDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

const WEEK_DAYS = [
  { day: 0, label: "الأحد" },
  { day: 1, label: "الإثنين" },
  { day: 2, label: "الثلاثاء" },
  { day: 3, label: "الأربعاء" },
  { day: 4, label: "الخميس" },
  { day: 5, label: "الجمعة" },
  { day: 6, label: "السبت" },
];

interface EditableSlot {
  key: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export default function TeacherSchedulePage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useGetMyTeacherSessions();
  const { data: studentsData } = useGetMyTeacherStudents();
  const { data: availData, isLoading: availLoading } =
    useGetMyTeacherAvailability();
  const createSession = useCreateMyTeacherSession();
  const updateSession = useUpdateSession();
  const recordAttendance = useRecordSessionAttendance();
  const updateAvailability = useUpdateMyTeacherAvailability();

  const [tab, setTab] = useState<"schedule" | "availability">("schedule");
  const [weekOffset, setWeekOffset] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [surah, setSurah] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [createError, setCreateError] = useState("");

  const [slots, setSlots] = useState<EditableSlot[]>([]);
  const [slotsHydrated, setSlotsHydrated] = useState(false);

  useEffect(() => {
    if (availData?.slots && !slotsHydrated) {
      setSlots(
        availData.slots.map((s) => ({
          key: `srv-${s.id}`,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: s.isActive,
        })),
      );
      setSlotsHydrated(true);
    }
  }, [availData, slotsHydrated]);

  const sessions = data?.sessions ?? [];
  const students = studentsData?.students ?? [];
  const activeAvailSummary = (availData?.slots ?? []).filter((s) => s.isActive);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 86400000);

  const todaySessions = sessions
    .filter((s) => {
      const t = new Date(s.scheduledAt).getTime();
      return t >= today.getTime() && t < tomorrow.getTime();
    })
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );

  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay() + weekOffset * 7);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);

  const weeklySessions = sessions
    .filter((s) => {
      const t = new Date(s.scheduledAt).getTime();
      return t >= weekStart.getTime() && t < weekEnd.getTime();
    })
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );

  const totalMinutes = weeklySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const totalHours = (totalMinutes / 60).toFixed(1);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !scheduledAt) return;
    setCreateError("");
    try {
      await createSession.mutateAsync({
        data: {
          studentId: Number(studentId),
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes: Number(durationMinutes),
          ...(surah.trim() ? { surah: surah.trim() } : {}),
          ...(meetingUrl.trim() ? { meetingUrl: meetingUrl.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getGetMyTeacherSessionsQueryKey() });
      toast({ title: "تم إنشاء الجلسة بنجاح" });
      setShowCreate(false);
      setStudentId("");
      setScheduledAt("");
      setSurah("");
      setMeetingUrl("");
      setDurationMinutes(45);
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تحقق من البيانات";
      setCreateError(msg);
      toast({
        variant: "destructive",
        title: "تعذر إنشاء الجلسة",
        description: msg,
      });
    }
  };

  const changeStatus = async (
    id: number,
    status: "live" | "completed" | "cancelled",
  ) => {
    try {
      await updateSession.mutateAsync({ id, data: { status } });
      qc.invalidateQueries({ queryKey: getGetMyTeacherSessionsQueryKey() });
      toast({ title: `تم تحديث حالة الجلسة إلى ${sessionStatusAr[status]}` });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "حاول مرة أخرى";
      toast({
        variant: "destructive",
        title: "تعذر تحديث الجلسة",
        description: msg,
      });
    }
  };

  const markAttendance = async (id: number, attended: boolean) => {
    try {
      await recordAttendance.mutateAsync({ id, data: { attended } });
      toast({ title: attended ? "تم تسجيل حضور الطالب" : "تم تسجيل غياب الطالب" });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "حاول مرة أخرى";
      toast({
        variant: "destructive",
        title: "تعذر تسجيل الحضور",
        description: msg,
      });
    }
  };

  const addSlot = (dayOfWeek: number) => {
    setSlots((prev) => [
      ...prev,
      {
        key: `new-${dayOfWeek}-${Date.now()}-${Math.random()}`,
        dayOfWeek,
        startTime: "16:00",
        endTime: "18:00",
        isActive: true,
      },
    ]);
  };

  const updateSlot = (key: string, patch: Partial<EditableSlot>) => {
    setSlots((prev) =>
      prev.map((s) => (s.key === key ? { ...s, ...patch } : s)),
    );
  };

  const removeSlot = (key: string) => {
    setSlots((prev) => prev.filter((s) => s.key !== key));
  };

  const handleSaveAvailability = async () => {
    try {
      const res = await updateAvailability.mutateAsync({
        data: {
          slots: slots.map((s) => ({
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: s.isActive,
          })),
        },
      });
      setSlots(
        res.slots.map((s) => ({
          key: `srv-${s.id}`,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: s.isActive,
        })),
      );
      qc.invalidateQueries({ queryKey: getGetMyTeacherAvailabilityQueryKey() });
      toast({ title: "تم حفظ أوقات التوفر الأسبوعية بنجاح" });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تحقق من عدم تداخل الأوقات";
      toast({
        variant: "destructive",
        title: "تعذر حفظ أوقات التوفر",
        description: msg,
      });
    }
  };

  const renderSessionRow = (s: (typeof sessions)[number]) => (
    <div
      key={s.id}
      className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-[#F0E6D3] font-bold text-sm">{s.studentName ?? "طالب"}</p>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${
              sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
            }`}
          >
            {sessionStatusAr[s.status] ?? s.status}
          </span>
        </div>
        <p className="text-[#C8B89A]/60 text-xs mt-1 flex items-center gap-2 flex-wrap">
          <span>{formatArabicDate(s.scheduledAt)}</span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" /> {formatArabicTime(s.scheduledAt)} ({s.durationMinutes} د)
          </span>
          {s.surah && (
            <>
              <span>·</span>
              <span>{s.surah}</span>
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {(s.status === "scheduled" || s.status === "live") && (
          <Link href={`/dashboard/classroom/${s.id}`}>
            <span
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                s.status === "live"
                  ? "bg-emerald-500 text-[#0B1F14] hover:bg-emerald-400"
                  : "bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] hover:bg-[#C9A84C]/25"
              }`}
            >
              <Video className="w-3 h-3" /> دخول القاعة
            </span>
          </Link>
        )}
        {s.status === "scheduled" && (
          <button
            type="button"
            disabled={updateSession.isPending}
            onClick={() => void changeStatus(s.id, "live")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E]"
          >
            <Play className="w-3 h-3" /> ابدأ
          </button>
        )}
        {(s.status === "scheduled" || s.status === "live") && (
          <>
            <button
              type="button"
              disabled={updateSession.isPending}
              onClick={() => void changeStatus(s.id, "completed")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold hover:bg-emerald-500/25"
            >
              <CheckCircle className="w-3 h-3" /> إتمام
            </button>
            <button
              type="button"
              disabled={updateSession.isPending}
              onClick={() => void changeStatus(s.id, "cancelled")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-bold hover:bg-red-500/20"
            >
              <XCircle className="w-3 h-3" /> إلغاء
            </button>
          </>
        )}
        <button
          type="button"
          title="تسجيل حضور"
          disabled={recordAttendance.isPending}
          onClick={() => void markAttendance(s.id, true)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/25 text-blue-400 text-xs font-bold hover:bg-blue-500/20"
        >
          <UserCheck className="w-3 h-3" /> حاضر
        </button>
        <button
          type="button"
          title="تسجيل غياب"
          disabled={recordAttendance.isPending}
          onClick={() => void markAttendance(s.id, false)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-[#C9A84C]/15 text-[#C8B89A] text-xs font-bold hover:bg-white/10"
        >
          <UserX className="w-3 h-3" /> غائب
        </button>
      </div>
    </div>
  );

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="جدولي"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabBar
            tabs={[
              { label: "الجدول والجلسات", value: "schedule" },
              {
                label: "أوقات التوفر الأسبوعية",
                value: "availability",
                count: activeAvailSummary.length,
              },
            ]}
            active={tab}
            onChange={setTab}
          />
          {tab === "schedule" ? (
            <button
              type="button"
              onClick={() => {
                setCreateError("");
                setShowCreate(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] w-fit"
            >
              <Plus className="w-4 h-4" /> جلسة جديدة
            </button>
          ) : (
            <button
              type="button"
              disabled={updateAvailability.isPending}
              onClick={() => void handleSaveAvailability()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50 w-fit"
            >
              <Save className="w-4 h-4" />
              {updateAvailability.isPending ? "جارٍ الحفظ..." : "حفظ أوقات التوفر"}
            </button>
          )}
        </div>

        {tab === "schedule" ? (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="w-9 h-9 rounded-xl bg-[#162F20] border border-[#C9A84C]/15 flex items-center justify-center text-[#C8B89A] hover:text-[#C9A84C]"
                aria-label="الأسبوع السابق"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-[#F0E6D3] bg-[#162F20] border border-[#C9A84C]/15 px-4 py-2 rounded-xl">
                {weekOffset === 0
                  ? "الأسبوع الحالي"
                  : `${formatArabicDate(weekStart)} — ${formatArabicDate(new Date(weekEnd.getTime() - 86400000))}`}
              </span>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="w-9 h-9 rounded-xl bg-[#162F20] border border-[#C9A84C]/15 flex items-center justify-center text-[#C8B89A] hover:text-[#C9A84C]"
                aria-label="الأسبوع التالي"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <StatCard value={todaySessions.length} label="جلسات اليوم" />
              <StatCard
                value={weeklySessions.length}
                label="جلسات الأسبوع"
                color="text-blue-400"
                borderColor="border-blue-500/20"
              />
              <StatCard
                value={`${totalHours} س`}
                label="ساعات الأسبوع"
                color="text-emerald-400"
                borderColor="border-emerald-500/20"
              />
            </div>

            {isLoading ? (
              <div className="h-40 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : isError ? (
              <ErrorState onRetry={() => refetch()} />
            ) : (
              <>
                <DashCard>
                  <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                    <h2 className="text-[#F0E6D3] font-bold text-sm">جلسات اليوم</h2>
                  </div>
                  {todaySessions.length === 0 ? (
                    <EmptyState title="لا توجد جلسات مجدولة اليوم" />
                  ) : (
                    <div className="divide-y divide-[#C9A84C]/10">
                      {todaySessions.map(renderSessionRow)}
                    </div>
                  )}
                </DashCard>

                <DashCard>
                  <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                    <h2 className="text-[#F0E6D3] font-bold text-sm">جلسات الأسبوع</h2>
                  </div>
                  {weeklySessions.length === 0 ? (
                    <EmptyState title="لا توجد جلسات في هذا الأسبوع" />
                  ) : (
                    <div className="divide-y divide-[#C9A84C]/10">
                      {weeklySessions.map(renderSessionRow)}
                    </div>
                  )}
                </DashCard>
              </>
            )}
          </>
        ) : availLoading ? (
          <div className="h-60 bg-[#162F20] rounded-2xl animate-pulse" />
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[#C8B89A]/70">
              حدّد أوقات توفرك الأسبوعية لتظهر للإدارة عند جدولة الجلسات الجديدة، مع منع تعارض المواعيد تلقائياً.
            </p>
            {WEEK_DAYS.map(({ day, label }) => {
              const daySlots = slots.filter((s) => s.dayOfWeek === day);
              return (
                <DashCard key={day} className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[#F0E6D3] font-bold text-sm">{label}</span>
                    <button
                      type="button"
                      onClick={() => addSlot(day)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25"
                    >
                      <Plus className="w-3.5 h-3.5" /> إضافة فترة
                    </button>
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="text-[#C8B89A]/45 text-xs">غير متاح في هذا اليوم</p>
                  ) : (
                    <div className="space-y-2">
                      {daySlots.map((slot) => (
                        <div
                          key={slot.key}
                          className="flex flex-wrap items-center gap-3 bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl p-3"
                        >
                          <label className="flex items-center gap-1.5 text-xs text-[#C8B89A] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={slot.isActive}
                              onChange={(e) =>
                                updateSlot(slot.key, { isActive: e.target.checked })
                              }
                              className="accent-[#C9A84C]"
                            />
                            نشط
                          </label>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-[#C8B89A]/70">من</span>
                            <input
                              type="time"
                              value={slot.startTime}
                              onChange={(e) =>
                                updateSlot(slot.key, { startTime: e.target.value })
                              }
                              className="bg-[#162F20] border border-[#C9A84C]/20 rounded-lg px-2.5 py-1.5 text-[#F0E6D3]"
                            />
                            <span className="text-[#C8B89A]/70">إلى</span>
                            <input
                              type="time"
                              value={slot.endTime}
                              onChange={(e) =>
                                updateSlot(slot.key, { endTime: e.target.value })
                              }
                              className="bg-[#162F20] border border-[#C9A84C]/20 rounded-lg px-2.5 py-1.5 text-[#F0E6D3]"
                            />
                          </div>
                          <button
                            type="button"
                            aria-label="حذف الفترة"
                            onClick={() => removeSlot(slot.key)}
                            className="mr-auto text-red-400/80 hover:text-red-400 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">جدولة جلسة جديدة</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowCreate(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeAvailSummary.length > 0 && (
              <div className="bg-[#162F20] border border-[#C9A84C]/15 rounded-xl p-3 text-[11px] space-y-1.5">
                <p className="text-[#C9A84C] font-bold">أوقات توفرك المعتمدة:</p>
                <div className="flex flex-wrap gap-1.5">
                  {activeAvailSummary.map((s) => (
                    <span
                      key={s.id}
                      className="px-2 py-0.5 rounded-full bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C8B89A]"
                    >
                      {WEEK_DAYS.find((d) => d.day === s.dayOfWeek)?.label}{" "}
                      {s.startTime}–{s.endTime}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">الطالب</label>
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="">اختر الطالب...</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                التاريخ والوقت
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  المدة (دقيقة)
                </label>
                <input
                  type="number"
                  min={15}
                  max={120}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  السورة / المقرر
                </label>
                <input
                  type="text"
                  value={surah}
                  onChange={(e) => setSurah(e.target.value)}
                  placeholder="مثال: البقرة (1–15)"
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                رابط اجتماع مخصص (Zoom / Google Meet — اختياري)
              </label>
              <input
                type="url"
                dir="ltr"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://zoom.us/j/... (اتركه فارغاً لإنشاء قاعة مدمجة تلقائياً)"
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-xs text-[#F0E6D3]"
              />
            </div>

            {createError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2">
                {createError}
              </p>
            )}

            <button
              type="submit"
              disabled={createSession.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {createSession.isPending ? "جارٍ الإنشاء..." : "إنشاء الجلسة"}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
