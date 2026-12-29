import { Download, Users, UserCheck, Calendar, CreditCard } from "lucide-react";
import {
  useGetAdminStats,
  useListTeachers,
  useListStudents,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  ErrorState,
  EmptyState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { downloadCsv } from "@/lib/apiHelpers";

export default function AdminReportsPage() {
  const {
    data: stats,
    isLoading: stLoading,
    isError: stError,
    refetch: stRefetch,
  } = useGetAdminStats();
  const { data: teachersData, isLoading: tLoading } = useListTeachers();
  const { data: studentsData, isLoading: sLoading } = useListStudents();

  const isLoading = stLoading || tLoading || sLoading;
  const teachers = teachersData?.teachers ?? [];
  const students = studentsData?.students ?? [];

  const handleExport = () => {
    const rows: Array<Array<string | number>> = [
      ["--- ملخص الأكاديمية ---", "", ""],
      ["إجمالي الطلاب", stats?.totalStudents ?? 0, ""],
      ["إجمالي المعلمين", stats?.totalTeachers ?? 0, ""],
      ["إجمالي الجلسات", stats?.totalSessions ?? 0, ""],
      ["الجلسات المكتملة", stats?.completedSessions ?? 0, ""],
      ["الاشتراكات النشطة", stats?.activeSubscriptions ?? 0, ""],
      ["", "", ""],
      ["--- المعلمون ---", "عدد الطلاب", "عدد الجلسات"],
      ...teachers.map((t) => [t.name, t.totalStudents ?? 0, t.sessionCount ?? 0]),
      ["", "", ""],
      ["--- الطلاب ---", "المستوى", "الجزء الحالي"],
      ...students.map((s) => [s.name, s.level ?? "—", s.currentJuz ?? 1]),
    ];
    downloadCsv("akfeen-academy-report.csv", ["البند / الاسم", "القيمة 1", "القيمة 2"], rows);
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="التقارير والإحصاءات"
    >
      {isLoading ? (
        <div className="h-56 bg-[#162F20] rounded-2xl animate-pulse" />
      ) : stError ? (
        <ErrorState onRetry={() => stRefetch()} />
      ) : (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E]"
            >
              <Download className="w-4 h-4" /> تصدير Excel / CSV
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Users} value={stats?.totalStudents ?? 0} label="إجمالي الطلاب" />
            <StatCard
              icon={UserCheck}
              value={stats?.totalTeachers ?? 0}
              label="إجمالي المعلمين"
              color="text-blue-400"
              borderColor="border-blue-500/20"
            />
            <StatCard
              icon={Calendar}
              value={stats?.completedSessions ?? 0}
              label="جلسات مكتملة"
              sub={`من ${stats?.totalSessions ?? 0}`}
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              icon={CreditCard}
              value={stats?.activeSubscriptions ?? 0}
              label="اشتراكات نشطة"
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <DashCard>
              <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                <h2 className="text-[#F0E6D3] font-bold text-sm">
                  أداء المعلمين ({teachers.length})
                </h2>
              </div>
              {teachers.length === 0 ? (
                <EmptyState title="لا يوجد معلمون" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {teachers.map((t) => (
                    <div
                      key={t.id}
                      className="px-5 py-3 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-[#F0E6D3]">{t.name}</span>
                      <div className="flex items-center gap-4 text-[#C8B89A]/70">
                        <span>{t.totalStudents ?? 0} طالب</span>
                        <span className="text-blue-400 font-bold">
                          {t.sessionCount ?? 0} جلسة
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </DashCard>

            <DashCard>
              <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                <h2 className="text-[#F0E6D3] font-bold text-sm">
                  الطلاب ({students.length})
                </h2>
              </div>
              {students.length === 0 ? (
                <EmptyState title="لا يوجد طلاب" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {students.map((s) => (
                    <div
                      key={s.id}
                      className="px-5 py-3 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-[#F0E6D3]">{s.name}</span>
                      <div className="flex items-center gap-4 text-[#C8B89A]/70">
                        <span>{s.level ?? "—"}</span>
                        <span className="text-[#C9A84C] font-bold">
                          جزء {s.currentJuz ?? 1}
                        </span>
                      </div>
                    </div>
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
