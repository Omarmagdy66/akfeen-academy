import { useState } from "react";
import { Link } from "wouter";
import { Printer, Award, ExternalLink } from "lucide-react";
import {
  useGetMyChildren,
  useGetChildEvaluations,
  useGetChildSessions,
  useGetChildHomework,
  useGetMemorization,
  useListCertificates,
  getGetMemorizationQueryKey,
  type StudentSummary,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
  ScoreBadge,
} from "@/components/dashboard/shared";
import { parentNavItems } from "./shared";
import { computeAttendanceRate, formatArabicDate } from "@/lib/apiHelpers";
import { QURAN_SURAHS } from "@/lib/quranSurahs";

type Period = "weekly" | "monthly" | "all";

function inPeriod(iso: string | null | undefined, period: Period): boolean {
  if (period === "all") return true;
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const days = period === "weekly" ? 7 : 30;
  return Date.now() - d.getTime() <= days * 86400000;
}

function ChildReport({ child, period }: { child: StudentSummary; period: Period }) {
  const { data: evalData, isLoading: eLoading } = useGetChildEvaluations(child.id, {
    query: { enabled: Boolean(child.id) } as any,
  });
  const { data: sessData, isLoading: sLoading } = useGetChildSessions(child.id, {
    query: { enabled: Boolean(child.id) } as any,
  });
  const { data: hwData, isLoading: hLoading } = useGetChildHomework(child.id, {
    query: { enabled: Boolean(child.id) } as any,
  });
  const { data: memData } = useGetMemorization(
    { studentId: child.id },
    {
      query: {
        queryKey: getGetMemorizationQueryKey({ studentId: child.id }),
        enabled: Boolean(child.id),
      },
    },
  );
  const { data: certData } = useListCertificates();
  const childCerts = (certData?.certificates ?? []).filter(
    (c) => c.studentId === child.id,
  );

  if (eLoading || sLoading || hLoading) {
    return <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />;
  }

  const memSurahs = memData?.surahs ?? [];
  const memorizedSurahs = memSurahs.filter((s) => s.status === "memorized");
  const activeSurahs = memSurahs.filter(
    (s) => s.status === "in_progress" || s.status === "reviewing",
  );
  const memorizedAyahs = memorizedSurahs.reduce((sum, s) => {
    const meta = QURAN_SURAHS.find((m) => m.number === s.surahNumber);
    return sum + (meta?.ayahs ?? 0);
  }, 0);
  const memorizedJuzCount = memData?.progress?.totalJuzMemorized ?? child.totalJuzMemorized ?? 0;

  const evaluations = (evalData?.evaluations ?? []).filter((e) =>
    inPeriod(e.createdAt, period),
  );
  const sessions = (sessData?.sessions ?? []).filter((s) =>
    inPeriod(s.scheduledAt, period),
  );
  const homework = (hwData?.homework ?? []).filter((h) =>
    inPeriod(h.createdAt, period),
  );

  const attendanceRate = computeAttendanceRate(sessions);
  const hwDone = homework.filter((h) => h.status === "مكتمل").length;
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

  return (
    <DashCard className="p-5 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-[#F0E6D3] font-bold text-base">{child.name}</h2>
          <p className="text-[#C8B89A]/55 text-xs">
            {period === "weekly"
              ? "ملخص آخر 7 أيام"
              : period === "monthly"
                ? "ملخص آخر 30 يوماً"
                : "السجل الكامل"}
          </p>
        </div>
        {avgTajweed !== null && avgMem !== null && (
          <ScoreBadge score={Math.round((avgTajweed + avgMem) / 2)} />
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          value={attendanceRate !== null ? `${attendanceRate}٪` : "—"}
          label="نسبة الحضور"
          color="text-emerald-400"
          borderColor="border-emerald-500/20"
        />
        <StatCard
          value={avgTajweed !== null ? `${avgTajweed}٪` : "—"}
          label="متوسط التجويد"
          color="text-blue-400"
          borderColor="border-blue-500/20"
        />
        <StatCard
          value={avgMem !== null ? `${avgMem}٪` : "—"}
          label="متوسط الحفظ"
        />
        <StatCard
          value={`${hwDone}/${homework.length}`}
          label="واجبات مكتملة"
        />
      </div>

      {/* Mushaf Memorization Summary */}
      <div className="bg-[#0B1F14] rounded-xl p-4 border border-[#C9A84C]/15 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[#F0E6D3] font-bold text-xs">تقدم الحفظ في المصحف</p>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#C9A84C] font-bold">
            <span>{memorizedJuzCount}/30 جزء</span>
            <span>·</span>
            <span>{memorizedSurahs.length}/114 سورة</span>
            <span>·</span>
            <span>{memorizedAyahs} آية محفوظة</span>
          </div>
        </div>
        {(memorizedSurahs.length > 0 || activeSurahs.length > 0) ? (
          <div className="flex flex-wrap gap-1.5">
            {memorizedSurahs.slice(0, 12).map((s) => (
              <span
                key={s.surahNumber}
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
              >
                {s.surahName}
              </span>
            ))}
            {activeSurahs.slice(0, 8).map((s) => (
              <span
                key={s.surahNumber}
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#C9A84C]/10 border border-[#C9A84C]/25 text-[#C9A84C]"
              >
                {s.surahName} ({Math.round(parseFloat(s.pct ?? "0") || 0)}٪)
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[#C8B89A]/50 text-xs">لم تُسجل سور محفوظة بعد.</p>
        )}
      </div>

      {childCerts.length > 0 && (
        <div className="bg-[#0B1F14] rounded-xl p-4 border border-[#C9A84C]/15 space-y-2.5">
          <p className="text-[#F0E6D3] font-bold text-xs flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#C9A84C]" /> الشهادات الرسمية الصادرة
          </p>
          <div className="flex flex-wrap gap-2">
            {childCerts.map((c) => (
              <Link key={c.id} href={`/verify/${c.verificationCode}`}>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162F20] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold hover:border-[#C9A84C] cursor-pointer">
                  {c.title} ({c.grade}) <ExternalLink className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {evaluations.length === 0 ? (
        <EmptyState title="لا توجد تقييمات خلال هذه الفترة" />
      ) : (
        <div className="space-y-3">
          {evaluations.map((e) => (
            <div
              key={e.id}
              className="bg-[#0B1F14] rounded-xl p-4 border border-[#C9A84C]/10 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[#F0E6D3] font-bold">
                  {e.teacherName ?? "المعلم"} · {formatArabicDate(e.createdAt)}
                </p>
                <span className="text-[#C9A84C] font-bold">
                  تجويد {e.tajweedScore}٪ · حفظ {e.memorizationScore}٪ · انتباه {e.attentionScore}٪
                </span>
              </div>
              {e.strengths && (
                <p className="text-emerald-400/90">
                  <span className="font-bold">نقاط القوة: </span>
                  {e.strengths}
                </p>
              )}
              {e.improvements && (
                <p className="text-amber-400/90">
                  <span className="font-bold">جوانب التحسين: </span>
                  {e.improvements}
                </p>
              )}
              {e.recommendations && (
                <p className="text-[#C8B89A]/85">
                  <span className="text-[#C9A84C] font-bold">التوصيات: </span>
                  {e.recommendations}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </DashCard>
  );
}

export default function ParentReportsPage() {
  const [period, setPeriod] = useState<Period>("monthly");
  const { data, isLoading, isError, refetch } = useGetMyChildren();
  const children = data?.children ?? [];

  return (
    <DashboardLayout
      navItems={parentNavItems}
      roleLabel="ولي أمر"
      roleBadgeClass="text-emerald-400"
      pageTitle="تقارير الأبناء"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <TabBar
            tabs={[
              { label: "أسبوعي", value: "weekly" },
              { label: "شهري", value: "monthly" },
              { label: "الكل", value: "all" },
            ]}
            active={period}
            onChange={setPeriod}
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25 w-fit"
          >
            <Printer className="w-3.5 h-3.5" /> طباعة التقارير
          </button>
        </div>

        {isLoading ? (
          <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : children.length === 0 ? (
          <EmptyState title="لا يوجد أبناء مرتبطون بحسابك بعد" />
        ) : (
          <div className="space-y-6">
            {children.map((child) => (
              <ChildReport key={child.id} child={child} period={period} />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
