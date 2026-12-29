import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Award, Flame, BookOpen, Star, Lock, Eye, ExternalLink, X } from "lucide-react";
import {
  useGetMyStudentProfile,
  useGetMyStudentEvaluations,
  useGetMyStudentSessions,
  useGetMyStudentMemorization,
  useListCertificates,
  type Certificate,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CertificateCard from "@/components/CertificateCard";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./shared";
import { formatArabicShortDate } from "@/lib/apiHelpers";

type Cat = "all" | "hifz" | "streak" | "tajweed" | "sessions" | "ai";

export default function StudentAchievementsPage() {
  const [section, setSection] = useState<"badges" | "tree" | "certificates">("badges");
  const [cat, setCat] = useState<Cat>("all");
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [aiLogs, setAiLogs] = useState<Array<{ accuracyPct: number }>>([]);

  useEffect(() => {
    fetch("/api/ai/recitation/logs", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((d: { logs?: Array<{ accuracyPct: number }> }) => {
        setAiLogs(d.logs ?? []);
      })
      .catch(() => undefined);
  }, []);

  const {
    data: profileData,
    isLoading: pLoading,
    isError: pError,
    refetch: pRefetch,
  } = useGetMyStudentProfile();
  const { data: evalData, isLoading: eLoading } = useGetMyStudentEvaluations();
  const { data: sessionsData, isLoading: sLoading } = useGetMyStudentSessions();
  const { data: memData, isLoading: mLoading } = useGetMyStudentMemorization();
  const { data: certData } = useListCertificates();

  const isLoading = pLoading || eLoading || sLoading || mLoading;

  const profile = profileData?.student;
  const evaluations = evalData?.evaluations ?? [];
  const sessions = sessionsData?.sessions ?? [];
  const certificates = certData?.certificates ?? [];

  const totalMemorized = memData?.progress?.totalJuzMemorized ?? 0;
  const bestStreak = profile?.bestStreak ?? profile?.streak ?? 0;
  const completedSessions = Math.max(
    sessions.filter((s) => s.status === "completed").length,
    profile?.totalSessions ?? 0,
  );
  const avgTajweed =
    evaluations.length > 0
      ? Math.round(
          evaluations.reduce((sum, e) => sum + e.tajweedScore, 0) /
            evaluations.length,
        )
      : 0;
  const hasHighEval = evaluations.some((e) => e.tajweedScore >= 90);

  const achievements = [
    { id: 1, category: "hifz" as const, title: "الجزء الأول", desc: "الانتهاء من حفظ جزء واحد كامل", unlocked: totalMemorized >= 1 },
    { id: 2, category: "hifz" as const, title: "خمسة أجزاء", desc: "إتمام حفظ 5 أجزاء من القرآن الكريم", unlocked: totalMemorized >= 5 },
    { id: 3, category: "hifz" as const, title: "عشرة أجزاء", desc: "إتمام حفظ 10 أجزاء من القرآن الكريم", unlocked: totalMemorized >= 10 },
    { id: 4, category: "hifz" as const, title: "نصف القرآن", desc: "إتمام حفظ 15 جزءاً كاملاً", unlocked: totalMemorized >= 15 },
    { id: 5, category: "streak" as const, title: "أسبوع من المواظبة", desc: "المواظبة لمدة 7 أيام متتالية", unlocked: bestStreak >= 7 },
    { id: 6, category: "streak" as const, title: "شهر من المواظبة", desc: "المواظبة لمدة 30 يوماً متتالية", unlocked: bestStreak >= 30 },
    { id: 7, category: "tajweed" as const, title: "بداية متقنة", desc: "الحصول على تقييم تجويد بمتوسط 80٪ أو أكثر", unlocked: avgTajweed >= 80 },
    { id: 8, category: "tajweed" as const, title: "إتقان التجويد", desc: "تحقيق درجة 90٪ أو أكثر في التجويد", unlocked: hasHighEval },
    { id: 9, category: "sessions" as const, title: "أول جلسة", desc: "إتمام أول جلسة تعليمية بنجاح", unlocked: completedSessions >= 1 },
    { id: 10, category: "sessions" as const, title: "عشر جلسات", desc: "إتمام 10 جلسات قرآنية", unlocked: completedSessions >= 10 },
    { id: 11, category: "sessions" as const, title: "خمسون جلسة", desc: "إتمام 50 جلسة قرآنية", unlocked: completedSessions >= 50 },
    { id: 12, category: "sessions" as const, title: "نادي المائة", desc: "الوصول لـ 100 جلسة مكتملة", unlocked: completedSessions >= 100 },
    { id: 13, category: "ai" as const, title: "أول تسميع ذكي", desc: "إتمام أول تمرين في المسمّع الذكي بالذكاء الاصطناعي", unlocked: aiLogs.length >= 1 },
    { id: 14, category: "ai" as const, title: "دقة 90%+ بالتسميع الذكي", desc: "تحقيق دقة 90% أو أكثر في جلسة تسميع ذكي", unlocked: aiLogs.some((l) => l.accuracyPct >= 90) },
    { id: 15, category: "ai" as const, title: "متقن المراجعة الذكية", desc: "إتمام 5 جلسات تسميع ذكي محفوظة", unlocked: aiLogs.length >= 5 },
  ];

  const filtered =
    cat === "all" ? achievements : achievements.filter((a) => a.category === cat);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="إنجازاتي وشهاداتي"
    >
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : pError ? (
        <ErrorState onRetry={() => pRefetch()} />
      ) : (
        <div className="space-y-6">
          <TabBar
            tabs={[
              { label: "شارات الإنجاز", value: "badges", count: unlockedCount },
              { label: "شجرة الحفظ", value: "tree", count: totalMemorized },
              { label: "شهاداتي الرسمية", value: "certificates", count: certificates.length },
            ]}
            active={section}
            onChange={setSection}
          />

          {section === "tree" ? (
            <DashCard className="p-8 text-center space-y-5 border-[#C9A84C]/30">
              {(() => {
                const stage =
                  totalMemorized >= 20
                    ? "دوحة القرآن المثمرة"
                    : totalMemorized >= 10
                      ? "شجرة مثمرة"
                      : totalMemorized >= 5
                        ? "شجرة نامية"
                        : totalMemorized >= 1
                          ? "شتلة طيبة"
                          : "بذرة الحفظ المباركة";
                const fruits = Math.min(30, totalMemorized);
                const fruitCoords = [
                  [160, 120], [200, 95], [240, 120], [180, 150], [220, 150],
                  [145, 165], [255, 165], [200, 125], [165, 95], [235, 95],
                ];
                return (
                  <>
                    <div>
                      <span className="inline-block px-4 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold mb-2">
                        مرحلة النمو الحالية: {stage}
                      </span>
                      <h2 className="text-xl font-bold text-[#F0E6D3]">
                        شجرة حفظك المباركة ({totalMemorized} / 30 جزءاً)
                      </h2>
                      <p className="text-xs text-[#C8B89A]/70 mt-1">
                        كل جزء تحفظه يُثمر ثمرة ذهبية جديدة في شجرة حفظك!
                      </p>
                    </div>
                    <svg viewBox="0 0 400 320" className="w-full max-w-md mx-auto">
                      <ellipse cx="200" cy="285" rx="120" ry="18" fill="#163a26" />
                      <rect x="184" y="185" width="32" height="100" rx="10" fill="#6b4423" />
                      <circle cx="200" cy="140" r={60 + Math.min(35, fruits * 2)} fill="#15803d" opacity="0.88" />
                      <circle cx="155" cy="155" r={38 + Math.min(20, fruits)} fill="#166534" opacity="0.92" />
                      <circle cx="245" cy="155" r={38 + Math.min(20, fruits)} fill="#166534" opacity="0.92" />
                      <circle cx="200" cy="100" r={34 + Math.min(18, fruits)} fill="#22c55e" opacity="0.7" />
                      {fruitCoords.slice(0, Math.min(10, Math.max(fruits > 0 ? 1 : 0, Math.ceil(fruits / 3)))).map(([x, y], i) => (
                        <circle key={i} cx={x} cy={y} r="9" fill="#E2C06E" stroke="#fff3c4" strokeWidth="2" />
                      ))}
                    </svg>
                    <p className="text-xs text-[#E2C06E] font-bold">
                      أفضل سلسلة مواظبة: {bestStreak} يوم · جلسات مكتملة: {completedSessions} · جلسات تسميع ذكي: {aiLogs.length}
                    </p>
                  </>
                );
              })()}
            </DashCard>
          ) : section === "badges" ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard icon={Award} value={`${unlockedCount}/${achievements.length}`} label="إجمالي الإنجازات" />
                <StatCard
                  icon={BookOpen}
                  value={achievements.filter((a) => a.category === "hifz" && a.unlocked).length}
                  label="شارات الحفظ"
                  color="text-emerald-400"
                  borderColor="border-emerald-500/20"
                />
                <StatCard
                  icon={Flame}
                  value={achievements.filter((a) => a.category === "streak" && a.unlocked).length}
                  label="شارات المواظبة"
                />
                <StatCard
                  icon={Star}
                  value={achievements.filter((a) => a.category === "tajweed" && a.unlocked).length}
                  label="شارات التجويد"
                  color="text-blue-400"
                  borderColor="border-blue-500/20"
                />
                <StatCard
                  icon={Award}
                  value={achievements.filter((a) => a.category === "sessions" && a.unlocked).length}
                  label="شارات الجلسات"
                />
              </div>

              <TabBar
                tabs={[
                  { label: "الكل", value: "all" },
                  { label: "الحفظ", value: "hifz" },
                  { label: "المواظبة", value: "streak" },
                  { label: "التجويد", value: "tajweed" },
                  { label: "الجلسات", value: "sessions" },
                  { label: "التسميع الذكي", value: "ai" },
                ]}
                active={cat}
                onChange={setCat}
              />

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filtered.map((a) => (
                  <DashCard
                    key={a.id}
                    className={`p-5 ${
                      a.unlocked ? "border-[#C9A84C]/35" : "opacity-60 border-[#C9A84C]/10"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          a.unlocked
                            ? "bg-[#C9A84C]/20 border border-[#C9A84C]/40 text-[#C9A84C]"
                            : "bg-[#0B1F14] border border-[#C9A84C]/10 text-[#C8B89A]/40"
                        }`}
                      >
                        {a.unlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                      </div>
                      <div>
                        <h3 className="text-[#F0E6D3] font-bold text-sm">{a.title}</h3>
                        <p className="text-[#C8B89A]/60 text-xs mt-1">{a.desc}</p>
                        <p
                          className={`text-[10px] font-bold mt-2 ${
                            a.unlocked ? "text-emerald-400" : "text-[#C8B89A]/40"
                          }`}
                        >
                          {a.unlocked ? "مكتمل" : "قيد التحقيق"}
                        </p>
                      </div>
                    </div>
                  </DashCard>
                ))}
              </div>
            </>
          ) : certificates.length === 0 ? (
            <EmptyState
              title="لا توجد شهادات رسمية بعد"
              message="ستظهر شهاداتك المعتمدة هنا فور إصدارها من معلمك أو إدارة الأكاديمية."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {certificates.map((c) => (
                <DashCard key={c.id} className="p-5 space-y-3 border-[#C9A84C]/30">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[#F0E6D3] font-bold text-sm">{c.title}</h3>
                      <p className="text-xs text-[#C9A84C] mt-1">التقدير: {c.grade}</p>
                      <p className="text-[11px] text-[#C8B89A]/60 mt-0.5">
                        {formatArabicShortDate(c.issuedAt)}
                      </p>
                    </div>
                    <Award className="w-6 h-6 text-[#C9A84C] shrink-0" />
                  </div>
                  <p dir="ltr" className="text-[11px] font-mono text-[#C8B89A]/70">
                    {c.verificationCode}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(c)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-xs font-bold"
                    >
                      <Eye className="w-3.5 h-3.5" /> عرض / PDF
                    </button>
                    <Link href={`/verify/${c.verificationCode}`}>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold cursor-pointer">
                        <ExternalLink className="w-3 h-3" /> تحقق
                      </span>
                    </Link>
                  </div>
                </DashCard>
              ))}
            </div>
          )}
        </div>
      )}

      {previewCert && (
        <div
          role="dialog"
          aria-modal="true"
          className="print-modal-root fixed inset-0 z-50 bg-black/80 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="print-modal-sheet my-auto w-full max-w-3xl bg-[#0D2318] border border-[#C9A84C]/30 rounded-2xl p-3 sm:p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end print:hidden">
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPreviewCert(null)}
                className="text-[#C8B89A]/70 hover:text-[#F0E6D3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <CertificateCard cert={previewCert} />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
