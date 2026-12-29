import { useState } from "react";
import { Link } from "wouter";
import { Clock, BookOpen, X, User, Video } from "lucide-react";
import { useGetMyStudentSessions } from "@workspace/api-client-react";
import type { Session } from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./shared";
import {
  formatArabicDate,
  formatArabicShortDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";

export default function StudentSessionsPage() {
  const { data, isLoading, isError, refetch } = useGetMyStudentSessions();
  const [tab, setTab] = useState<"upcoming" | "completed" | "cancelled">("upcoming");
  const [selected, setSelected] = useState<Session | null>(null);

  const sessions = data?.sessions ?? [];

  const upcoming = sessions
    .filter((s) => s.status === "live" || s.status === "scheduled")
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    );
  const completed = sessions.filter((s) => s.status === "completed");
  const cancelled = sessions.filter((s) => s.status === "cancelled");

  const list =
    tab === "upcoming" ? upcoming : tab === "completed" ? completed : cancelled;

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="جلساتي"
    >
      <div className="space-y-5">
        <TabBar
          tabs={[
            { label: "القادمة", value: "upcoming", count: upcoming.length },
            { label: "المكتملة", value: "completed", count: completed.length },
            { label: "الملغاة", value: "cancelled", count: cancelled.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-[#162F20] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            title="لا توجد جلسات في هذا القسم"
            message="ستظهر جلساتك هنا بمجرد جدولتها مع معلمك."
          />
        ) : (
          <div className="space-y-3">
            {list.map((s) => {
              const d = new Date(s.scheduledAt);
              const dayNum = Number.isNaN(d.getTime()) ? "—" : d.getDate();
              const isLive = s.status === "live";
              return (
                <DashCard key={s.id} className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#0B1F14] border border-[#C9A84C]/20 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[#C9A84C] text-xl font-black leading-none">
                        {dayNum}
                      </span>
                      <span className="text-[#C8B89A]/55 text-[10px] mt-1">
                        {formatArabicShortDate(s.scheduledAt).replace(/^\d+\s*/, "")}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[#F0E6D3] font-bold text-sm">
                          {s.surah ?? "جلسة قرآن كريم"}
                        </h3>
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                            sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
                          } ${isLive ? "animate-pulse" : ""}`}
                        >
                          {sessionStatusAr[s.status] ?? s.status}
                        </span>
                      </div>
                      <p className="text-[#C8B89A]/60 text-xs mt-1 flex items-center gap-2 flex-wrap">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" /> {s.teacherName ?? "المعلم"}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatArabicTime(s.scheduledAt)} ({s.durationMinutes} د)
                        </span>
                      </p>
                      {s.teacherNotes && (
                        <p className="text-[#C8B89A]/70 text-xs mt-2 bg-[#0B1F14]/70 rounded-lg px-3 py-2">
                          {s.teacherNotes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {(s.status === "live" || s.status === "scheduled") && (
                        <Link href={`/dashboard/classroom/${s.id}`}>
                          <span
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                              isLive
                                ? "bg-emerald-500 text-[#0B1F14] hover:bg-emerald-400"
                                : "bg-[#C9A84C] text-[#0B1F14] hover:bg-[#E2C06E]"
                            }`}
                          >
                            <Video className="w-3.5 h-3.5" />
                            {isLive ? "دخول القاعة المباشرة" : "دخول القاعة"}
                          </span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelected(s)}
                        className="px-4 py-2 rounded-xl text-xs font-bold transition-colors bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] hover:bg-[#C9A84C]/25"
                      >
                        التفاصيل
                      </button>
                    </div>
                  </div>
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#C9A84C]" />
                <h3 className="text-[#F0E6D3] font-bold">
                  {selected.surah ?? "جلسة قرآن كريم"}
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSelected(null)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[#C8B89A]">
              <p>
                <span className="text-[#F0E6D3] font-bold">الحالة: </span>
                {sessionStatusAr[selected.status] ?? selected.status}
              </p>
              <p>
                <span className="text-[#F0E6D3] font-bold">المعلم: </span>
                {selected.teacherName ?? "—"}
              </p>
              <p>
                <span className="text-[#F0E6D3] font-bold">الموعد: </span>
                {formatArabicDate(selected.scheduledAt)} — {formatArabicTime(selected.scheduledAt)}
              </p>
              <p>
                <span className="text-[#F0E6D3] font-bold">المدة: </span>
                {selected.durationMinutes} دقيقة
              </p>
              {selected.teacherNotes && (
                <p>
                  <span className="text-[#F0E6D3] font-bold">ملاحظات المعلم: </span>
                  {selected.teacherNotes}
                </p>
              )}
              {selected.homeworkAssigned && (
                <p>
                  <span className="text-[#F0E6D3] font-bold">الواجب المطلوب: </span>
                  {selected.homeworkAssigned}
                </p>
              )}
            </div>

            {selected.status !== "cancelled" && (
              <Link href={`/dashboard/classroom/${selected.id}`}>
                <span className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 text-[#0B1F14] text-sm font-bold hover:bg-emerald-400 cursor-pointer">
                  <Video className="w-4 h-4" />
                  {selected.status === "live"
                    ? "دخول القاعة المباشرة الآن"
                    : "فتح القاعة المباشرة"}
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-sm font-bold hover:bg-[#C9A84C]/25"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
