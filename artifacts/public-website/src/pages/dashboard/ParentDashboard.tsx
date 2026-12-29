import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Users, Bell, Flame, BookOpen } from "lucide-react";
import {
  useGetMyChildren,
  useGetNotifications,
  useMarkNotificationRead,
  getGetNotificationsQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  SectionHeader,
  ProgressBar,
  AvatarInitials,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { parentNavItems } from "./parent/shared";
import { formatArabicShortDate } from "@/lib/apiHelpers";

export default function ParentDashboard() {
  const qc = useQueryClient();
  const {
    data: childrenData,
    isLoading: cLoading,
    isError: cError,
    refetch: cRefetch,
  } = useGetMyChildren();
  const { data: notifData, isLoading: nLoading } = useGetNotifications();
  const markRead = useMarkNotificationRead();

  const isLoading = cLoading || nLoading;
  const children = childrenData?.children ?? [];
  const notifications = notifData?.notifications ?? [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const totalMemorized = children.reduce(
    (sum, c) => sum + (c.totalJuzMemorized ?? 0),
    0,
  );
  const totalSessions = children.reduce(
    (sum, c) => sum + (c.totalSessions ?? 0),
    0,
  );

  const handleMarkOne = async (id: number, read: boolean) => {
    if (read) return;
    try {
      await markRead.mutateAsync({ id });
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
    } catch {
      // ignore silently in overview card
    }
  };

  return (
    <DashboardLayout
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
      pageTitle="لوحة ولي الأمر"
    >
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : cError ? (
        <ErrorState onRetry={() => cRefetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Users} value={children.length} label="عدد الأبناء" />
            <StatCard
              icon={BookOpen}
              value={totalMemorized}
              label="إجمالي الأجزاء المحفوظة"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              icon={Flame}
              value={totalSessions}
              label="إجمالي الجلسات"
            />
            <StatCard
              icon={Bell}
              value={unreadCount}
              label="إشعارات غير مقروءة"
              color="text-amber-400"
              borderColor="border-amber-500/20"
            />
          </div>

          <DashCard>
            <SectionHeader title="متابعة الأبناء" href="/dashboard/parent/children" />
            {children.length === 0 ? (
              <EmptyState
                title="لا يوجد أبناء مرتبطون بحسابك بعد"
                message="يرجى التواصل مع إدارة الأكاديمية لربط أبنائك بحسابك."
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4 p-5">
                {children.map((child) => {
                  const memorized = child.totalJuzMemorized ?? 0;
                  const hifzPct = Math.round(parseFloat(child.hifzPct ?? "0") || 0);
                  return (
                    <Link key={child.id} href="/dashboard/parent/children">
                      <div className="bg-[#0B1F14] rounded-2xl p-4 border border-[#C9A84C]/15 hover:border-[#C9A84C]/40 transition-colors cursor-pointer space-y-3">
                        <div className="flex items-center gap-3">
                          <AvatarInitials name={child.name ?? "؟"} size={10} />
                          <div className="min-w-0">
                            <p className="text-[#F0E6D3] font-bold text-sm truncate">
                              {child.name}
                            </p>
                            <p className="text-[#C8B89A]/55 text-xs">
                              {child.level ?? "مبتدئ"} · السلسلة: {child.streak ?? 0} يوم
                            </p>
                          </div>
                        </div>
                        <ProgressBar
                          label={`الحفظ الفعلي (${memorized}/30 جزء)`}
                          value={hifzPct}
                          max={100}
                          color="bg-emerald-500"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </DashCard>

          <DashCard>
            <SectionHeader title="أحدث الإشعارات" href="/dashboard/parent/notifications" />
            {notifications.length === 0 ? (
              <EmptyState title="لا توجد إشعارات حالياً" />
            ) : (
              <div className="divide-y divide-[#C9A84C]/10">
                {notifications.slice(0, 5).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void handleMarkOne(n.id, n.read)}
                    className={`w-full text-right px-5 py-3.5 hover:bg-white/5 transition-colors ${
                      !n.read ? "bg-[#C9A84C]/5" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[#F0E6D3] text-sm font-bold flex items-center gap-2">
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-[#C9A84C] shrink-0" />
                        )}
                        {n.title}
                      </p>
                      <span className="text-[10px] text-[#C8B89A]/45 shrink-0">
                        {formatArabicShortDate(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-[#C8B89A]/70 text-xs mt-1">{n.body}</p>
                  </button>
                ))}
              </div>
            )}
          </DashCard>
        </div>
      )}
    </DashboardLayout>
  );
}
