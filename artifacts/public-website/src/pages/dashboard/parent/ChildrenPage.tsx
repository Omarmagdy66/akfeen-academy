import { useState, useEffect } from "react";
import { Link } from "wouter";
import { MessageSquare, Flame, BookOpen } from "lucide-react";
import {
  useGetMyChildren,
  useGetMemorization,
  type StudentSummary,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  ProgressBar,
  AvatarInitials,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { parentNavItems } from "./shared";
import { buildFullJuzGrid, type JuzStatus } from "@/lib/apiHelpers";

const statusMeta: Record<JuzStatus, { label: string; cell: string; dot: string }> = {
  memorized: {
    label: "محفوظ",
    cell: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
    dot: "bg-emerald-400",
  },
  reviewing: {
    label: "مراجعة",
    cell: "bg-[#C9A84C]/15 border-[#C9A84C]/40 text-[#E2C06E]",
    dot: "bg-[#C9A84C]",
  },
  in_progress: {
    label: "قيد الحفظ",
    cell: "bg-blue-500/15 border-blue-500/40 text-blue-300",
    dot: "bg-blue-400",
  },
  not_started: {
    label: "لم يبدأ",
    cell: "bg-[#0B1F14] border-[#C9A84C]/12 text-[#C8B89A]/45",
    dot: "bg-[#C8B89A]/30",
  },
};

function ChildMemorizationView({ child }: { child: StudentSummary }) {
  const { data: memData, isLoading, isError, refetch } = useGetMemorization(
    { studentId: child.id },
    { query: { enabled: Boolean(child.id) } as any },
  );

  const juzGrid = buildFullJuzGrid(memData?.juz ?? []);
  const totalMemorized =
    memData?.progress?.totalJuzMemorized ?? child.totalJuzMemorized ?? 0;
  const hifzPct = Math.round(
    parseFloat(memData?.progress?.hifzPct ?? child.hifzPct ?? "0") || 0,
  );

  return (
    <div className="space-y-5">
      <DashCard className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AvatarInitials name={child.name} size={12} />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[#F0E6D3] font-bold text-base">{child.name}</h2>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full border border-[#C9A84C]/30 bg-[#C9A84C]/10 text-[#C9A84C] font-bold">
                  {hifzPct}٪ محفوظ
                </span>
              </div>
              <p className="text-[#C8B89A]/55 text-xs mt-1">
                المستوى: {child.level ?? "مبتدئ"} · السورة الحالية:{" "}
                {memData?.progress?.currentSurah ?? child.currentSurah ?? "الفاتحة"}
              </p>
            </div>
          </div>

          <Link href="/dashboard/parent/messages">
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] cursor-pointer">
              <MessageSquare className="w-3.5 h-3.5" /> مراسلة المعلم
            </span>
          </Link>
        </div>

        <div className="mt-5">
          <ProgressBar
            label={`إجمالي الإنجاز (${totalMemorized} من 30 جزءاً)`}
            value={hifzPct}
            max={100}
            color="bg-emerald-500"
          />
        </div>
      </DashCard>

      <div className="grid grid-cols-3 gap-4">
        <StatCard
          icon={BookOpen}
          value={totalMemorized}
          label="أجزاء محفوظة"
          color="text-emerald-400"
          borderColor="border-emerald-500/20"
        />
        <StatCard icon={Flame} value={child.streak ?? 0} label="أيام المواظبة" />
        <StatCard value={child.totalSessions ?? 0} label="إجمالي الجلسات" />
      </div>

      <DashCard className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="text-[#F0E6D3] font-bold text-sm">خريطة الحفظ الفعلية (30 جزءاً)</h3>
          <div className="flex flex-wrap gap-3">
            {(Object.keys(statusMeta) as JuzStatus[]).map((st) => (
              <span key={st} className="flex items-center gap-1.5 text-[10px] text-[#C8B89A]/70">
                <span className={`w-2 h-2 rounded-full ${statusMeta[st].dot}`} />
                {statusMeta[st].label}
              </span>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="h-32 bg-[#0B1F14] rounded-xl animate-pulse" />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : (
          <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2">
            {juzGrid.map((j) => (
              <div
                key={j.juz}
                className={`rounded-xl border py-2.5 text-center ${statusMeta[j.status].cell}`}
              >
                <p className="font-black text-sm leading-none">{j.juz}</p>
                <p className="text-[9px] mt-1 opacity-80">
                  {j.status === "memorized"
                    ? "100٪"
                    : j.status === "not_started"
                      ? "—"
                      : `${Math.round(j.pct)}٪`}
                </p>
              </div>
            ))}
          </div>
        )}
      </DashCard>
    </div>
  );
}

export default function ParentChildrenPage() {
  const { data, isLoading, isError, refetch } = useGetMyChildren();
  const children = data?.children ?? [];
  const [activeId, setActiveId] = useState<number | null>(null);

  useEffect(() => {
    if (activeId === null && children.length > 0) {
      setActiveId(children[0].id);
    }
  }, [activeId, children]);

  const activeChild = children.find((c) => c.id === activeId) ?? children[0] ?? null;

  return (
    <DashboardLayout
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
      pageTitle="أبنائي"
    >
      {isLoading ? (
        <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : children.length === 0 ? (
        <EmptyState
          title="لا يوجد أبناء مرتبطون بحسابك بعد"
          message="تواصل مع إدارة الأكاديمية لربط حسابات أبنائك."
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                  activeChild?.id === c.id
                    ? "bg-[#C9A84C] text-[#0B1F14] border-[#C9A84C]"
                    : "bg-[#162F20] text-[#C8B89A] border-[#C9A84C]/15 hover:text-[#F0E6D3]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {activeChild && <ChildMemorizationView child={activeChild} />}
        </div>
      )}
    </DashboardLayout>
  );
}
