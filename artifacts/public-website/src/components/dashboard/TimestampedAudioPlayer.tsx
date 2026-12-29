import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Trash2, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AudioMarker {
  id: number;
  submissionId: number;
  authorId: number;
  authorName: string | null;
  timestampSeconds: number;
  category: "tajweed" | "hifz" | "pronunciation" | "praise";
  comment: string;
  createdAt: string;
}

const catMeta: Record<
  AudioMarker["category"],
  { label: string; cls: string }
> = {
  tajweed: { label: "تجويد", cls: "bg-sky-500/20 border-sky-400/35 text-sky-200" },
  hifz: { label: "حفظ", cls: "bg-red-500/20 border-red-400/35 text-red-200" },
  pronunciation: {
    label: "نطق",
    cls: "bg-amber-500/20 border-amber-400/35 text-amber-200",
  },
  praise: {
    label: "إشادة",
    cls: "bg-emerald-500/20 border-emerald-400/35 text-emerald-200",
  },
};

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function TimestampedAudioPlayer({
  submissionId,
  audioUrl,
  canAdd = false,
}: {
  submissionId: number;
  audioUrl: string;
  canAdd?: boolean;
}) {
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [markers, setMarkers] = useState<AudioMarker[]>([]);
  const [comment, setComment] = useState("");
  const [category, setCategory] = useState<AudioMarker["category"]>("tajweed");
  const [saving, setSaving] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);

  const fetchMarkers = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/homework/submissions/${submissionId}/markers`,
        { credentials: "include" },
      );
      if (!res.ok) return;
      const d = (await res.json()) as { markers?: AudioMarker[] };
      setMarkers(d.markers ?? []);
    } catch {
      /* ignore */
    }
  }, [submissionId]);

  useEffect(() => {
    void fetchMarkers();
  }, [fetchMarkers]);

  const seekTo = (seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = seconds;
    void el.play().catch(() => undefined);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = comment.trim();
    if (!text) return;
    const currentSec = Math.floor(audioRef.current?.currentTime ?? 0);
    setSaving(true);
    try {
      const res = await fetch(
        `/api/homework/submissions/${submissionId}/markers`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timestampSeconds: currentSec,
            category,
            comment: text,
          }),
        },
      );
      if (!res.ok) throw new Error("تعذر حفظ الملاحظة");
      setComment("");
      toast({ title: `تمت إضافة ملاحظة عند الثانية ${fmtTime(currentSec)}` });
      await fetchMarkers();
    } catch {
      toast({ variant: "destructive", title: "تعذر إضافة الملاحظة الزمنية" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (markerId: number) => {
    try {
      const res = await fetch(
        `/api/homework/submissions/markers/${markerId}`,
        { method: "DELETE", credentials: "include" },
      );
      if (res.ok) {
        setMarkers((prev) => prev.filter((m) => m.id !== markerId));
      }
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="space-y-2.5 pt-1">
      <audio
        ref={audioRef}
        controls
        src={audioUrl}
        onTimeUpdate={(e) => setCurrentSec(Math.floor(e.currentTarget.currentTime))}
        className="w-full h-10"
      />

      {markers.length > 0 && (
        <div className="space-y-1.5">
          {markers.map((m) => {
            const meta = catMeta[m.category] ?? catMeta.tajweed;
            return (
              <div
                key={m.id}
                className="flex items-start justify-between gap-2 bg-[#162F20] border border-[#C9A84C]/15 rounded-lg px-2.5 py-2 text-xs"
              >
                <div className="flex flex-wrap sm:flex-nowrap items-start gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => seekTo(m.timestampSeconds)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#C9A84C]/20 text-[#E2C06E] font-bold shrink-0 hover:bg-[#C9A84C]/35"
                    dir="ltr"
                  >
                    <Clock className="w-3 h-3" /> {fmtTime(m.timestampSeconds)}
                  </button>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                  <span className="text-[#F0E6D3] break-words leading-relaxed w-full sm:w-auto sm:flex-1">
                    {m.comment}
                  </span>
                </div>
                {canAdd && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(m.id)}
                    aria-label="حذف"
                    className="p-1 text-red-300/75 hover:text-red-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canAdd && (
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2 pt-1">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as AudioMarker["category"])}
            className="bg-[#162F20] border border-[#C9A84C]/25 rounded-lg px-2 py-2 text-xs text-[#E2C06E]"
          >
            <option value="tajweed">تجويد</option>
            <option value="hifz">حفظ</option>
            <option value="pronunciation">نطق</option>
            <option value="praise">إشادة</option>
          </select>
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="أضف تعليقاً مرتبطاً بلحظة التشغيل الحالية..."
            className="flex-1 min-w-[160px] bg-[#162F20] border border-[#C9A84C]/25 rounded-lg px-2.5 py-2 text-xs text-[#F0E6D3]"
          />
          <button
            type="submit"
            disabled={saving || !comment.trim()}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg btn-gold text-xs font-bold disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> تعليق ({fmtTime(currentSec)})
          </button>
        </form>
      )}
    </div>
  );
}
