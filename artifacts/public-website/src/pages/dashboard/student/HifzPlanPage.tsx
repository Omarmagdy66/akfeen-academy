import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  BookOpen,
  RotateCcw,
  Layers,
  CheckCircle2,
  Flame,
  Save,
} from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { QURAN_SURAHS } from "@/lib/quranSurahs";
import { useToast } from "@/hooks/use-toast";
import { studentNavItems } from "./shared";

interface HifzPlan {
  id: number;
  goalTitle: string;
  targetSurahStart: number;
  targetSurahEnd: number;
  dailyNewPages: string;
  dailyNearReviewPages: string;
  dailyFarReviewPages: string;
  targetDays: number;
  completedDays: number;
  lastCheckinDate: string | null;
}

const PRESETS = [
  {
    goalTitle: "حفظ جزء عمّ في 30 يوماً",
    targetSurahStart: 78,
    targetSurahEnd: 114,
    dailyNewPages: "0.75",
    dailyNearReviewPages: "2",
    dailyFarReviewPages: "3",
    targetDays: 30,
  },
  {
    goalTitle: "حفظ 5 أجزاء في 6 أشهر",
    targetSurahStart: 58,
    targetSurahEnd: 114,
    dailyNewPages: "0.5",
    dailyNearReviewPages: "3",
    dailyFarReviewPages: "5",
    targetDays: 180,
  },
  {
    goalTitle: "ختمة القرآن الكريم في سنتين",
    targetSurahStart: 1,
    targetSurahEnd: 114,
    dailyNewPages: "1",
    dailyNearReviewPages: "4",
    dailyFarReviewPages: "10",
    targetDays: 604,
  },
];

export default function HifzPlanPage() {
  const { toast } = useToast();
  const [plan, setPlan] = useState<HifzPlan | null>(null);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  const [goalTitle, setGoalTitle] = useState(PRESETS[0].goalTitle);
  const [startSurah, setStartSurah] = useState(PRESETS[0].targetSurahStart);
  const [endSurah, setEndSurah] = useState(PRESETS[0].targetSurahEnd);
  const [newPages, setNewPages] = useState(PRESETS[0].dailyNewPages);
  const [nearPages, setNearPages] = useState(PRESETS[0].dailyNearReviewPages);
  const [farPages, setFarPages] = useState(PRESETS[0].dailyFarReviewPages);
  const [targetDays, setTargetDays] = useState(PRESETS[0].targetDays);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/hifz-plan/me", { credentials: "include" });
      if (!res.ok) return;
      const d = (await res.json()) as {
        plan: HifzPlan | null;
        checkedInToday: boolean;
      };
      setPlan(d.plan);
      setCheckedInToday(d.checkedInToday);
      if (d.plan) {
        setGoalTitle(d.plan.goalTitle);
        setStartSurah(d.plan.targetSurahStart);
        setEndSurah(d.plan.targetSurahEnd);
        setNewPages(d.plan.dailyNewPages);
        setNearPages(d.plan.dailyNearReviewPages);
        setFarPages(d.plan.dailyFarReviewPages);
        setTargetDays(d.plan.targetDays);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlan();
  }, [loadPlan]);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setGoalTitle(p.goalTitle);
    setStartSurah(p.targetSurahStart);
    setEndSurah(p.targetSurahEnd);
    setNewPages(p.dailyNewPages);
    setNearPages(p.dailyNearReviewPages);
    setFarPages(p.dailyFarReviewPages);
    setTargetDays(p.targetDays);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/hifz-plan/me", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalTitle,
          targetSurahStart: startSurah,
          targetSurahEnd: endSurah,
          dailyNewPages: newPages,
          dailyNearReviewPages: nearPages,
          dailyFarReviewPages: farPages,
          targetDays,
        }),
      });
      if (!res.ok) throw new Error("تعذر حفظ الخطة");
      const d = (await res.json()) as { plan: HifzPlan; checkedInToday: boolean };
      setPlan(d.plan);
      setCheckedInToday(d.checkedInToday);
      toast({ title: "تم حفظ خطة الحفظ والمراجعة الذكية" });
    } catch {
      toast({ variant: "destructive", title: "تعذر حفظ الخطة" });
    } finally {
      setSaving(false);
    }
  };

  const handleCheckin = async () => {
    setCheckingIn(true);
    try {
      const res = await fetch("/api/hifz-plan/me/checkin", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("تعذر التسجيل");
      const d = (await res.json()) as {
        plan: HifzPlan;
        checkedInToday: boolean;
        alreadyCheckedIn?: boolean;
      };
      setPlan(d.plan);
      setCheckedInToday(d.checkedInToday);
      toast({
        title: d.alreadyCheckedIn
          ? "تم تسجيل ورد اليوم مسبقاً — أحسنت!"
          : "ما شاء الله! تم تسجيل إنجاز ورد اليوم وزادت سلسلة المواظبة 🔥",
      });
    } catch {
      toast({ variant: "destructive", title: "تعذر تسجيل الإنجاز" });
    } finally {
      setCheckingIn(false);
    }
  };

  const pct = plan
    ? Math.min(100, Math.round((plan.completedDays / Math.max(1, plan.targetDays)) * 100))
    : 0;

  return (
    <DashboardLayout
      navItems={studentNavItems}
      pageTitle="خطة الحفظ الذكية"
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F0E6D3] flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-[#C9A84C]" />
            خطة الحفظ والمراجعة بالتكرار المتباعد
          </h1>
          <p className="text-xs sm:text-sm text-[#C8B89A]/75 mt-1">
            قسّم وردك اليومي إلى حفظ جديد + مراجعة قريبة + مراجعة بعيدة لضمان تثبيت المحفوظ بإتقان.
          </p>
        </div>

        {loading && (
          <div className="h-44 rounded-3xl bg-[#162F20]/70 border border-[#C9A84C]/15 animate-pulse" />
        )}

        {/* Daily Wird Cards */}
        {!loading && plan && (
          <div className="bg-[#0D2317] border-2 border-[#C9A84C]/30 rounded-3xl p-6 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#E2C06E]">{plan.goalTitle}</h2>
                <p className="text-xs text-[#C8B89A]/70 mt-0.5">
                  أُنجز {plan.completedDays} من أصل {plan.targetDays} يوماً ({pct}%)
                </p>
              </div>
              <button
                type="button"
                disabled={checkingIn || checkedInToday}
                onClick={() => void handleCheckin()}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold transition ${
                  checkedInToday
                    ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default"
                    : "btn-gold"
                }`}
              >
                {checkedInToday ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> أتممت ورد اليوم ✓
                  </>
                ) : (
                  <>
                    <Flame className="w-4 h-4" /> تسجيل إتمام ورد اليوم
                  </>
                )}
              </button>
            </div>

            <div className="w-full h-3 bg-[#162F20] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-[#E2C06E] to-[#C9A84C] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#162F20] border border-emerald-500/25 rounded-2xl p-5 space-y-1.5">
                <BookOpen className="w-5 h-5 text-emerald-300" />
                <p className="text-xs text-[#C8B89A]/75">الحفظ الجديد (السبق)</p>
                <p className="text-xl font-bold text-[#F0E6D3]">
                  {plan.dailyNewPages} صفحة / يوم
                </p>
              </div>
              <div className="bg-[#162F20] border border-sky-500/25 rounded-2xl p-5 space-y-1.5">
                <RotateCcw className="w-5 h-5 text-sky-300" />
                <p className="text-xs text-[#C8B89A]/75">المراجعة القريبة</p>
                <p className="text-xl font-bold text-[#F0E6D3]">
                  {plan.dailyNearReviewPages} صفحات / يوم
                </p>
              </div>
              <div className="bg-[#162F20] border border-[#C9A84C]/30 rounded-2xl p-5 space-y-1.5">
                <Layers className="w-5 h-5 text-[#E2C06E]" />
                <p className="text-xs text-[#C8B89A]/75">المراجعة البعيدة</p>
                <p className="text-xl font-bold text-[#F0E6D3]">
                  {plan.dailyFarReviewPages} صفحات / يوم
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Presets */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PRESETS.map((p) => (
            <button
              key={p.goalTitle}
              type="button"
              onClick={() => applyPreset(p)}
              className="text-right bg-[#162F20] border border-[#C9A84C]/20 hover:border-[#C9A84C]/55 rounded-2xl p-4 transition space-y-1"
            >
              <p className="text-sm font-bold text-[#E2C06E]">{p.goalTitle}</p>
              <p className="text-[11px] text-[#C8B89A]/70">
                جديد: {p.dailyNewPages} ص · قريبة: {p.dailyNearReviewPages} ص · بعيدة: {p.dailyFarReviewPages} ص
              </p>
            </button>
          ))}
        </div>

        {/* Custom Editor */}
        <form
          onSubmit={handleSave}
          className="bg-[#162F20] border border-[#C9A84C]/20 rounded-2xl p-6 space-y-4"
        >
          <h3 className="text-sm font-bold text-[#F0E6D3]">
            تخصيص خطة الحفظ الخاصة بك
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">اسم الهدف</label>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">المدة المستهدفة (بالأيام)</label>
              <input
                type="number"
                min={1}
                max={1825}
                value={targetDays}
                onChange={(e) => setTargetDays(Number(e.target.value) || 30)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">من سورة</label>
              <select
                value={startSurah}
                onChange={(e) => setStartSurah(Number(e.target.value))}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
              >
                {QURAN_SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">إلى سورة</label>
              <select
                value={endSurah}
                onChange={(e) => setEndSurah(Number(e.target.value))}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
              >
                {QURAN_SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">حفظ جديد (صفحات/يوم)</label>
              <input
                type="text"
                value={newPages}
                onChange={(e) => setNewPages(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">مراجعة قريبة (صفحات/يوم)</label>
              <input
                type="text"
                value={nearPages}
                onChange={(e) => setNearPages(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B89A] mb-1">مراجعة بعيدة (صفحات/يوم)</label>
              <input
                type="text"
                value={farPages}
                onChange={(e) => setFarPages(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-gold text-xs font-bold disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? "جارٍ الحفظ..." : "حفظ الخطة وتفعيل الورد اليومي"}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
