import { Link } from "wouter";
import { BookOpen, Clock, Flame, TrendingUp, CheckCircle, Calendar, Video } from "lucide-react";
import {
  useGetMyStudentProfile,
  useGetMyStudentSessions,
  useGetMyStudentHomework,
  useGetMyStudentMemorization,
  useGetMyStudentEvaluations,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  SectionHeader,
  ProgressBar,
  CircleProgress,
  ErrorState,
  EmptyState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./student/shared";
import {
  formatArabicDate,
  formatArabicTime,
  formatDueDate,
  computeAttendanceRate,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";

const weekDays = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

const hwStatusStyle: Record<string, string> = {
  مكتمل: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
  "قيد التنفيذ": "bg-blue-500/10 border-blue-500/25 text-blue-400",
  متأخر: "bg-red-500/10 border-red-500/25 text-red-400",
  معلق: "bg-[#C9A84C]/10 border-[#C9A84C]/25 text-[#C9A84C]",
};

export default function StudentDashboard() {
  const {
    data: profileData,
    isLoading: pLoading,
    isError: pError,
    refetch: pRefetch,
  } = useGetMyStudentProfile();
  const {
    data: sessionsData,
    isLoading: sLoading,
    isError: sError,
    refetch: sRefetch,
  } = useGetMyStudentSessions();
  const { data: hwData, isLoading: hLoading } = useGetMyStudentHomework();
  const { data: memData, isLoading: mLoading } = useGetMyStudentMemorization();
  const { data: evalData, isLoading: eLoading } = useGetMyStudentEvaluations();

  const isLoading = pLoading || sLoading || hLoading || mLoading || eLoading;
  const isError = pError || sError;

  const profile = profileData?.student;
  const sessions = sessionsData?.sessions ?? [];
  const homework = hwData?.homework ?? [];
  const memProgress = memData?.progress;
  const evaluations = evalData?.evaluations ?? [];

  const upcomingSessions = sessions
    .filter((s) => s.status === "live" || s.status === "scheduled")
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );
  const nextSession = upcomingSessions[0] ?? null;

  const completedSessions = sessions.filter((s) => s.status === "completed");
  const attendanceRate = computeAttendanceRate(sessions);

  const avgTajweed =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((sum, e) => sum + e.tajweedScore, 0) /
            evaluations.length,
        )
      : null;

  const hifzPct = Math.round(parseFloat(memProgress?.hifzPct ?? "0") || 0);
  const memorizedJuz = memProgress?.totalJuzMemorized ?? 0;
  const nextGoal = hifzPct < 25 ? 25 : hifzPct < 50 ? 50 : hifzPct < 75 ? 75 : 100;
  const nextGoalLabel =
    nextGoal === 25
      ? "الهدف التالي: ربع القرآن"
      : nextGoal === 50
        ? "الهدف التالي: نصف القرآن"
        : nextGoal === 75
          ? "الهدف التالي: ثلاثة أرباع القرآن"
          : "الهدف التالي: الختمة الكاملة";

  const streak = profile?.streak ?? 0;
  const activeDays = streak > 0 ? (streak % 7 === 0 ? 7 : streak % 7) : 0;
  const activeHw = homework.filter((h) => h.status !== "مكتمل");
  const latestEval = evaluations[0] ?? null;

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="لوحة الطالب"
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
          {/* Welcome banner */}
          <DashCard className="p-6 bg-gradient-to-l from-[#162F20] to-[#0D2318]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-[#F0E6D3] text-xl font-black">
                  أهلاً بك، {profile?.name ?? "طالبنا العزيز"}
                </h1>
                <p className="text-[#C8B89A]/60 text-sm mt-1">
                  السورة الحالية: {memProgress?.currentSurah ?? profile?.currentSurah ?? "الفاتحة"} · المستوى: {profile?.level ?? "مبتدئ"}
                </p>
              </div>
              <div className="flex items-center gap-3 bg-[#0B1F14]/70 border border-[#C9A84C]/20 rounded-2xl px-4 py-3">
                <Flame className="w-6 h-6 text-[#C9A84C]" />
                <div>
                  <p className="text-[#F0E6D3] font-black text-lg leading-none">{streak} يوم</p>
                  <p className="text-[#C8B89A]/50 text-[10px] mt-1">سلسلة المواظبة</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5 mt-5">
              {weekDays.map((d, i) => (
                <div key={d} className="text-center">
                  <div
                    className={`h-2 rounded-full mb-1.5 ${
                      i < activeDays ? "bg-[#C9A84C]" : "bg-[#0B1F14]"
                    }`}
                  />
                  <span className="text-[10px] text-[#C8B89A]/45">{d}</span>
                </div>
              ))}
            </div>
          </DashCard>

          {/* Next session */}
          {nextSession && (
            <DashCard className="p-5 border-[#C9A84C]/30">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-[#C9A84C]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[#C9A84C] text-xs font-bold">
                        {nextSession.status === "live" ? "جلستك جارية الآن" : "جلستك القادمة"}
                      </p>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${
                          sessionStatusStyle[nextSession.status] ?? sessionStatusStyle.scheduled
                        }`}
                      >
                        {sessionStatusAr[nextSession.status] ?? nextSession.status}
                      </span>
                    </div>
                    <p className="text-[#F0E6D3] font-bold text-base mt-1">
                      {nextSession.surah ?? "جلسة قرآن كريم"}
                    </p>
                    <p className="text-[#C8B89A]/60 text-xs mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>{formatArabicDate(nextSession.scheduledAt)}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatArabicTime(nextSession.scheduledAt)}
                      </span>
                      <span>·</span>
                      <span>{nextSession.teacherName ?? "المعلم"}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Link href={`/dashboard/classroom/${nextSession.id}`}>
                    <span
                      className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                        nextSession.status === "live"
                          ? "bg-emerald-500 text-[#0B1F14] hover:bg-emerald-400"
                          : "bg-[#C9A84C] text-[#0B1F14] hover:bg-[#E2C06E]"
                      }`}
                    >
                      <Video className="w-4 h-4" />
                      {nextSession.status === "live" ? "دخول القاعة الآن" : "دخول القاعة"}
                    </span>
                  </Link>
                  <Link href="/dashboard/student/sessions">
                    <span className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-sm font-bold hover:bg-[#C9A84C]/25 transition-colors cursor-pointer">
                      التفاصيل
                    </span>
                  </Link>
                </div>
              </div>
            </DashCard>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={BookOpen}
              value={completedSessions.length}
              label="الجلسات المكتملة"
              sub={`إجمالي السجل: ${sessions.length}`}
            />
            <StatCard
              icon={CheckCircle}
              value={attendanceRate !== null ? `${attendanceRate}٪` : "—"}
              label="نسبة الحضور"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              icon={TrendingUp}
              value={avgTajweed !== null ? `${avgTajweed}٪` : "—"}
              label="درجة التجويد"
              color="text-blue-400"
              borderColor="border-blue-500/20"
            />
            <StatCard
              icon={Flame}
              value={`${memorizedJuz}/30`}
              label="أجزاء محفوظة"
              sub={`${hifzPct}٪ من المصحف`}
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Hifz summary */}
            <DashCard className="p-5 flex flex-col items-center justify-center gap-4">
              <CircleProgress pct={hifzPct} size={120} strokeWidth={10} label="محفوظ" />
              <div className="w-full">
                <ProgressBar label={nextGoalLabel} value={hifzPct} max={nextGoal} />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                <Link href="/dashboard/student/hifz-plan" className="text-[#C9A84C] text-xs font-bold hover:underline">
                  خطة الحفظ الذكية ←
                </Link>
                <Link href="/dashboard/student/hifz" className="text-[#C8B89A]/80 text-xs font-bold hover:text-[#C9A84C] hover:underline">
                  سجل السور ←
                </Link>
              </div>
            </DashCard>

            {/* Homework */}
            <DashCard className="lg:col-span-2">
              <SectionHeader title="الواجبات النشطة" href="/dashboard/student/homework" />
              {activeHw.length === 0 ? (
                <EmptyState title="لا توجد واجبات معلقة" message="أنت منجز لكل واجباتك الحالية" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {activeHw.slice(0, 4).map((hw) => (
                    <Link key={hw.id} href="/dashboard/student/homework">
                      <div className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer">
                        <div className="min-w-0">
                          <p className="text-[#F0E6D3] text-sm font-bold truncate">{hw.title}</p>
                          <p className="text-[#C8B89A]/50 text-xs mt-0.5">
                            {hw.surah ?? "—"} · الموعد: {formatDueDate(hw.dueDate)}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold shrink-0 ${
                            hwStatusStyle[hw.status] ?? hwStatusStyle["معلق"]
                          }`}
                        >
                          {hw.status}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </DashCard>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Latest evaluation */}
            <DashCard>
              <SectionHeader title="آخر تقييم" href="/dashboard/student/reports" />
              {!latestEval ? (
                <EmptyState title="لا توجد تقييمات بعد" />
              ) : (
                <div className="p-5 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-[#0B1F14] rounded-xl p-3 text-center">
                      <p className="text-blue-400 font-black text-lg">{latestEval.tajweedScore}٪</p>
                      <p className="text-[#C8B89A]/50 text-[10px]">تجويد</p>
                    </div>
                    <div className="bg-[#0B1F14] rounded-xl p-3 text-center">
                      <p className="text-emerald-400 font-black text-lg">{latestEval.memorizationScore}٪</p>
                      <p className="text-[#C8B89A]/50 text-[10px]">حفظ</p>
                    </div>
                    <div className="bg-[#0B1F14] rounded-xl p-3 text-center">
                      <p className="text-[#C9A84C] font-black text-lg">{latestEval.attentionScore}٪</p>
                      <p className="text-[#C8B89A]/50 text-[10px]">انتباه</p>
                    </div>
                  </div>
                  {latestEval.strengths && (
                    <p className="text-[#C8B89A]/80 text-xs leading-relaxed">
                      <span className="text-emerald-400 font-bold">نقاط القوة: </span>
                      {latestEval.strengths}
                    </p>
                  )}
                  <p className="text-[#C8B89A]/45 text-[11px]">
                    المعلم: {latestEval.teacherName ?? "—"} · {formatArabicDate(latestEval.createdAt)}
                  </p>
                </div>
              )}
            </DashCard>

            {/* Upcoming list */}
            <DashCard>
              <SectionHeader title="الجلسات القادمة" href="/dashboard/student/sessions" />
              {upcomingSessions.length === 0 ? (
                <EmptyState title="لا توجد جلسات قادمة" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {upcomingSessions.slice(0, 4).map((s) => (
                    <Link key={s.id} href="/dashboard/student/sessions">
                      <div className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer">
                        <div className="min-w-0">
                          <p className="text-[#F0E6D3] text-sm font-bold truncate">
                            {s.surah ?? "جلسة قرآن"}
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
        </div>
      )}
    </DashboardLayout>
  );
}
