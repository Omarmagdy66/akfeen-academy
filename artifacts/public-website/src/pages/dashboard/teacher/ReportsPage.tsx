import { Download } from "lucide-react";
import { useGetMyTeacherStudents } from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  EmptyState,
  ErrorState,
  ScoreBadge,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./shared";
import { downloadCsv } from "@/lib/apiHelpers";

function avgOf(values: Array<number | null | undefined>): number | null {
  const nums = values.filter((v): v is number => typeof v === "number");
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

export default function TeacherReportsPage() {
  const { data, isLoading, isError, refetch } = useGetMyTeacherStudents();
  const students = data?.students ?? [];

  const avgTajweed = avgOf(students.map((s) => s.tajweedScore));
  const avgMem = avgOf(students.map((s) => s.memorizationScore));
  const avgAttn = avgOf(students.map((s) => s.attendanceRate));
  const avgHw = avgOf(students.map((s) => s.hwCompletion));

  const ranked = students
    .map((s) => {
      const overall = avgOf([s.tajweedScore, s.memorizationScore, s.attentionScore]);
      return { ...s, overall };
    })
    .sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));

  const topPerformers = ranked.filter((s) => s.overall !== null).slice(0, 3);
  const needsSupport = ranked.filter((s) => s.overall !== null && s.overall < 75);

  const exportCsv = () => {
    downloadCsv(
      "teacher-students-report.csv",
      ["الاسم", "المستوى", "الأجزاء المحفوظة", "التجويد", "الحفظ", "الحضور", "إنجاز الواجبات"],
      ranked.map((s) => [
        s.name,
        s.level ?? "—",
        s.totalJuzMemorized ?? 0,
        s.tajweedScore !== null && s.tajweedScore !== undefined ? `${s.tajweedScore}%` : "—",
        s.memorizationScore !== null && s.memorizationScore !== undefined
          ? `${s.memorizationScore}%`
          : "—",
        s.attendanceRate !== null && s.attendanceRate !== undefined
          ? `${s.attendanceRate}%`
          : "—",
        s.hwCompletion !== null && s.hwCompletion !== undefined ? `${s.hwCompletion}%` : "—",
      ]),
    );
  };

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="تقارير الطلاب"
    >
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              disabled={students.length === 0}
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> تصدير CSV
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              value={avgTajweed !== null ? `${avgTajweed}٪` : "—"}
              label="متوسط التجويد"
              color="text-blue-400"
              borderColor="border-blue-500/20"
            />
            <StatCard
              value={avgMem !== null ? `${avgMem}٪` : "—"}
              label="متوسط الحفظ"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              value={avgAttn !== null ? `${avgAttn}٪` : "—"}
              label="متوسط الحضور"
            />
            <StatCard
              value={avgHw !== null ? `${avgHw}٪` : "—"}
              label="إنجاز الواجبات"
              color="text-amber-400"
              borderColor="border-amber-500/20"
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <DashCard className="p-5">
              <h2 className="text-[#F0E6D3] font-bold text-sm mb-3">الأفضل أداءً</h2>
              {topPerformers.length === 0 ? (
                <EmptyState title="لا توجد تقييمات كافية بعد" />
              ) : (
                <div className="space-y-2.5">
                  {topPerformers.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between bg-[#0B1F14] rounded-xl px-4 py-3 border border-[#C9A84C]/10"
                    >
                      <span className="text-[#F0E6D3] text-sm font-bold">{s.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-black text-xs">{s.overall}٪</span>
                        <ScoreBadge score={s.overall!} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </DashCard>

            <DashCard className="p-5">
              <h2 className="text-[#F0E6D3] font-bold text-sm mb-3">بحاجة لمتابعة إضافية</h2>
              {needsSupport.length === 0 ? (
                <EmptyState title="جميع الطلاب المقيمين بأداء جيد" />
              ) : (
                <div className="space-y-2.5">
                  {needsSupport.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between bg-[#0B1F14] rounded-xl px-4 py-3 border border-amber-500/20"
                    >
                      <span className="text-[#F0E6D3] text-sm font-bold">{s.name}</span>
                      <span className="text-amber-400 font-black text-xs">{s.overall}٪</span>
                    </div>
                  ))}
                </div>
              )}
            </DashCard>
          </div>

          <DashCard>
            <div className="px-5 py-4 border-b border-[#C9A84C]/10">
              <h2 className="text-[#F0E6D3] font-bold text-sm">مقارنة الطلاب</h2>
            </div>
            {ranked.length === 0 ? (
              <EmptyState title="لا يوجد طلاب مسجلون بعد" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs text-right">
                  <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                    <tr>
                      <th className="px-4 py-3">الطالب</th>
                      <th className="px-4 py-3">المستوى</th>
                      <th className="px-4 py-3">الحفظ</th>
                      <th className="px-4 py-3">التجويد</th>
                      <th className="px-4 py-3">درجة الحفظ</th>
                      <th className="px-4 py-3">الحضور</th>
                      <th className="px-4 py-3">الواجبات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C9A84C]/10">
                    {ranked.map((s) => (
                      <tr key={s.id} className="hover:bg-white/5">
                        <td className="px-4 py-3 font-bold text-[#F0E6D3]">{s.name}</td>
                        <td className="px-4 py-3 text-[#C8B89A]/70">{s.level ?? "—"}</td>
                        <td className="px-4 py-3 text-[#C9A84C] font-bold">
                          {s.totalJuzMemorized ?? 0}/30
                        </td>
                        <td className="px-4 py-3 text-blue-400 font-bold">
                          {s.tajweedScore !== null && s.tajweedScore !== undefined
                            ? `${s.tajweedScore}٪`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-emerald-400 font-bold">
                          {s.memorizationScore !== null &&
                          s.memorizationScore !== undefined
                            ? `${s.memorizationScore}٪`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-[#F0E6D3]">
                          {s.attendanceRate !== null &&
                          s.attendanceRate !== undefined
                            ? `${s.attendanceRate}٪`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-[#F0E6D3]">
                          {s.hwCompletion !== null && s.hwCompletion !== undefined
                            ? `${s.hwCompletion}٪`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DashCard>
        </div>
      )}
    </DashboardLayout>
  );
}
