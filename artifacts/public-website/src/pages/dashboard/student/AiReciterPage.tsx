import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Volume2,
  Eye,
  EyeOff,
  Sparkles,
  RotateCcw,
  Save,
  AlertCircle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Cpu,
  History,
} from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { QURAN_SURAHS } from "@/lib/quranSurahs";
import { useToast } from "@/hooks/use-toast";
import { studentNavItems } from "./shared";

type PracticeMode = "hifz_reveal" | "talqeen" | "listen_repeat";
type Strictness = "easy" | "normal" | "strict";

interface AyahItem {
  number: number; // global ayah number for audio
  numberInSurah: number;
  text: string;
  imlaei?: string;
}

interface AlignedWord {
  index: number;
  expected: string;
  spoken: string | null;
  status: "correct" | "wrong" | "missing";
  hint?: string;
}

interface RecitationLog {
  id: number;
  surahNumber: number;
  surahName: string;
  fromAyah: number;
  toAyah: number;
  mode: string;
  strictness: string;
  accuracyPct: number;
  mistakesCount: number;
  engine: string;
  createdAt: string;
}

interface AiStatus {
  pythonServiceConfigured: boolean;
  huggingFaceConfigured: boolean;
  activeEngine: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

const RECITERS = [
  { id: "ar.husary", label: "الشيخ محمود خليل الحصري (معلم)" },
  { id: "ar.minshawi", label: "الشيخ محمد صديق المنشاوي" },
  { id: "ar.alafasy", label: "الشيخ مشاري راشد العفاسي" },
];

const FALLBACK_SURAHS: Record<number, AyahItem[]> = {
  1: [
    { number: 1, numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", imlaei: "بسم الله الرحمن الرحيم" },
    { number: 2, numberInSurah: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", imlaei: "الحمد لله رب العالمين" },
    { number: 3, numberInSurah: 3, text: "الرَّحْمَٰنِ الرَّحِيمِ", imlaei: "الرحمن الرحيم" },
    { number: 4, numberInSurah: 4, text: "مَالِكِ يَوْمِ الدِّينِ", imlaei: "مالك يوم الدين" },
    { number: 5, numberInSurah: 5, text: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", imlaei: "إياك نعبد وإياك نستعين" },
    { number: 6, numberInSurah: 6, text: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ", imlaei: "اهدنا الصراط المستقيم" },
    { number: 7, numberInSurah: 7, text: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ", imlaei: "صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين" },
  ],
  112: [
    { number: 6222, numberInSurah: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ", imlaei: "قل هو الله أحد" },
    { number: 6223, numberInSurah: 2, text: "اللَّهُ الصَّمَدُ", imlaei: "الله الصمد" },
    { number: 6224, numberInSurah: 3, text: "لَمْ يَلِدْ وَلَمْ يُولَدْ", imlaei: "لم يلد ولم يولد" },
    { number: 6225, numberInSurah: 4, text: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ", imlaei: "ولم يكن له كفوا أحد" },
  ],
};

function normSimple(w: string, strictness: Strictness, expandDaggerAlef = false): string {
  let out = w
    .replace(/[\u06D6-\u06ED\u0640\u06DF-\u06E8]/g, "")
    .replace(/[^\u0621-\u065F\u0670-\u0671]/g, "");
  out = expandDaggerAlef ? out.replace(/\u0670/g, "ا") : out.replace(/\u0670/g, "");
  if (strictness === "easy" || strictness === "normal") {
    out = out
      .replace(/[\u064B-\u065F]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي");
    if (strictness === "easy") {
      out = out.replace(/ؤ/g, "و").replace(/ئ/g, "ي");
    }
  } else {
    out = out.replace(/ٱ/g, "ا");
  }
  return out;
}

function editDist(a: string, b: string): number {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function matchWordPair(
  expUthmani: string,
  expImlaei: string | undefined,
  spokenRaw: string,
  strictness: Strictness,
): boolean {
  const s = normSimple(spokenRaw, strictness, true);
  if (!s) return false;
  const cands = [
    normSimple(expUthmani, strictness, false),
    normSimple(expUthmani, strictness, true),
  ];
  if (expImlaei) {
    cands.push(normSimple(expImlaei, strictness, false));
  }
  if (cands.includes(s)) return true;
  if (strictness !== "strict") {
    for (const c of cands) {
      if (c.length >= 4 && Math.abs(c.length - s.length) <= 1 && editDist(c, s) <= 1) {
        return true;
      }
    }
  }
  return false;
}

export default function AiReciterPage() {
  const { toast } = useToast();

  const [surahNumber, setSurahNumber] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(7);
  const [mode, setMode] = useState<PracticeMode>("hifz_reveal");
  const [strictness, setStrictness] = useState<Strictness>("normal");
  const [reciter, setReciter] = useState(RECITERS[0].id);

  const [ayahs, setAyahs] = useState<AyahItem[]>(FALLBACK_SURAHS[1]);
  const [loadingSurah, setLoadingSurah] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [manualText, setManualText] = useState("");
  const [hintCount, setHintCount] = useState(0);
  const [peekAll, setPeekAll] = useState(false);

  const [resultWords, setResultWords] = useState<AlignedWord[] | null>(null);
  const [accuracyPct, setAccuracyPct] = useState<number | null>(null);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [tajweedNotes, setTajweedNotes] = useState<string[]>([]);
  const [engineUsed, setEngineUsed] = useState("browser_align");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [logs, setLogs] = useState<RecitationLog[]>([]);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const accumulatedTranscriptRef = useRef("");
  const transcriptRef = useRef("");
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    transcriptRef.current = manualText || transcript;
  }, [manualText, transcript]);

  const surahMeta = QURAN_SURAHS.find((s) => s.number === surahNumber);

  const fetchStatusAndLogs = useCallback(async () => {
    try {
      const [sRes, lRes] = await Promise.all([
        fetch("/api/ai/status", { credentials: "include" }),
        fetch("/api/ai/recitation/logs", { credentials: "include" }),
      ]);
      if (sRes.ok) {
        setAiStatus((await sRes.json()) as AiStatus);
      }
      if (lRes.ok) {
        const d = (await lRes.json()) as { logs: RecitationLog[] };
        setLogs(d.logs ?? []);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void fetchStatusAndLogs();
  }, [fetchStatusAndLogs]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSurah(true);
    fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,quran-simple-clean`,
    )
      .then((r) => r.json())
      .then((j: { data?: Array<{ ayahs?: AyahItem[] }> }) => {
        if (cancelled) return;
        const uthmani = j?.data?.[0]?.ayahs;
        const simple = j?.data?.[1]?.ayahs;
        if (Array.isArray(uthmani) && uthmani.length > 0) {
          const merged = uthmani.map((a, idx) => ({
            ...a,
            imlaei: simple?.[idx]?.text,
          }));
          setAyahs(merged);
          setFromAyah(1);
          setToAyah(Math.min(merged.length, 7));
        } else {
          const fb = FALLBACK_SURAHS[surahNumber] ?? [];
          setAyahs(fb);
          setFromAyah(1);
          setToAyah(Math.max(1, fb.length));
        }
      })
      .catch(() => {
        if (!cancelled) {
          const fb = FALLBACK_SURAHS[surahNumber] ?? [];
          setAyahs(fb);
          setFromAyah(1);
          setToAyah(Math.max(1, fb.length));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSurah(false);
      });

    return () => {
      cancelled = true;
    };
  }, [surahNumber]);

  const activeAyahs = useMemo(
    () =>
      ayahs.filter((a) => a.numberInSurah >= fromAyah && a.numberInSurah <= toAyah),
    [ayahs, fromAyah, toAyah],
  );

  const expectedWords = useMemo(
    () =>
      activeAyahs.flatMap((a) => {
        const uWords = a.text.split(/\s+/).filter(Boolean);
        const iWords = (a.imlaei ?? "").split(/\s+/).filter(Boolean);
        return uWords.map((word, idx) => ({
          word,
          imlaei: iWords.length === uWords.length ? iWords[idx] : undefined,
          ayah: a.numberInSurah,
          globalAyah: a.number,
        }));
      }),
    [activeAyahs],
  );

  const expectedText = useMemo(
    () => expectedWords.map((w) => w.word).join(" "),
    [expectedWords],
  );

  const expectedImlaei = useMemo(() => {
    const allHave = expectedWords.every((w) => Boolean(w.imlaei));
    return allHave ? expectedWords.map((w) => w.imlaei).join(" ") : undefined;
  }, [expectedWords]);

  // Live sequential matching for instant word-by-word reveal (Uthmani + Imlaei)
  const liveMatchCount = useMemo(() => {
    const spk = (manualText || transcript)
      .split(/\s+/)
      .filter(Boolean);
    let idx = 0;
    for (const s of spk) {
      if (idx >= expectedWords.length) break;
      const cur = expectedWords[idx];
      if (matchWordPair(cur.word, cur.imlaei, s, strictness)) {
        idx++;
      } else if (
        idx + 1 < expectedWords.length &&
        matchWordPair(
          expectedWords[idx + 1].word,
          expectedWords[idx + 1].imlaei,
          s,
          strictness,
        )
      ) {
        idx += 2;
      }
    }
    return Math.max(idx, hintCount);
  }, [transcript, manualText, expectedWords, strictness, hintCount]);

  const playAyahAudio = useCallback(
    (globalAyahNumber: number, onEnded?: () => void) => {
      if (!audioPlayerRef.current) {
        audioPlayerRef.current = new Audio();
      }
      const audio = audioPlayerRef.current;
      audio.pause();
      audio.src = `https://cdn.islamic.network/quran/audio/128/${reciter}/${globalAyahNumber}.mp3`;
      audio.onended = () => {
        onEnded?.();
      };
      void audio.play().catch(() => {
        toast({
          variant: "destructive",
          title: "تعذر تشغيل صوت القارئ — تحقق من اتصال الإنترنت",
        });
      });
    },
    [reciter, toast],
  );

  const runServerCheck = useCallback(
    async (opts: { spokenText?: string; audioBase64?: string; mimeType?: string }) => {
      if (!expectedText) return;
      setChecking(true);
      try {
        const res = await fetch("/api/ai/recitation/check", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedText,
            expectedImlaei,
            spokenText: opts.spokenText,
            audioBase64: opts.audioBase64,
            mimeType: opts.mimeType,
            strictness,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          transcript?: string;
          words?: AlignedWord[];
          accuracyPct?: number;
          mistakesCount?: number;
          tajweedNotes?: string[];
          engine?: string;
          notice?: string;
        };
        if (!res.ok) {
          toast({
            variant: "destructive",
            title: data.error ?? "تعذر فحص التلاوة الآن",
          });
          return;
        }
        if (data.notice) {
          toast({ title: data.notice });
        }
        if (typeof data.transcript === "string" && data.transcript) {
          setTranscript(data.transcript);
        }
        setResultWords(data.words ?? []);
        setAccuracyPct(data.accuracyPct ?? 0);
        setMistakesCount(data.mistakesCount ?? 0);
        setTajweedNotes(data.tajweedNotes ?? []);
        setEngineUsed(data.engine ?? "browser_align");

        // In Talqeen mode, if there is a mistake, automatically play the first wrong word's Ayah
        if (mode === "talqeen" && (data.mistakesCount ?? 0) > 0 && data.words) {
          const firstBad = data.words.find((w) => w.status !== "correct");
          if (firstBad && expectedWords[firstBad.index]) {
            playAyahAudio(expectedWords[firstBad.index].globalAyah);
          }
        }
      } catch {
        toast({ variant: "destructive", title: "تعذر فحص التلاوة الآن" });
      } finally {
        setChecking(false);
      }
    },
    [expectedText, expectedImlaei, strictness, mode, expectedWords, playAyahAudio, toast],
  );

  const stopListening = useCallback(
    (autoGrade = false) => {
      shouldListenRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
      recRef.current = null;
      setIsListening(false);
      if (autoGrade && transcriptRef.current.trim()) {
        void runServerCheck({ spokenText: transcriptRef.current.trim() });
      }
    },
    [runServerCheck],
  );

  const startListening = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      toast({
        variant: "destructive",
        title:
          "المتصفح الحالي لا يدعم التعرّف المباشر على الصوت — استخدم Google Chrome أو زر «تسجيل للفحص بـ AI» أو الإدخال اليدوي.",
      });
      return;
    }

    try {
      shouldListenRef.current = true;
      accumulatedTranscriptRef.current = transcriptRef.current.trim();
      const rec = new Ctor();
      rec.lang = "ar-SA";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let sessionText = "";
        for (let i = 0; i < ev.results.length; i++) {
          sessionText += `${ev.results[i][0]?.transcript ?? ""} `;
        }
        const combined = `${accumulatedTranscriptRef.current} ${sessionText}`.replace(/\s+/g, " ").trim();
        setTranscript(combined);
        setManualText("");
      };
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          shouldListenRef.current = false;
          setIsListening(false);
          toast({
            variant: "destructive",
            title: "تم رفض إذن الميكروفون من المتصفح.",
          });
        }
      };
      rec.onend = () => {
        if (shouldListenRef.current) {
          accumulatedTranscriptRef.current = transcriptRef.current.trim();
          try {
            rec.start();
            return;
          } catch {
            /* fall through */
          }
        }
        setIsListening(false);
      };
      recRef.current = rec;
      rec.start();
      setIsListening(true);
      setResultWords(null);
    } catch {
      shouldListenRef.current = false;
      toast({ variant: "destructive", title: "تعذر تشغيل الميكروفون" });
    }
  }, [toast]);

  const toggleAiClipRecord = async () => {
    if (isRecordingClip) {
      shouldListenRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
      recRef.current = null;
      setIsListening(false);
      mediaRecRef.current?.stop();
      setIsRecordingClip(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      // Run SpeechRecognition alongside MediaRecorder as an instant transcript fallback
      if (!aiStatus?.pythonServiceConfigured && !aiStatus?.huggingFaceConfigured) {
        startListening();
      }
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const b64 = String(reader.result ?? "");
          void runServerCheck({
            audioBase64: b64,
            mimeType: blob.type || "audio/webm",
            spokenText: transcriptRef.current.trim() || undefined,
          });
        };
        reader.readAsDataURL(blob);
      };
      mediaRecRef.current = mr;
      mr.start();
      setIsRecordingClip(true);
    } catch {
      toast({ variant: "destructive", title: "لم يتم منح إذن الميكروفون" });
    }
  };

  const handleReset = () => {
    stopListening(false);
    accumulatedTranscriptRef.current = "";
    audioPlayerRef.current?.pause();
    setTranscript("");
    setManualText("");
    setHintCount(0);
    setResultWords(null);
    setAccuracyPct(null);
    setMistakesCount(0);
    setTajweedNotes([]);
  };

  const handleSaveLog = async () => {
    if (accuracyPct === null || !surahMeta) return;
    setSaving(true);
    try {
      const res = await fetch("/api/ai/recitation/logs", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          surahNumber,
          surahName: surahMeta.name,
          fromAyah,
          toAyah,
          mode,
          strictness,
          accuracyPct,
          mistakesCount,
          mistakesJson: JSON.stringify(
            (resultWords ?? []).filter((w) => w.status !== "correct").slice(0, 30),
          ),
          engine: engineUsed,
        }),
      });
      if (!res.ok) throw new Error("تعذر الحفظ");
      toast({ title: "تم حفظ نتيجة التسميع في سجلك" });
      await fetchStatusAndLogs();
    } catch {
      toast({ variant: "destructive", title: "تعذر حفظ نتيجة التسميع" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      navItems={studentNavItems}
      pageTitle="المسمّع الذكي والتلقين"
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#F0E6D3] flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-[#C9A84C]" />
              المسمّع الذكي والتلقين القرآني
            </h1>
            <p className="text-xs sm:text-sm text-[#C8B89A]/75 mt-1">
              مراجعة تفاعلية بأسلوب ترتيل وتطبيق الكتاب: إخفاء الآيات، كشف الكلمات بالصوت، وتلقين فوري عند الخطأ.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[11px] text-[#E2C06E] font-bold shrink-0">
            <Cpu className="w-4 h-4" />
            {aiStatus?.pythonServiceConfigured
              ? "متصل بـ Open-Source Whisper / Muaalem"
              : aiStatus?.huggingFaceConfigured
                ? "متصل بـ Hugging Face (Tarteel Whisper)"
                : "وضع المتصفح الفوري (جاهز لربط Whisper محلياً)"}
          </div>
        </div>

        {/* Settings Bar */}
        <div className="bg-[#162F20] border border-[#C9A84C]/20 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] text-[#C8B89A]/75 mb-1">السورة</label>
            <select
              value={surahNumber}
              onChange={(e) => {
                handleReset();
                setSurahNumber(Number(e.target.value));
              }}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
            >
              {QURAN_SURAHS.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-[11px] text-[#C8B89A]/75 mb-1">من آية</label>
              <input
                type="number"
                min={1}
                max={ayahs.length || 7}
                value={fromAyah}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(ayahs.length || 7, Number(e.target.value) || 1));
                  setFromAyah(v);
                  if (v > toAyah) setToAyah(v);
                }}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-2.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
            <div className="flex-1">
              <label className="block text-[11px] text-[#C8B89A]/75 mb-1">إلى آية</label>
              <input
                type="number"
                min={fromAyah}
                max={ayahs.length || 7}
                value={toAyah}
                onChange={(e) => {
                  const v = Math.max(fromAyah, Math.min(ayahs.length || 7, Number(e.target.value) || fromAyah));
                  setToAyah(v);
                }}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-2.5 py-2 text-xs text-[#F0E6D3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#C8B89A]/75 mb-1">وضع التدريب</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as PracticeMode)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
            >
              <option value="hifz_reveal">إخفاء الآيات وكشف الكلمات</option>
              <option value="talqeen">المعلم القرآني (تلقين عند الخطأ)</option>
              <option value="listen_repeat">الحفظ بالسماع والترديد</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[#C8B89A]/75 mb-1">مستوى الصرامة</label>
            <select
              value={strictness}
              onChange={(e) => setStrictness(e.target.value as Strictness)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
            >
              <option value="easy">سهل (مطابقة الكلمة فقط)</option>
              <option value="normal">عادي (الحروف والشدة)</option>
              <option value="strict">صارم (التشكيل والمدود)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[#C8B89A]/75 mb-1">صوت القارئ للتلقين</label>
            <select
              value={reciter}
              onChange={(e) => setReciter(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Mushaf Stage */}
        <div className="bg-[#0D2317] border-2 border-[#C9A84C]/25 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#C9A84C]/15">
            <h2 className="text-lg font-bold text-[#E2C06E]">
              سورة {surahMeta?.name} (الآيات {fromAyah} – {toAyah})
            </h2>
            <div className="flex items-center gap-2">
              {mode === "hifz_reveal" && (
                <button
                  type="button"
                  onClick={() => setPeekAll((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-xs text-[#C8B89A]"
                >
                  {peekAll ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {peekAll ? "إخفاء" : "كشف مؤقت"}
                </button>
              )}
              {activeAyahs[0] && (
                <button
                  type="button"
                  onClick={() =>
                    playAyahAudio(activeAyahs[0].number, () => {
                      if (mode === "listen_repeat" && !isListening) {
                        startListening();
                      }
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-xs text-[#E2C06E] font-bold"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {mode === "listen_repeat" ? "استمع ثم ردّد" : "سماع القارئ"}
                </button>
              )}
            </div>
          </div>

          {loadingSurah ? (
            <p className="text-center text-sm text-[#C8B89A]/70 py-10 animate-pulse">
              جارٍ تحميل الآيات...
            </p>
          ) : (
            <div className="text-2xl sm:text-3xl font-serif leading-[2.8] text-right text-[#F5ECD9]" dir="rtl">
              {expectedWords.map((item, idx) => {
                const resW = resultWords?.[idx];
                const isRevealed =
                  mode !== "hifz_reveal" || peekAll || Boolean(resW) || idx < liveMatchCount;
                const isCurrent = !resW && idx === liveMatchCount;

                let cls = "bg-[#162F20]/40 text-[#F5ECD9]";
                if (resW?.status === "correct") {
                  cls = "bg-emerald-500/25 border-emerald-400/50 text-emerald-100";
                } else if (resW?.status === "wrong" || resW?.status === "missing") {
                  cls = "bg-red-500/25 border-red-400/50 text-red-100 underline decoration-red-400";
                } else if (!isRevealed) {
                  cls = "bg-[#162F20] text-transparent blur-[6px] select-none";
                } else if (idx < liveMatchCount) {
                  cls = "bg-emerald-500/20 border-emerald-400/40 text-emerald-100";
                } else if (isCurrent && mode === "hifz_reveal") {
                  cls = "bg-[#C9A84C]/20 border-[#C9A84C] text-transparent blur-[4px] select-none";
                }

                return (
                  <span
                    key={idx}
                    onClick={() => playAyahAudio(item.globalAyah)}
                    title={
                      resW?.status === "wrong"
                        ? `نُطقت: ${resW.spoken ?? "—"} (اضغط لسماع النطق الصحيح)`
                        : "اضغط لسماع الآية"
                    }
                    className={`inline-block mx-1 my-0.5 px-2 py-0.5 rounded-lg border border-transparent cursor-pointer transition ${cls}`}
                  >
                    {item.word}
                  </span>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-4 border-t border-[#C9A84C]/15">
            <button
              type="button"
              onClick={isListening ? () => stopListening(true) : startListening}
              className={`inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold shadow-lg transition ${
                isListening
                  ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                  : "btn-gold"
              }`}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              {isListening ? "إيقاف التسميع" : "ابدأ التسميع المباشر"}
            </button>

            <button
              type="button"
              onClick={() => void toggleAiClipRecord()}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold border transition ${
                isRecordingClip
                  ? "bg-red-500/25 border-red-400 text-red-200 animate-pulse"
                  : "bg-[#162F20] border-[#C9A84C]/30 text-[#E2C06E] hover:border-[#C9A84C]"
              }`}
            >
              <Cpu className="w-4 h-4" />
              {isRecordingClip ? "إنهاء وتحليل بـ AI" : "تسجيل للفحص بـ AI"}
            </button>

            <button
              type="button"
              onClick={() => {
                setHintCount((c) => Math.min(expectedWords.length, Math.max(c, liveMatchCount) + 1));
                const next = expectedWords[Math.min(expectedWords.length - 1, liveMatchCount)];
                if (next) playAyahAudio(next.globalAyah);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[#162F20] border border-[#C9A84C]/25 text-xs font-bold text-[#C8B89A] hover:text-[#E2C06E]"
            >
              <HelpCircle className="w-4 h-4" /> همس / تلميح كلمة
            </button>

            <button
              type="button"
              disabled={checking || !(transcript.trim() || manualText.trim())}
              onClick={() => void runServerCheck({ spokenText: (manualText || transcript).trim() })}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-2xl bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-40"
            >
              <CheckCircle2 className="w-4 h-4" />
              {checking ? "جارٍ التقييم..." : "تصحيح وتقييم الآن"}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="p-3 rounded-2xl bg-[#162F20] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C]"
              title="إعادة التمرين"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Captured / Editable Transcript */}
          <div className="space-y-2">
            <label className="block text-[11px] text-[#C8B89A]/70">
              النص المُلتقط من الميكروفون (أو اكتب التلاوة لاختبار التصحيح):
            </label>
            <textarea
              rows={2}
              value={manualText || transcript}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="سيظهر كلامك هنا تلقائياً عند التحدث بالميكروفون..."
              className="w-full bg-[#070F0A] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50 resize-none"
            />
          </div>

          {/* Results Summary */}
          {accuracyPct !== null && (
            <div className="bg-[#162F20] border border-[#C9A84C]/30 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-5">
                <div className="text-center">
                  <p className="text-2xl font-bold text-[#E2C06E]">{accuracyPct}%</p>
                  <p className="text-[11px] text-[#C8B89A]/70">دقة التلاوة</p>
                </div>
                <div className="h-10 w-px bg-[#C9A84C]/20" />
                <div className="text-center">
                  <p className="text-2xl font-bold text-red-300 flex items-center gap-1 justify-center">
                    {mistakesCount > 0 ? <XCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5 text-emerald-300" />}
                    {mistakesCount}
                  </p>
                  <p className="text-[11px] text-[#C8B89A]/70">أخطاء / نواقص</p>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveLog()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-gold text-xs font-bold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving ? "جارٍ الحفظ..." : "حفظ النتيجة في سجلي"}
              </button>
            </div>
          )}

          {tajweedNotes.length > 0 && (
            <div className="bg-sky-500/10 border border-sky-500/30 rounded-2xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-sky-200">تنبيهات تجويدية للكلمات:</p>
              <ul className="list-disc list-inside text-xs text-sky-100/90 space-y-1">
                {tajweedNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-start gap-2 text-[11px] text-[#C8B89A]/60 bg-[#070F0A]/60 rounded-xl px-4 py-2.5 border border-[#C9A84C]/10">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#C9A84C]/70 mt-0.5" />
            <span>
              تنبيه: التصحيح الآلي بالذكاء الاصطناعي أداة مساعدة للمراجعة اليومية ولا يُغني عن التلقي والمشافهة مع معلم قرآن مجاز (متوافق مع متطلبات رخصة Quran Muaalem).
            </span>
          </div>
        </div>

        {/* Recent Practice Logs */}
        <div className="bg-[#162F20] border border-[#C9A84C]/20 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#F0E6D3] flex items-center gap-2">
            <History className="w-4 h-4 text-[#C9A84C]" />
            سجل جلسات التسميع الذكي الأخيرة
          </h3>
          {logs.length === 0 ? (
            <p className="text-xs text-[#C8B89A]/60 py-4 text-center">
              لم تسجل أي جلسة تسميع بعد. ابدأ أول تمرين الآن!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-xs text-right">
                <thead className="text-[#C8B89A]/70 border-b border-[#C9A84C]/15">
                  <tr>
                    <th className="py-2 px-3">السورة</th>
                    <th className="py-2 px-3">الآيات</th>
                    <th className="py-2 px-3">الصرامة</th>
                    <th className="py-2 px-3">الدقة</th>
                    <th className="py-2 px-3">الأخطاء</th>
                    <th className="py-2 px-3">المحرك</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className="border-b border-[#C9A84C]/10 text-[#F0E6D3]">
                      <td className="py-2.5 px-3 font-bold">{l.surahName}</td>
                      <td className="py-2.5 px-3">
                        {l.fromAyah} – {l.toAyah}
                      </td>
                      <td className="py-2.5 px-3">
                        {l.strictness === "easy" ? "سهل" : l.strictness === "strict" ? "صارم" : "عادي"}
                      </td>
                      <td className="py-2.5 px-3 text-emerald-300 font-bold">
                        {l.accuracyPct}%
                      </td>
                      <td className="py-2.5 px-3 text-red-300">{l.mistakesCount}</td>
                      <td className="py-2.5 px-3 text-[#C8B89A]/70">{l.engine}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
