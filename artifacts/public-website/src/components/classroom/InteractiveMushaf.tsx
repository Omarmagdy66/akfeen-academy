import { useEffect, useState } from "react";
import { BookOpen, Eraser, RotateCcw } from "lucide-react";
import { QURAN_SURAHS } from "@/lib/quranSurahs";

export type MushafMarkType = "jali" | "khafi" | "tajweed";
export type MushafMarks = Record<string, MushafMarkType>;

interface Ayah {
  numberInSurah: number;
  text: string;
}

const FALLBACK_SURAHS: Record<number, Ayah[]> = {
  1: [
    { numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
    { numberInSurah: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
    { numberInSurah: 3, text: "الرَّحْمَٰنِ الرَّحِيمِ" },
    { numberInSurah: 4, text: "مَالِكِ يَوْمِ الدِّينِ" },
    { numberInSurah: 5, text: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ" },
    { numberInSurah: 6, text: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ" },
    { numberInSurah: 7, text: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ" },
  ],
  112: [
    { numberInSurah: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ" },
    { numberInSurah: 2, text: "اللَّهُ الصَّمَدُ" },
    { numberInSurah: 3, text: "لَمْ يَلِدْ وَلَمْ يُولَدْ" },
    { numberInSurah: 4, text: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ" },
  ],
  113: [
    { numberInSurah: 1, text: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ" },
    { numberInSurah: 2, text: "مِن شَرِّ مَا خَلَقَ" },
    { numberInSurah: 3, text: "وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ" },
    { numberInSurah: 4, text: "وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ" },
    { numberInSurah: 5, text: "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ" },
  ],
  114: [
    { numberInSurah: 1, text: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ" },
    { numberInSurah: 2, text: "مَلِكِ النَّاسِ" },
    { numberInSurah: 3, text: "إِلَٰهِ النَّاسِ" },
    { numberInSurah: 4, text: "مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ" },
    { numberInSurah: 5, text: "الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ" },
    { numberInSurah: 6, text: "مِنَ الْجِنَّةِ وَالنَّاسِ" },
  ],
};

const markClasses: Record<MushafMarkType, string> = {
  jali: "bg-red-500/35 border-red-400 text-red-100 underline decoration-red-400",
  khafi: "bg-amber-500/35 border-amber-400 text-amber-100 underline decoration-amber-400",
  tajweed: "bg-sky-500/30 border-sky-400 text-sky-100 underline decoration-sky-400",
};

interface InteractiveMushafProps {
  surahNumber: number;
  marks: MushafMarks;
  isStaff: boolean;
  onSync: (surahNumber: number, marks: MushafMarks) => void;
}

export default function InteractiveMushaf({
  surahNumber,
  marks,
  isStaff,
  onSync,
}: InteractiveMushafProps) {
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTool, setActiveTool] = useState<MushafMarkType | "erase">("jali");
  const [cache, setCache] = useState<Record<number, Ayah[]>>({});

  useEffect(() => {
    if (cache[surahNumber]) {
      setAyahs(cache[surahNumber]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`)
      .then((r) => r.json())
      .then((json: { data?: { ayahs?: Ayah[] } }) => {
        if (cancelled) return;
        const list = json?.data?.ayahs;
        if (Array.isArray(list) && list.length > 0) {
          setCache((prev) => ({ ...prev, [surahNumber]: list }));
          setAyahs(list);
        } else {
          setAyahs(FALLBACK_SURAHS[surahNumber] ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAyahs(FALLBACK_SURAHS[surahNumber] ?? []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [surahNumber, cache]);

  const surahMeta = QURAN_SURAHS.find((s) => s.number === surahNumber);
  const handleWordClick = (ayahNum: number, wordIdx: number) => {
    if (!isStaff) return;
    const key = `${ayahNum}:${wordIdx}`;
    const next: MushafMarks = { ...marks };
    if (activeTool === "erase" || next[key] === activeTool) {
      delete next[key];
    } else {
      next[key] = activeTool;
    }
    onSync(surahNumber, next);
  };

  const countBy = (type: MushafMarkType) =>
    Object.values(marks).filter((v) => v === type).length;

  return (
    <div className="h-full flex flex-col bg-[#0D2317] border border-[#C9A84C]/25 rounded-2xl overflow-hidden">
      {/* Toolbar */}
      <div className="shrink-0 px-3 sm:px-4 py-2 sm:py-3 bg-[#102A1B] border-b border-[#C9A84C]/20 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[#C9A84C] shrink-0" />
          <span className="hidden sm:inline text-xs font-bold text-[#F0E6D3]">المصحف التفاعلي</span>
          <select
            value={surahNumber}
            disabled={!isStaff}
            onChange={(e) => onSync(Number(e.target.value), {})}
            className="max-w-[200px] sm:max-w-none truncate bg-[#0B1F14] border border-[#C9A84C]/30 rounded-lg px-2.5 py-1.5 text-xs text-[#E2C06E] font-bold focus:outline-none disabled:opacity-75"
          >
            {QURAN_SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. سورة {s.name} ({s.ayahs} آية)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
          {isStaff ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTool("jali")}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                  activeTool === "jali"
                    ? "bg-red-500/30 border-red-400 text-red-100"
                    : "bg-[#0B1F14] border-red-500/25 text-red-300"
                }`}
              >
                خطأ جلي ({countBy("jali")})
              </button>
              <button
                type="button"
                onClick={() => setActiveTool("khafi")}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                  activeTool === "khafi"
                    ? "bg-amber-500/30 border-amber-400 text-amber-100"
                    : "bg-[#0B1F14] border-amber-500/25 text-amber-300"
                }`}
              >
                خطأ خفي ({countBy("khafi")})
              </button>
              <button
                type="button"
                onClick={() => setActiveTool("tajweed")}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                  activeTool === "tajweed"
                    ? "bg-sky-500/30 border-sky-400 text-sky-100"
                    : "bg-[#0B1F14] border-sky-500/25 text-sky-300"
                }`}
              >
                تجويد ({countBy("tajweed")})
              </button>
              <button
                type="button"
                onClick={() => setActiveTool("erase")}
                title="مسح علامة كلمة"
                className={`shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border transition ${
                  activeTool === "erase"
                    ? "bg-[#C9A84C]/30 border-[#C9A84C] text-[#E2C06E]"
                    : "bg-[#0B1F14] border-[#C9A84C]/20 text-[#C8B89A]"
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSync(surahNumber, {})}
                title="مسح جميع العلامات"
                className="shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-200">
                جلي: {countBy("jali")}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                خفي: {countBy("khafi")}
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200">
                تجويد: {countBy("tajweed")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Mushaf Body */}
      <div className="flex-1 overflow-y-auto p-2.5 sm:p-6 bg-[#0A1A11]">
        <div className="max-w-3xl mx-auto rounded-2xl sm:rounded-3xl bg-[#112A1C]/90 border-2 border-[#C9A84C]/30 p-4 sm:p-8 shadow-2xl">
          <div className="text-center pb-5 mb-6 border-b border-[#C9A84C]/20">
            <h3 className="text-xl sm:text-2xl font-bold text-[#E2C06E]">
              سورة {surahMeta?.name ?? surahNumber}
            </h3>
            {surahNumber !== 1 && surahNumber !== 9 && (
              <p className="text-lg text-[#F0E6D3]/90 mt-3 font-serif">
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </p>
            )}
          </div>

          {loading ? (
            <p className="text-center text-sm text-[#C8B89A]/70 py-12 animate-pulse">
              جارٍ تحميل آيات السورة...
            </p>
          ) : ayahs.length === 0 ? (
            <p className="text-center text-sm text-[#C8B89A]/70 py-12">
              تعذر جلب نص هذه السورة بدون إنترنت. جرّب الفاتحة أو الإخلاص أو الفلق أو الناس.
            </p>
          ) : (
            <div className="leading-[2.4] sm:leading-[2.8] text-right text-lg sm:text-2xl font-serif text-[#F5ECD9]" dir="rtl">
              {ayahs.map((ayah) => {
                const words = ayah.text.split(/\s+/).filter(Boolean);
                return (
                  <span key={ayah.numberInSurah} className="inline">
                    {words.map((word, idx) => {
                      const mark = marks[`${ayah.numberInSurah}:${idx}`];
                      return (
                        <button
                          key={`${ayah.numberInSurah}-${idx}`}
                          type="button"
                          onClick={() => handleWordClick(ayah.numberInSurah, idx)}
                          className={`inline-block mx-0.5 px-1 rounded-md border border-transparent transition ${
                            isStaff ? "hover:bg-[#C9A84C]/15 cursor-pointer" : "cursor-default"
                          } ${mark ? markClasses[mark] : ""}`}
                        >
                          {word}
                        </button>
                      );
                    })}
                    <span className="inline-flex items-center justify-center w-7 h-7 mx-1.5 text-xs font-sans font-bold text-[#E2C06E] rounded-full border border-[#C9A84C]/50 bg-[#0B1F14]">
                      {ayah.numberInSurah}
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          {isStaff && (
            <p className="text-center text-[11px] text-[#C8B89A]/55 mt-6">
              اضغط على أي كلمة لوضع علامة تظهر فوراً للطالب داخل القاعة المباشرة.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
