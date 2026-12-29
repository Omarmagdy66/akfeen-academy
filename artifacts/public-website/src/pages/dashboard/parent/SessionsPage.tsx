import { useState, useEffect } from "react";
import { Clock, CheckCircle, XCircle, Calendar } from "lucide-react";
import { useGetMyChildren, useGetChildSessions } from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { parentNavItems } from "./shared";
import {
  computeAttendanceRate,
  formatArabicDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";

export default function ParentSessionsPage() {
  const {
    data: childrenData,
    isLoading: cLoading,
    isError: cError,
    refetch: cRefetch,
  } = useGetMyChildren();
  const children = childrenData?.children ?? [];
  const [activeChildId, setActiveChildId] = useState<number>(0);
  const [tab, setTab] = useState<"upcoming" | "completed" | "cancelled">("upcoming");

  useEffect(() => {
    if (!activeChildId && children.length > 0) {
      setActiveChildId(children[0].id);
    }
  }, [activeChildId, children]);

  const {
    data: sessionsData,
    isLoading: sLoading,
    isError: sError,
    refetch: sRefetch,
  } = useGetChildSessions(activeChildId, {
    query: { enabled: Boolean(activeChildId) } as any,
  });

  const sessions = sessionsData?.sessions ?? [];
  const upcoming = sessions
    .filter((s) => s.status === "scheduled" || s.status === "live")
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );
  const completed = sessions.filter((s) => s.status === "completed");
  const cancelled = sessions.filter((s) => s.status === "cancelled");
  const attendanceRate = computeAttendanceRate(sessions);

  const list =
    tab === "upcoming" ? upcoming : tab === "completed" ? completed : cancelled;

  return (
    <DashboardLayout
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
      pageTitle="جلسات الأبناء"
    >
      {cLoading ? (
        <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
      ) : cError ? (
        <ErrorState onRetry={() => cRefetch()} />
      ) : children.length === 0 ? (
        <EmptyState title="لا يوجد أبناء مرتبطون بحسابك بعد" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveChildId(c.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold border ${
                  activeChildId === c.id
                    ? "bg-[#C9A84C] text-[#0B1F14] border-[#C9A84C]"
                    : "bg-[#162F20] text-[#C8B89A] border-[#C9A84C]/15"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Calendar} value={upcoming.length} label="قادمة" />
            <StatCard
              icon={CheckCircle}
              value={completed.length}
              label="مكتملة"
              color="text-emerald-400"
              borderColor="border-emerald-500/20"
            />
            <StatCard
              icon={XCircle}
              value={cancelled.length}
              label="ملغاة"
              color="text-red-400"
              borderColor="border-red-500/20"
            />
            <StatCard
              value={attendanceRate !== null ? `${attendanceRate}٪` : "—"}
              label="نسبة الحضور"
              color="text-blue-400"
              borderColor="border-blue-500/20"
            />
          </div>

          <TabBar
            tabs={[
              { label: "القادمة", value: "upcoming", count: upcoming.length },
              { label: "المكتملة", value: "completed", count: completed.length },
              { label: "الملغاة", value: "cancelled", count: cancelled.length },
            ]}
            active={tab}
            onChange={setTab}
          />

          {sLoading ? (
            <div className="h-36 bg-[#162F20] rounded-2xl animate-pulse" />
          ) : sError ? (
            <ErrorState onRetry={() => sRefetch()} />
          ) : list.length === 0 ? (
            <EmptyState title="لا توجد جلسات في هذا القسم" />
          ) : (
            <div className="space-y-3">
              {list.map((s) => (
                <DashCard key={s.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <p className="text-[#F0E6D3] font-bold text-sm">
                        {s.surah ?? "جلسة قرآن"}
                      </p>
                      <p className="text-[#C8B89A]/55 text-xs mt-1 flex items-center gap-2 flex-wrap">
                        <span>{s.teacherName ?? "المعلم"}</span>
                        <span>·</span>
                        <span>{formatArabicDate(s.scheduledAt)}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatArabicTime(s.scheduledAt)}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                        sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
                      }`}
                    >
                      {sessionStatusAr[s.status] ?? s.status}
                    </span>
                  </div>
                  {s.teacherNotes && (
                    <p className="text-xs text-[#C8B89A]/80 bg-[#0B1F14]/70 rounded-xl px-3 py-2">
                      {s.teacherNotes}
                    </p>
                  )}
                </DashCard>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
