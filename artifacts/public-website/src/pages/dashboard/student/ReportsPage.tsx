import { useMemo } from "react";
import { Printer } from "lucide-react";
import {
  useGetMyStudentProfile,
  useGetMyStudentEvaluations,
  useGetMyStudentSessions,
  useGetMyStudentHomework,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  CircleProgress,
  StatCard,
  ScoreBadge,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./shared";
import { computeAttendanceRate, formatArabicDate } from "@/lib/apiHelpers";

export default function StudentReportsPage() {
  const {
    isLoading: pLoading,
    isError: pError,
    refetch: pRefetch,
  } = useGetMyStudentProfile();
  const {
    data: evalData,
    isLoading: eLoading,
    isError: eError,
    refetch: eRefetch,
  } = useGetMyStudentEvaluations();
  const { data: sessionsData, isLoading: sLoading } = useGetMyStudentSessions();
  const { data: hwData, isLoading: hLoading } = useGetMyStudentHomework();

  const isLoading = pLoading || eLoading || sLoading || hLoading;
  const isError = pError || eError;

  const evaluations = evalData?.evaluations ?? [];
  const sessions = sessionsData?.sessions ?? [];
  const homework = hwData?.homework ?? [];

  const completedCount = sessions.filter((s) => s.status === "completed").length;
  const cancelledCount = sessions.filter((s) => s.status === "cancelled").length;
  const attendanceRate = computeAttendanceRate(sessions);
  const hwDone = homework.filter((h) => h.status === "مكتمل").length;
  const hwPct =
    homework.length > 0 ? Math.round((hwDone / homework.length) * 100) : null;

  const avgTajweed =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((s, e) => s + e.tajweedScore, 0) / evaluations.length,
        )
      : null;
  const avgMem =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((s, e) => s + e.memorizationScore, 0) /
            evaluations.length,
        )
      : null;
  const avgAttn =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((s, e) => s + e.attentionScore, 0) / evaluations.length,
        )
      : null;

  const monthlyPerf = useMemo(() => {
    const map = new Map<
      string,
      { label: string; tajweed: number; mem: number; attn: number; count: number; sortKey: string }
    >();
    for (const e of evaluations) {
      const d = new Date(e.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", {
        month: "short",
        year: "numeric",
      });
      const curr = map.get(key) ?? {
        label,
        tajweed: 0,
        mem: 0,
        attn: 0,
        count: 0,
        sortKey: key,
      };
      curr.tajweed += e.tajweedScore;
      curr.mem += e.memorizationScore;
      curr.attn += e.attentionScore;
      curr.count += 1;
      map.set(key, curr);
    }
    return [...map.values()]
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map((m) => ({
        label: m.label,
        tajweed: Math.round(m.tajweed / m.count),
        mem: Math.round(m.mem / m.count),
        attn: Math.round(m.attn / m.count),
      }));
  }, [evaluations]);

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="تقاريري"
    >
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          onRetry={() => {
            void pRefetch();
            void eRefetch();
          }}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex justify-end print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25"
            >
              <Printer className="w-3.5 h-3.5" /> طباعة التقرير
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard value={completedCount} label="جلسات مكتملة" />
            <StatCard
              value={cancelledCount}
              label="جلسات ملغاة"
              color="text-red-400"
              borderColor="border-red-500/20"
            />
            <StatCard
              value={attendanceRate !== null ? `${attendanceRate}٪` : "—"}
              label="نسبة الحضور"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              value={hwPct !== null ? `${hwPct}٪` : "—"}
              label="إنجاز الواجبات"
              sub={`${hwDone} من ${homework.length}`}
            />
          </div>

          <DashCard className="p-4 sm:p-6">
            <h2 className="text-[#F0E6D3] font-bold text-sm mb-5">متوسط التقييمات</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 justify-items-center">
              <div className="flex flex-col items-center gap-2">
                <CircleProgress pct={avgTajweed ?? 0} size={100} strokeWidth={8} color="#60A5FA" />
                <span className="text-xs text-[#C8B89A]/70 font-bold">
                  التجويد ({avgTajweed !== null ? `${avgTajweed}٪` : "—"})
                </span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <CircleProgress pct={avgMem ?? 0} size={100} strokeWidth={8} color="#34D399" />
                <span className="text-xs text-[#C8B89A]/70 font-bold">
                  الحفظ ({avgMem !== null ? `${avgMem}٪` : "—"})
                </span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <CircleProgress pct={avgAttn ?? 0} size={100} strokeWidth={8} color="#C9A84C" />
                <span className="text-xs text-[#C8B89A]/70 font-bold">
                  الانتباه ({avgAttn !== null ? `${avgAttn}٪` : "—"})
                </span>
              </div>
            </div>
          </DashCard>

          <DashCard className="p-4 sm:p-6">
            <h2 className="text-[#F0E6D3] font-bold text-sm mb-4">الأداء الشهري (من التقييمات الفعلية)</h2>
            {monthlyPerf.length === 0 ? (
              <EmptyState title="لا توجد بيانات شهرية كافية بعد" />
            ) : (
              <div className="space-y-3">
                {monthlyPerf.map((m) => (
                  <div key={m.label} className="flex flex-col sm:grid sm:grid-cols-4 sm:items-center gap-2 sm:gap-3 text-xs">
                    <span className="text-[#F0E6D3] font-bold">{m.label}</span>
                    <div className="grid grid-cols-3 gap-2 sm:contents">
                      <div className="bg-[#0B1F14] rounded-lg px-2 py-1.5 text-center text-blue-400 font-bold">
                        تجويد: {m.tajweed}٪
                      </div>
                      <div className="bg-[#0B1F14] rounded-lg px-2 py-1.5 text-center text-emerald-400 font-bold">
                        حفظ: {m.mem}٪
                      </div>
                      <div className="bg-[#0B1F14] rounded-lg px-2 py-1.5 text-center text-[#C9A84C] font-bold">
                        انتباه: {m.attn}٪
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </DashCard>

          <DashCard>
            <div className="px-5 py-4 border-b border-[#C9A84C]/10">
              <h2 className="text-[#F0E6D3] font-bold text-sm">سجل التقييمات</h2>
            </div>
            {evaluations.length === 0 ? (
              <EmptyState title="لا توجد تقييمات مسجلة بعد" />
            ) : (
              <div className="divide-y divide-[#C9A84C]/10">
                {evaluations.map((e) => {
                  const overall = Math.round(
                    (e.tajweedScore + e.memorizationScore + e.attentionScore) / 3,
                  );
                  return (
                    <div key={e.id} className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div>
                          <p className="text-[#F0E6D3] text-sm font-bold">
                            {e.teacherName ?? "المعلم"} · {formatArabicDate(e.createdAt)}
                          </p>
                          <p className="text-[#C8B89A]/50 text-xs mt-0.5">
                            تجويد {e.tajweedScore}٪ · حفظ {e.memorizationScore}٪ · انتباه {e.attentionScore}٪
                          </p>
                        </div>
                        <ScoreBadge score={overall} />
                      </div>
                      {e.strengths && (
                        <p className="text-xs text-[#C8B89A]/80">
                          <span className="text-emerald-400 font-bold">نقاط القوة: </span>
                          {e.strengths}
                        </p>
                      )}
                      {e.improvements && (
                        <p className="text-xs text-[#C8B89A]/80">
                          <span className="text-amber-400 font-bold">جوانب التحسين: </span>
                          {e.improvements}
                        </p>
                      )}
                      {e.recommendations && (
                        <p className="text-xs text-[#C8B89A]/80">
                          <span className="text-[#C9A84C] font-bold">التوصيات: </span>
                          {e.recommendations}
                        </p>
                      )}
                      {e.homeworkAssigned && (
                        <p className="text-xs text-[#C8B89A]/80">
                          <span className="text-blue-400 font-bold">الواجب المسند: </span>
                          {e.homeworkAssigned}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </DashCard>
        </div>
      )}
    </DashboardLayout>
  );
}
