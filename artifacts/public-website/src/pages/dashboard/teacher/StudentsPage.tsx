import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import {
  useGetMyTeacherStudents,
  useGetMemorization,
  useGetStudentEvaluations,
  useUpdateJuzProgress,
  useUpdateSurahProgress,
  getGetMemorizationQueryKey,
  getGetMyTeacherStudentsQueryKey,
  type StudentSummary,
  type JuzUpdateRequestStatus,
  type SurahUpdateRequestStatus,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  AvatarInitials,
  ScoreBadge,
  ProgressBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./shared";
import { buildFullJuzGrid, formatArabicDate, type JuzStatus } from "@/lib/apiHelpers";
import { QURAN_SURAHS } from "@/lib/quranSurahs";
import { useToast } from "@/hooks/use-toast";

const levelStyle: Record<string, string> = {
  مبتدئ: "bg-blue-500/10 border-blue-500/25 text-blue-400",
  مبتدئة: "bg-blue-500/10 border-blue-500/25 text-blue-400",
  متوسط: "bg-[#C9A84C]/10 border-[#C9A84C]/25 text-[#C9A84C]",
  متقدم: "bg-emerald-500/10 border-emerald-500/25 text-emerald-400",
};

const juzCellStyle: Record<JuzStatus, string> = {
  memorized: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
  reviewing: "bg-[#C9A84C]/15 border-[#C9A84C]/40 text-[#E2C06E]",
  in_progress: "bg-blue-500/15 border-blue-500/40 text-blue-300",
  not_started: "bg-[#0B1F14] border-[#C9A84C]/12 text-[#C8B89A]/45",
};

const nextJuzStatus: Record<JuzStatus, JuzStatus> = {
  not_started: "in_progress",
  in_progress: "reviewing",
  reviewing: "memorized",
  memorized: "not_started",
};

function avgScore(s: StudentSummary): number | null {
  const vals = [s.tajweedScore, s.memorizationScore].filter(
    (v): v is number => typeof v === "number",
  );
  if (vals.length === 0) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

function StudentDrawer({
  student,
  onClose,
}: {
  student: StudentSummary;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: memData } = useGetMemorization(
    { studentId: student.id },
    { query: { enabled: Boolean(student.id) } as any },
  );
  const { data: evalData } = useGetStudentEvaluations(student.id, {
    query: { enabled: Boolean(student.id) } as any,
  });
  const updateJuz = useUpdateJuzProgress();
  const updateSurah = useUpdateSurahProgress();
  const [mapMode, setMapMode] = useState<"juz" | "surahs">("juz");
  const [surahQuery, setSurahQuery] = useState("");

  const juzGrid = buildFullJuzGrid(memData?.juz ?? []);
  const surahStatusMap = new Map<number, JuzStatus>();
  for (const s of memData?.surahs ?? []) {
    surahStatusMap.set(s.surahNumber, (s.status as JuzStatus) || "not_started");
  }
  const filteredSurahs = QURAN_SURAHS.filter((m) => {
    const q = surahQuery.trim();
    return !q || m.name.includes(q) || String(m.number) === q;
  });
  const evaluations = evalData?.evaluations ?? [];

  const cycleJuz = async (juz: number, currStatus: JuzStatus) => {
    const next = nextJuzStatus[currStatus];
    const pct =
      next === "memorized"
        ? 100
        : next === "reviewing"
          ? 80
          : next === "in_progress"
            ? 35
            : 0;
    try {
      await updateJuz.mutateAsync({
        data: {
          studentId: student.id,
          juzNumber: juz,
          status: next as JuzUpdateRequestStatus,
          pct,
        },
      });
      qc.invalidateQueries({
        queryKey: getGetMemorizationQueryKey({ studentId: student.id }),
      });
      qc.invalidateQueries({ queryKey: getGetMyTeacherStudentsQueryKey() });
      toast({ title: `تم تحديث الجزء ${juz} للطالب ${student.name}` });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تحديث الجزء",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const cycleSurah = async (surahNumber: number, surahName: string, currStatus: JuzStatus) => {
    const next = nextJuzStatus[currStatus];
    const pct =
      next === "memorized"
        ? 100
        : next === "reviewing"
          ? 80
          : next === "in_progress"
            ? 35
            : 0;
    try {
      await updateSurah.mutateAsync({
        data: {
          studentId: student.id,
          surahNumber,
          status: next as SurahUpdateRequestStatus,
          pct,
        },
      });
      qc.invalidateQueries({
        queryKey: getGetMemorizationQueryKey({ studentId: student.id }),
      });
      qc.invalidateQueries({ queryKey: getGetMyTeacherStudentsQueryKey() });
      toast({ title: `تم تحديث سورة ${surahName} للطالب ${student.name}` });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تحديث السورة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex justify-end">
      <div className="bg-[#0D2318] border-r border-[#C9A84C]/25 w-full max-w-lg h-full overflow-y-auto p-6 space-y-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <AvatarInitials name={student.name} size={11} />
            <div>
              <h3 className="text-[#F0E6D3] font-bold">{student.name}</h3>
              <p className="text-[#C8B89A]/55 text-xs">{student.email}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-[#162F20] rounded-xl p-3 border border-[#C9A84C]/10">
            <p className="text-blue-400 font-black text-base">
              {student.tajweedScore !== null && student.tajweedScore !== undefined
                ? `${student.tajweedScore}٪`
                : "—"}
            </p>
            <p className="text-[#C8B89A]/50 text-[10px]">تجويد</p>
          </div>
          <div className="bg-[#162F20] rounded-xl p-3 border border-[#C9A84C]/10">
            <p className="text-emerald-400 font-black text-base">
              {student.memorizationScore !== null &&
              student.memorizationScore !== undefined
                ? `${student.memorizationScore}٪`
                : "—"}
            </p>
            <p className="text-[#C8B89A]/50 text-[10px]">حفظ</p>
          </div>
          <div className="bg-[#162F20] rounded-xl p-3 border border-[#C9A84C]/10">
            <p className="text-[#C9A84C] font-black text-base">
              {student.attendanceRate !== null &&
              student.attendanceRate !== undefined
                ? `${student.attendanceRate}٪`
                : "—"}
            </p>
            <p className="text-[#C8B89A]/50 text-[10px]">حضور</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[#F0E6D3] font-bold text-sm">خريطة الحفظ</p>
            <div className="flex bg-[#162F20] border border-[#C9A84C]/15 rounded-lg p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setMapMode("juz")}
                className={`px-3 py-1 rounded-md ${
                  mapMode === "juz" ? "bg-[#C9A84C] text-[#0B1F14]" : "text-[#C8B89A]"
                }`}
              >
                الأجزاء (30)
              </button>
              <button
                type="button"
                onClick={() => setMapMode("surahs")}
                className={`px-3 py-1 rounded-md ${
                  mapMode === "surahs" ? "bg-[#C9A84C] text-[#0B1F14]" : "text-[#C8B89A]"
                }`}
              >
                السور (114)
              </button>
            </div>
          </div>

          <p className="text-[#C8B89A]/50 text-[11px]">
            اضغط للتبديل: لم يبدأ ← قيد الحفظ ← مراجعة ← محفوظ
          </p>

          {mapMode === "juz" ? (
            <div className="grid grid-cols-6 gap-1.5">
              {juzGrid.map((j) => (
                <button
                  key={j.juz}
                  type="button"
                  disabled={updateJuz.isPending}
                  onClick={() => void cycleJuz(j.juz, j.status)}
                  className={`rounded-lg border py-2 text-xs font-bold transition-transform hover:scale-105 ${juzCellStyle[j.status]}`}
                >
                  {j.juz}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <input
                type="text"
                value={surahQuery}
                onChange={(e) => setSurahQuery(e.target.value)}
                placeholder="بحث باسم السورة أو رقمها..."
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
              />
              <div className="grid grid-cols-3 gap-1.5 max-h-64 overflow-y-auto pl-1">
                {filteredSurahs.map((meta) => {
                  const st = surahStatusMap.get(meta.number) ?? "not_started";
                  return (
                    <button
                      key={meta.number}
                      type="button"
                      disabled={updateSurah.isPending}
                      onClick={() => void cycleSurah(meta.number, meta.name, st)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold truncate text-right transition-transform hover:scale-[1.02] ${juzCellStyle[st]}`}
                    >
                      {meta.number}. {meta.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="text-[#F0E6D3] font-bold text-sm mb-3">آخر التقييمات</p>
          {evaluations.length === 0 ? (
            <p className="text-[#C8B89A]/50 text-xs">لا توجد تقييمات مسجلة بعد.</p>
          ) : (
            <div className="space-y-2.5">
              {evaluations.slice(0, 5).map((e) => (
                <div
                  key={e.id}
                  className="bg-[#162F20] rounded-xl p-3 border border-[#C9A84C]/10 text-xs space-y-1"
                >
                  <p className="text-[#C8B89A]/55">{formatArabicDate(e.createdAt)}</p>
                  <p className="text-[#F0E6D3] font-bold">
                    تجويد {e.tajweedScore}٪ · حفظ {e.memorizationScore}٪ · انتباه {e.attentionScore}٪
                  </p>
                  {e.strengths && <p className="text-emerald-400/90">{e.strengths}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TeacherStudentsPage() {
  const { data, isLoading, isError, refetch } = useGetMyTeacherStudents();
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [selected, setSelected] = useState<StudentSummary | null>(null);

  const students = data?.students ?? [];
  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      (s.currentSurah ?? "").toLowerCase().includes(q);
    const matchLevel =
      levelFilter === "all" ||
      (levelFilter === "مبتدئ"
        ? s.level === "مبتدئ" || s.level === "مبتدئة"
        : s.level === levelFilter);
    return matchSearch && matchLevel;
  });

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="طلابي"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#C8B89A]/40 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم الطالب أو السورة..."
              className="w-full bg-[#162F20] border border-[#C9A84C]/15 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#F0E6D3]"
            />
          </div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="bg-[#162F20] border border-[#C9A84C]/15 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
          >
            <option value="all">كل المستويات</option>
            <option value="مبتدئ">مبتدئ / مبتدئة</option>
            <option value="متوسط">متوسط</option>
            <option value="متقدم">متقدم</option>
          </select>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState title="لا يوجد طلاب مطابقون" />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((s) => {
              const overall = avgScore(s);
              const hifzPct = Math.round(parseFloat(s.hifzPct ?? "0") || 0);
              return (
                <DashCard
                  key={s.id}
                  className="p-5 cursor-pointer hover:border-[#C9A84C]/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelected(s)}
                    className="w-full text-right space-y-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarInitials name={s.name} size={10} />
                        <div className="min-w-0">
                          <h3 className="text-[#F0E6D3] font-bold text-sm truncate">
                            {s.name}
                          </h3>
                          <span
                            className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full border font-bold ${
                              levelStyle[s.level ?? ""] ?? levelStyle["مبتدئ"]
                            }`}
                          >
                            {s.level ?? "مبتدئ"}
                          </span>
                        </div>
                      </div>
                      {overall !== null ? (
                        <ScoreBadge score={overall} />
                      ) : (
                        <span className="text-[10px] text-[#C8B89A]/45">لا تقييم</span>
                      )}
                    </div>

                    <ProgressBar
                      label={`الحفظ (${s.totalJuzMemorized ?? 0}/30 جزء)`}
                      value={hifzPct}
                      max={100}
                    />

                    <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                      <div className="bg-[#0B1F14] rounded-lg py-1.5">
                        <p className="text-blue-400 font-bold">
                          {s.tajweedScore !== null && s.tajweedScore !== undefined
                            ? `${s.tajweedScore}٪`
                            : "—"}
                        </p>
                        <p className="text-[#C8B89A]/45 text-[9px]">تجويد</p>
                      </div>
                      <div className="bg-[#0B1F14] rounded-lg py-1.5">
                        <p className="text-emerald-400 font-bold">
                          {s.memorizationScore !== null &&
                          s.memorizationScore !== undefined
                            ? `${s.memorizationScore}٪`
                            : "—"}
                        </p>
                        <p className="text-[#C8B89A]/45 text-[9px]">حفظ</p>
                      </div>
                      <div className="bg-[#0B1F14] rounded-lg py-1.5">
                        <p className="text-[#C9A84C] font-bold">
                          {s.attendanceRate !== null &&
                          s.attendanceRate !== undefined
                            ? `${s.attendanceRate}٪`
                            : "—"}
                        </p>
                        <p className="text-[#C8B89A]/45 text-[9px]">حضور</p>
                      </div>
                    </div>
                  </button>
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <StudentDrawer student={selected} onClose={() => setSelected(null)} />
      )}
    </DashboardLayout>
  );
}
