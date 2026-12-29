import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Users, Calendar, ClipboardList, Star, Play, Clock, Video } from "lucide-react";
import {
  useGetMyTeacherProfile,
  useGetMyTeacherStudents,
  useGetMyTeacherSessions,
  useGetMyTeacherHomework,
  useUpdateSession,
  getGetMyTeacherSessionsQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  SectionHeader,
  ProgressBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./teacher/shared";
import {
  formatArabicDate,
  formatArabicTime,
  formatDueDate,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

export default function TeacherDashboard() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const {
    data: profileData,
    isLoading: pLoading,
    isError: pError,
    refetch: pRefetch,
  } = useGetMyTeacherProfile();
  const { data: studentsData, isLoading: stLoading } = useGetMyTeacherStudents();
  const {
    data: sessionsData,
    isLoading: sLoading,
    isError: sError,
    refetch: sRefetch,
  } = useGetMyTeacherSessions();
  const { data: hwData, isLoading: hLoading } = useGetMyTeacherHomework();
  const updateSession = useUpdateSession();

  const isLoading = pLoading || stLoading || sLoading || hLoading;
  const isError = pError || sError;

  const teacher = profileData?.teacher;
  const students = studentsData?.students ?? [];
  const sessions = sessionsData?.sessions ?? [];
  const homework = hwData?.homework ?? [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 86400000);

  const todaySchedule = sessions
    .filter((s) => {
      const t = new Date(s.scheduledAt).getTime();
      return t >= today.getTime() && t < tomorrow.getTime();
    })
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );

  const completedSessions = sessions.filter((s) => s.status === "completed");
  const reviewHw = homework.filter(
    (h) => h.status === "مكتمل" && !h.teacherFeedback,
  );
  const pendingHw = homework.filter((h) => h.status !== "مكتمل");

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "صباح الخير" : hour < 17 ? "مساء الخير" : "مساء النور";

  const startSession = async (id: number) => {
    try {
      await updateSession.mutateAsync({ id, data: { status: "live" } });
      qc.invalidateQueries({ queryKey: getGetMyTeacherSessionsQueryKey() });
      toast({ title: "تم بدء الجلسة بنجاح" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر بدء الجلسة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="لوحة المعلم"
    >
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          onRetry={() => {
            void pRefetch();
            void sRefetch();
          }}
        />
      ) : (
        <div className="space-y-6">
          <DashCard className="p-6 bg-gradient-to-l from-[#162F20] to-[#0D2318]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-[#F0E6D3] text-xl font-black">
                  {greeting}، {teacher?.name ?? "معلمنا الفاضل"}
                </h1>
                <p className="text-[#C8B89A]/60 text-sm mt-1">
                  {teacher?.specialization ?? "معلم قرآن كريم وتجويد"} ·{" "}
                  {todaySchedule.length > 0
                    ? `أول جلسة اليوم: ${formatArabicTime(todaySchedule[0].scheduledAt)}`
                    : "لا توجد جلسات مجدولة اليوم"}
                </p>
              </div>
              <div className="flex items-center gap-2 bg-[#0B1F14]/70 border border-[#C9A84C]/20 rounded-xl px-4 py-2.5">
                <Star className="w-4 h-4 text-[#C9A84C]" />
                <span className="text-[#F0E6D3] font-black text-sm">
                  {teacher?.rating ?? 0}٪
                </span>
                <span className="text-[#C8B89A]/50 text-[11px]">التقييم</span>
              </div>
            </div>
          </DashCard>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Users} value={students.length} label="طلابي" />
            <StatCard
              icon={Calendar}
              value={todaySchedule.length}
              label="جلسات اليوم"
              color="text-blue-400"
              borderColor="border-blue-500/20"
            />
            <StatCard
              icon={ClipboardList}
              value={reviewHw.length}
              label="واجبات للمراجعة"
              sub={`معلقة لدى الطلاب: ${pendingHw.length}`}
              color="text-amber-400"
              borderColor="border-amber-500/20"
            />
            <StatCard
              icon={Star}
              value={completedSessions.length}
              label="جلسات مكتملة"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
          </div>

          <DashCard className="p-5">
            <ProgressBar
              label={`إنجاز الجلسات (${completedSessions.length} من ${sessions.length})`}
              value={completedSessions.length}
              max={sessions.length || 1}
              color="bg-emerald-500"
            />
          </DashCard>

          <div className="grid lg:grid-cols-2 gap-6">
            <DashCard>
              <SectionHeader title="جدول اليوم" href="/dashboard/teacher/schedule" />
              {todaySchedule.length === 0 ? (
                <EmptyState title="لا توجد جلسات اليوم" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {todaySchedule.map((s) => (
                    <div
                      key={s.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[#F0E6D3] text-sm font-bold truncate">
                          {s.studentName ?? "طالب"}
                        </p>
                        <p className="text-[#C8B89A]/65 text-xs mt-0.5 flex items-center gap-1.5">
                          <Clock className="w-3 h-3 shrink-0" /> {formatArabicTime(s.scheduledAt)} ·{" "}
                          {s.surah ?? "—"}
                        </p>
                      </div>
                      <div className="flex items-center flex-wrap gap-2 shrink-0">
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                            sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
                          }`}
                        >
                          {sessionStatusAr[s.status] ?? s.status}
                        </span>
                        {s.status === "scheduled" && (
                          <button
                            type="button"
                            disabled={updateSession.isPending}
                            onClick={() => void startSession(s.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] disabled:opacity-50"
                          >
                            <Play className="w-3 h-3" /> ابدأ
                          </button>
                        )}
                        {(s.status === "live" || s.status === "scheduled") && (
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
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </DashCard>

            <DashCard>
              <SectionHeader title="واجبات بانتظار المراجعة" href="/dashboard/teacher/homework" />
              {reviewHw.length === 0 ? (
                <EmptyState title="لا توجد واجبات بانتظار المراجعة" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {reviewHw.slice(0, 4).map((hw) => (
                    <Link key={hw.id} href="/dashboard/teacher/homework">
                      <div className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer">
                        <div className="min-w-0">
                          <p className="text-[#F0E6D3] text-sm font-bold truncate">{hw.title}</p>
                          <p className="text-[#C8B89A]/50 text-xs mt-0.5">
                            {hw.studentName ?? "طالب"} · الموعد: {formatDueDate(hw.dueDate)}
                          </p>
                        </div>
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full border bg-amber-500/10 border-amber-500/25 text-amber-400 font-bold shrink-0">
                          مراجعة
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </DashCard>
          </div>

          <DashCard>
            <SectionHeader title="آخر الجلسات" href="/dashboard/teacher/sessions" />
            {sessions.length === 0 ? (
              <EmptyState title="لا توجد جلسات مسجلة بعد" />
            ) : (
              <div className="divide-y divide-[#C9A84C]/10">
                {sessions.slice(0, 5).map((s) => (
                  <Link key={s.id} href="/dashboard/teacher/sessions">
                    <div className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer">
                      <div className="min-w-0">
                        <p className="text-[#F0E6D3] text-sm font-bold truncate">
                          {s.studentName ?? "طالب"} — {s.surah ?? "جلسة قرآن"}
                        </p>
                        <p className="text-[#C8B89A]/50 text-xs mt-0.5">
                          {formatArabicDate(s.scheduledAt)} · {formatArabicTime(s.scheduledAt)}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold shrink-0 ${
                          sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
                        }`}
                      >
                        {sessionStatusAr[s.status] ?? s.status}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </DashCard>
        </div>
      )}
    </DashboardLayout>
  );
}
