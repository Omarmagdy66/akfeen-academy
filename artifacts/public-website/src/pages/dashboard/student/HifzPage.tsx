import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, CheckCircle, RotateCcw, Clock, X, Search } from "lucide-react";
import {
  useGetMyStudentMemorization,
  useUpdateJuzProgress,
  useUpdateSurahProgress,
  getGetMyStudentMemorizationQueryKey,
  getGetMyStudentProfileQueryKey,
  type JuzUpdateRequestStatus,
  type SurahUpdateRequestStatus,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  CircleProgress,
  ProgressBar,
  TabBar,
  ErrorState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./shared";
import { buildFullJuzGrid, type JuzStatus } from "@/lib/apiHelpers";
import { QURAN_SURAHS, TOTAL_QURAN_AYAHS } from "@/lib/quranSurahs";
import { useToast } from "@/hooks/use-toast";

const statusMeta: Record<
  JuzStatus,
  { label: string; cell: string; dot: string; bar: string }
> = {
  memorized: {
    label: "محفوظ",
    cell: "bg-emerald-500/15 border-emerald-500/40 text-emerald-300",
    dot: "bg-emerald-400",
    bar: "bg-emerald-400",
  },
  reviewing: {
    label: "مراجعة",
    cell: "bg-[#C9A84C]/15 border-[#C9A84C]/40 text-[#E2C06E]",
    dot: "bg-[#C9A84C]",
    bar: "bg-[#C9A84C]",
  },
  in_progress: {
    label: "قيد الحفظ",
    cell: "bg-blue-500/15 border-blue-500/40 text-blue-300",
    dot: "bg-blue-400",
    bar: "bg-blue-400",
  },
  not_started: {
    label: "لم يبدأ",
    cell: "bg-[#0B1F14] border-[#C9A84C]/12 text-[#C8B89A]/50",
    dot: "bg-[#C8B89A]/30",
    bar: "bg-[#C8B89A]/25",
  },
};

export default function StudentHifzPage() {
  const { data, isLoading, isError, refetch } = useGetMyStudentMemorization();
  const updateJuz = useUpdateJuzProgress();
  const updateSurah = useUpdateSurahProgress();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [view, setView] = useState<"juz" | "surahs">("juz");
  const [editing, setEditing] = useState<{
    juz: number;
    status: JuzStatus;
    pct: number;
  } | null>(null);

  const [surahSearch, setSurahSearch] = useState("");
  const [juzFilter, setJuzFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | JuzStatus>("all");
  const [editingSurah, setEditingSurah] = useState<{
    number: number;
    name: string;
    ayahs: number;
    status: JuzStatus;
    pct: number;
    setCurrent: boolean;
  } | null>(null);

  const juzGrid = buildFullJuzGrid(data?.juz ?? []);
  const memorized = juzGrid.filter((j) => j.status === "memorized").length;
  const reviewing = juzGrid.filter((j) => j.status === "reviewing").length;
  const inProgress = juzGrid.filter((j) => j.status === "in_progress").length;
  const remaining = juzGrid.filter((j) => j.status === "not_started").length;

  const hifzPct = Math.round((memorized / 30) * 100);
  const reviewPct = Math.round((reviewing / 30) * 100);
  const inProgressPct = Math.round((inProgress / 30) * 100);
  const remainingPct = Math.max(0, 100 - hifzPct - reviewPct - inProgressPct);

  const surahMap = useMemo(() => {
    const map = new Map<number, { status: JuzStatus; pct: number }>();
    for (const s of data?.surahs ?? []) {
      map.set(s.surahNumber, {
        status: (s.status as JuzStatus) || "not_started",
        pct: parseFloat(s.pct ?? "0") || 0,
      });
    }
    return map;
  }, [data?.surahs]);

  const surahStats = useMemo(() => {
    let memCount = 0;
    let revCount = 0;
    let progCount = 0;
    let ayahsMem = 0;
    for (const meta of QURAN_SURAHS) {
      const entry = surahMap.get(meta.number);
      const st = entry?.status ?? "not_started";
      if (st === "memorized") {
        memCount++;
        ayahsMem += meta.ayahs;
      } else if (st === "reviewing") {
        revCount++;
      } else if (st === "in_progress") {
        progCount++;
        ayahsMem += Math.round((meta.ayahs * (entry?.pct ?? 0)) / 100);
      }
    }
    return { memCount, revCount, progCount, ayahsMem };
  }, [surahMap]);

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim();
    return QURAN_SURAHS.filter((meta) => {
      const st = surahMap.get(meta.number)?.status ?? "not_started";
      const matchSearch =
        !q || meta.name.includes(q) || String(meta.number) === q;
      const matchJuz = juzFilter === "all" || meta.juz === Number(juzFilter);
      const matchStatus = statusFilter === "all" || st === statusFilter;
      return matchSearch && matchJuz && matchStatus;
    });
  }, [surahSearch, juzFilter, statusFilter, surahMap]);

  const handleSaveJuz = async () => {
    if (!editing) return;
    const pct =
      editing.status === "memorized"
        ? 100
        : editing.status === "not_started"
          ? 0
          : Math.max(0, Math.min(100, editing.pct));
    try {
      await updateJuz.mutateAsync({
        data: {
          juzNumber: editing.juz,
          status: editing.status as JuzUpdateRequestStatus,
          pct,
        },
      });
      qc.invalidateQueries({ queryKey: getGetMyStudentMemorizationQueryKey() });
      qc.invalidateQueries({ queryKey: getGetMyStudentProfileQueryKey() });
      toast({ title: `تم تحديث الجزء ${editing.juz} بنجاح` });
      setEditing(null);
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "حاول مرة أخرى";
      toast({
        variant: "destructive",
        title: "تعذر تحديث الجزء",
        description: msg,
      });
    }
  };

  const handleSaveSurah = async () => {
    if (!editingSurah) return;
    const pct =
      editingSurah.status === "memorized"
        ? 100
        : editingSurah.status === "not_started"
          ? 0
          : Math.max(0, Math.min(100, editingSurah.pct));
    try {
      await updateSurah.mutateAsync({
        data: {
          surahNumber: editingSurah.number,
          status: editingSurah.status as SurahUpdateRequestStatus,
          pct,
          setCurrent: editingSurah.setCurrent,
        },
      });
      qc.invalidateQueries({ queryKey: getGetMyStudentMemorizationQueryKey() });
      qc.invalidateQueries({ queryKey: getGetMyStudentProfileQueryKey() });
      toast({ title: `تم تحديث سورة ${editingSurah.name} بنجاح` });
      setEditingSurah(null);
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "حاول مرة أخرى";
      toast({
        variant: "destructive",
        title: "تعذر تحديث السورة",
        description: msg,
      });
    }
  };

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="تتبع الحفظ والمصحف"
    >
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 bg-[#162F20] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-6">
          <TabBar
            tabs={[
              { label: "خريطة الأجزاء (30)", value: "juz" },
              {
                label: "فهرس السور (114)",
                value: "surahs",
                count: surahStats.memCount,
              },
            ]}
            active={view}
            onChange={setView}
          />

          {view === "juz" ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  icon={CheckCircle}
                  value={memorized}
                  label="أجزاء محفوظة"
                  color="text-emerald-400"
                  borderColor="border-emerald-500/20"
                />
                <StatCard icon={RotateCcw} value={reviewing} label="أجزاء قيد المراجعة" />
                <StatCard
                  icon={BookOpen}
                  value={inProgress}
                  label="أجزاء جارية"
                  color="text-blue-400"
                  borderColor="border-blue-500/20"
                />
                <StatCard
                  icon={Clock}
                  value={remaining}
                  label="أجزاء متبقية"
                  color="text-[#C8B89A]"
                  borderColor="border-[#C9A84C]/10"
                />
              </div>

              <DashCard className="p-6">
                <div className="flex flex-col md:flex-row items-center gap-6">
                  <CircleProgress pct={hifzPct} size={130} strokeWidth={10} label="محفوظ" />
                  <div className="flex-1 w-full space-y-3">
                    <ProgressBar label="محفوظ" value={hifzPct} max={100} color="bg-emerald-500" />
                    <ProgressBar label="قيد المراجعة" value={reviewPct} max={100} color="bg-[#C9A84C]" />
                    <ProgressBar label="قيد الحفظ" value={inProgressPct} max={100} color="bg-blue-500" />
                    <ProgressBar label="لم يبدأ بعد" value={remainingPct} max={100} color="bg-[#C8B89A]/30" />
                  </div>
                </div>
              </DashCard>

              <DashCard className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-[#F0E6D3] font-bold text-sm">خريطة الأجزاء الثلاثين</h2>
                    <p className="text-[#C8B89A]/50 text-xs mt-0.5">
                      اضغط على أي جزء لتحديث حالته ونسبة التقدم
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {(Object.keys(statusMeta) as JuzStatus[]).map((st) => (
                      <span key={st} className="flex items-center gap-1.5 text-[11px] text-[#C8B89A]/70">
                        <span className={`w-2.5 h-2.5 rounded-full ${statusMeta[st].dot}`} />
                        {statusMeta[st].label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2.5">
                  {juzGrid.map((item) => (
                    <button
                      key={item.juz}
                      type="button"
                      onClick={() => setEditing({ ...item })}
                      className={`rounded-xl border py-3 px-1 flex flex-col items-center justify-center transition-transform hover:scale-105 cursor-pointer ${
                        statusMeta[item.status].cell
                      }`}
                    >
                      <span className="font-black text-base leading-none">{item.juz}</span>
                      <span className="text-[9px] mt-1 opacity-80">
                        {item.status === "memorized"
                          ? "100٪"
                          : item.status === "not_started"
                            ? "—"
                            : `${Math.round(item.pct)}٪`}
                      </span>
                    </button>
                  ))}
                </div>
              </DashCard>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  icon={CheckCircle}
                  value={`${surahStats.memCount}/114`}
                  label="سور محفوظة"
                  color="text-emerald-400"
                  borderColor="border-emerald-500/20"
                />
                <StatCard
                  icon={RotateCcw}
                  value={surahStats.revCount}
                  label="سور قيد المراجعة"
                />
                <StatCard
                  icon={BookOpen}
                  value={surahStats.progCount}
                  label="سور قيد الحفظ"
                  color="text-blue-400"
                  borderColor="border-blue-500/20"
                />
                <StatCard
                  icon={Clock}
                  value={`${surahStats.ayahsMem}/${TOTAL_QURAN_AYAHS}`}
                  label="الآيات المحفوظة"
                  sub={`${Math.round((surahStats.ayahsMem / TOTAL_QURAN_AYAHS) * 100)}٪ من المصحف`}
                />
              </div>

              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#C8B89A]/40 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={surahSearch}
                    onChange={(e) => setSurahSearch(e.target.value)}
                    placeholder="ابحث باسم السورة أو رقمها (1–114)..."
                    className="w-full bg-[#162F20] border border-[#C9A84C]/15 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#F0E6D3]"
                  />
                </div>
                <select
                  value={juzFilter}
                  onChange={(e) => setJuzFilter(e.target.value)}
                  className="bg-[#162F20] border border-[#C9A84C]/15 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                >
                  <option value="all">جميع الأجزاء</option>
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      الجزء {n}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | JuzStatus)}
                  className="bg-[#162F20] border border-[#C9A84C]/15 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                >
                  <option value="all">جميع الحالات</option>
                  <option value="memorized">محفوظ</option>
                  <option value="reviewing">مراجعة</option>
                  <option value="in_progress">قيد الحفظ</option>
                  <option value="not_started">لم يبدأ</option>
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {filteredSurahs.map((meta) => {
                  const entry = surahMap.get(meta.number);
                  const st = entry?.status ?? "not_started";
                  const pct =
                    st === "memorized"
                      ? 100
                      : st === "not_started"
                        ? 0
                        : Math.round(entry?.pct ?? 0);
                  return (
                    <button
                      key={meta.number}
                      type="button"
                      onClick={() =>
                        setEditingSurah({
                          number: meta.number,
                          name: meta.name,
                          ayahs: meta.ayahs,
                          status: st,
                          pct,
                          setCurrent: false,
                        })
                      }
                      className={`text-right rounded-2xl border p-3.5 transition-transform hover:scale-[1.03] cursor-pointer space-y-2 ${statusMeta[st].cell}`}
                    >
                      <div className="flex items-center justify-between text-[10px] opacity-80">
                        <span className="font-black">#{meta.number}</span>
                        <span>{meta.revelationType}</span>
                      </div>
                      <p className="naskh text-base font-bold text-[#F0E6D3] leading-snug">
                        {meta.name}
                      </p>
                      <div className="flex items-center justify-between text-[10px] opacity-75">
                        <span>{meta.ayahs} آية</span>
                        <span>ج{meta.juz}</span>
                      </div>
                      <div className="h-1 bg-black/30 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${statusMeta[st].bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Edit Juz Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold">تحديث الجزء {editing.juz}</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setEditing(null)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">الحالة</label>
              <select
                value={editing.status}
                onChange={(e) => {
                  const status = e.target.value as JuzStatus;
                  setEditing({
                    ...editing,
                    status,
                    pct:
                      status === "memorized"
                        ? 100
                        : status === "not_started"
                          ? 0
                          : editing.pct || 50,
                  });
                }}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="not_started">لم يبدأ</option>
                <option value="in_progress">قيد الحفظ</option>
                <option value="reviewing">مراجعة</option>
                <option value="memorized">محفوظ</option>
              </select>
            </div>

            {editing.status !== "memorized" && editing.status !== "not_started" && (
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  نسبة الإنجاز ({editing.pct}٪)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={editing.pct}
                  onChange={(e) =>
                    setEditing({ ...editing, pct: Number(e.target.value) })
                  }
                  className="w-full accent-[#C9A84C]"
                />
              </div>
            )}

            <button
              type="button"
              disabled={updateJuz.isPending}
              onClick={() => void handleSaveJuz()}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {updateJuz.isPending ? "جارٍ الحفظ..." : "حفظ التحديث"}
            </button>
          </div>
        </div>
      )}

      {/* Edit Surah Modal */}
      {editingSurah && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="naskh text-[#F0E6D3] font-bold text-lg">
                  سورة {editingSurah.name}
                </h3>
                <p className="text-[11px] text-[#C8B89A]/60">
                  سورة رقم {editingSurah.number} · {editingSurah.ayahs} آية
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setEditingSurah(null)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                حالة الحفظ
              </label>
              <select
                value={editingSurah.status}
                onChange={(e) => {
                  const status = e.target.value as JuzStatus;
                  setEditingSurah({
                    ...editingSurah,
                    status,
                    pct:
                      status === "memorized"
                        ? 100
                        : status === "not_started"
                          ? 0
                          : editingSurah.pct || 50,
                  });
                }}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="not_started">لم يبدأ</option>
                <option value="in_progress">قيد الحفظ</option>
                <option value="reviewing">مراجعة</option>
                <option value="memorized">محفوظ</option>
              </select>
            </div>

            {editingSurah.status !== "memorized" &&
              editingSurah.status !== "not_started" && (
                <div>
                  <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                    نسبة الإنجاز ({editingSurah.pct}٪)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={editingSurah.pct}
                    onChange={(e) =>
                      setEditingSurah({
                        ...editingSurah,
                        pct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#C9A84C]"
                  />
                </div>
              )}

            <label className="flex items-center gap-2 text-xs text-[#C8B89A] cursor-pointer">
              <input
                type="checkbox"
                checked={editingSurah.setCurrent}
                onChange={(e) =>
                  setEditingSurah({
                    ...editingSurah,
                    setCurrent: e.target.checked,
                  })
                }
                className="accent-[#C9A84C]"
              />
              تعيين كسورتي الحالية في لوحة الطالب
            </label>

            <button
              type="button"
              disabled={updateSurah.isPending}
              onClick={() => void handleSaveSurah()}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {updateSurah.isPending ? "جارٍ الحفظ..." : "حفظ التحديث"}
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
