import { Link } from "wouter";
import { Users, UserCheck, Calendar, CreditCard, CheckCircle } from "lucide-react";
import {
  useGetAdminStats,
  useListAdminUsers,
  useListSessions,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  SectionHeader,
  ProgressBar,
  ErrorState,
  EmptyState,
  AvatarInitials,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./admin/shared";
import {
  formatArabicShortDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";

const roleLabelAr: Record<string, string> = {
  admin: "مدير",
  teacher: "معلم",
  student: "طالب",
  parent: "ولي أمر",
};

export default function AdminDashboard() {
  const {
    data: stats,
    isLoading: stLoading,
    isError: stError,
    refetch: stRefetch,
  } = useGetAdminStats();
  const { data: usersData, isLoading: uLoading } = useListAdminUsers();
  const { data: sessionsData, isLoading: sLoading } = useListSessions();

  const isLoading = stLoading || uLoading || sLoading;
  const users = usersData?.users ?? [];
  const sessions = sessionsData?.sessions ?? [];
  const recentUsers = users.slice(0, 5);
  const recentSessions = sessions.slice(0, 5);

  const activeUsersCount = users.filter((u) => u.isActive !== false).length;
  const activeRatio =
    users.length > 0 ? Math.round((activeUsersCount / users.length) * 100) : 0;

  const completionRate =
    stats && stats.totalSessions > 0
      ? Math.round((stats.completedSessions / stats.totalSessions) * 100)
      : 0;

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="لوحة الإدارة"
    >
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : stError ? (
        <ErrorState onRetry={() => stRefetch()} />
      ) : (
        <div className="space-y-6">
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
              value={stats?.totalSessions ?? 0}
              label="إجمالي الجلسات"
              sub={`مكتملة: ${stats?.completedSessions ?? 0}`}
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              icon={CreditCard}
              value={stats?.activeSubscriptions ?? 0}
              label="الاشتراكات النشطة"
            />
          </div>

          <DashCard className="p-5 grid sm:grid-cols-2 gap-5">
            <ProgressBar
              label={`معدل إتمام الجلسات (${stats?.completedSessions ?? 0}/${stats?.totalSessions ?? 0})`}
              value={completionRate}
              max={100}
              color="bg-emerald-500"
            />
            <ProgressBar
              label={`الحسابات النشطة (${activeUsersCount}/${users.length})`}
              value={activeRatio}
              max={100}
              color="bg-[#C9A84C]"
            />
          </DashCard>

          <div className="grid lg:grid-cols-2 gap-6">
            <DashCard>
              <SectionHeader
                title="أحدث المستخدمين"
                href="/dashboard/admin/students"
                linkText="إدارة الطلاب"
              />
              {recentUsers.length === 0 ? (
                <EmptyState title="لا يوجد مستخدمون مسجلون بعد" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {recentUsers.map((u) => (
                    <div
                      key={u.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarInitials name={u.name} size={9} />
                        <div className="min-w-0">
                          <p className="text-[#F0E6D3] text-sm font-bold truncate">{u.name}</p>
                          <p className="text-[#C8B89A]/50 text-xs truncate">{u.email}</p>
                        </div>
                      </div>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full border border-[#C9A84C]/25 bg-[#C9A84C]/10 text-[#C9A84C] font-bold shrink-0">
                        {roleLabelAr[u.role] ?? u.role}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </DashCard>

            <DashCard>
              <SectionHeader
                title="أحدث الجلسات"
                href="/dashboard/admin/sessions"
                linkText="كل الجلسات"
              />
              {recentSessions.length === 0 ? (
                <EmptyState title="لا توجد جلسات مسجلة بعد" />
              ) : (
                <div className="divide-y divide-[#C9A84C]/10">
                  {recentSessions.map((s) => (
                    <Link key={s.id} href="/dashboard/admin/sessions">
                      <div className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer">
                        <div className="min-w-0">
                          <p className="text-[#F0E6D3] text-sm font-bold truncate">
                            {s.surah ?? `جلسة #${s.id}`}
                          </p>
                          <p className="text-[#C8B89A]/50 text-xs mt-0.5">
                            {formatArabicShortDate(s.scheduledAt)} · {formatArabicTime(s.scheduledAt)}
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

          <div className="grid sm:grid-cols-3 gap-4">
            <Link href="/dashboard/admin/teachers">
              <DashCard className="p-4 hover:border-[#C9A84C]/40 transition-colors cursor-pointer flex items-center gap-3">
                <UserCheck className="w-5 h-5 text-blue-400" />
                <span className="text-[#F0E6D3] text-sm font-bold">إدارة المعلمين</span>
              </DashCard>
            </Link>
            <Link href="/dashboard/admin/packages">
              <DashCard className="p-4 hover:border-[#C9A84C]/40 transition-colors cursor-pointer flex items-center gap-3">
                <CreditCard className="w-5 h-5 text-[#C9A84C]" />
                <span className="text-[#F0E6D3] text-sm font-bold">إدارة الباقات</span>
              </DashCard>
            </Link>
            <Link href="/dashboard/admin/notifications">
              <DashCard className="p-4 hover:border-[#C9A84C]/40 transition-colors cursor-pointer flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                <span className="text-[#F0E6D3] text-sm font-bold">إرسال إشعار جماعي</span>
              </DashCard>
            </Link>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
