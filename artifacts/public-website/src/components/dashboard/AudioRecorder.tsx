import { useEffect, useRef, useState } from "react";
import { Mic, Square, Upload, Trash2, Loader2 } from "lucide-react";
import {
  uploadAudioRecording,
  MAX_AUDIO_SIZE_BYTES,
} from "@/lib/audioUpload";

interface AudioRecorderProps {
  value: string;
  onChange: (url: string) => void;
  required?: boolean;
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function AudioRecorder({
  value,
  onChange,
  required,
}: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startRecording = async () => {
    setError("");
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "متصفحك لا يدعم تسجيل الصوت المباشر. يمكنك رفع ملف صوتي جاهز أو لصق رابط.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const selectedType = preferredTypes.find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      const recorder = selectedType
        ? new MediaRecorder(stream, { mimeType: selectedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopTimer();
        stopStream();
        setRecording(false);
        const mimeType = recorder.mimeType || selectedType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (blob.size === 0) {
          setError("لم يتم التقاط صوت، حاول التسجيل مرة أخرى.");
          return;
        }

        setUploading(true);
        try {
          const uploaded = await uploadAudioRecording(blob, mimeType);
          onChange(uploaded.audioUrl);
        } catch (err: unknown) {
          setError(
            err instanceof Error
              ? err.message
              : "تعذر رفع التسجيل الصوتي، حاول مجدداً.",
          );
        } finally {
          setUploading(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setElapsed(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } catch (err: unknown) {
      stopStream();
      const name = (err as { name?: string })?.name;
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError(
          "تم رفض إذن الميكروفون. يرجى السماح للمتصفح بالوصول إلى الميكروفون أو رفع ملف صوتي.",
        );
      } else {
        setError("تعذر الوصول إلى الميكروفون. تأكد من توصيل جهاز الصوت.");
      }
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setError("حجم الملف الصوتي يتجاوز الحد الأقصى المسموح (15 ميجابايت).");
      return;
    }

    let fallbackMime = file.type;
    if (!fallbackMime) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".mp3")) fallbackMime = "audio/mpeg";
      else if (lower.endsWith(".wav")) fallbackMime = "audio/wav";
      else if (lower.endsWith(".m4a")) fallbackMime = "audio/mp4";
      else if (lower.endsWith(".ogg")) fallbackMime = "audio/ogg";
      else if (lower.endsWith(".aac")) fallbackMime = "audio/aac";
      else fallbackMime = "audio/webm";
    }

    setUploading(true);
    try {
      const uploaded = await uploadAudioRecording(file, fallbackMime);
      onChange(uploaded.audioUrl);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "تعذر رفع الملف الصوتي، تأكد من الصيغة والحجم.",
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3 bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[#C8B89A] text-xs font-medium">
          التسجيل الصوتي للتلاوة{" "}
          {required ? (
            <span className="text-[#C9A84C]">(مطلوب)</span>
          ) : (
            <span className="text-[#C8B89A]/50">(اختياري)</span>
          )}
        </span>
        {recording && (
          <span className="inline-flex items-center gap-1.5 text-red-400 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            {formatTimer(elapsed)}
          </span>
        )}
      </div>

      {value ? (
        <div className="space-y-2.5">
          <audio controls src={value} className="w-full h-10" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-emerald-400 text-[11px] font-bold">
              تم إرفاق التسجيل بنجاح
            </span>
            <button
              type="button"
              onClick={() => onChange("")}
              className="inline-flex items-center gap-1 text-red-400 text-xs font-bold hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" /> حذف التسجيل
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              disabled={uploading}
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              <Mic className="w-3.5 h-3.5" /> تسجيل مباشر
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-400"
            >
              <Square className="w-3.5 h-3.5 fill-current" /> إيقاف ورفع (
              {formatTimer(elapsed)})
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={recording || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#F0E6D3] text-xs font-bold hover:border-[#C9A84C]/50 disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> جارٍ الرفع...
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" /> رفع ملف صوتي
              </>
            )}
          </button>

        </div>
      )}

      {error && (
        <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}
