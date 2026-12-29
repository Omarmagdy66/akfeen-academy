import express, { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { db } from "@workspace/db";
import { aiRecitationLogsTable } from "@workspace/db/schema";
import { requireAuth } from "../middlewares/auth";
import { canAccessStudent, parsePositiveInt } from "../lib/helpers";
import { alignQuranWords } from "../lib/quranAlign";

const router = Router();

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_WORDS = 250;

const aiRecitationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AI_RATE_LIMIT_MAX ?? 30),
  keyGenerator: (req) => String(req.session?.userId ?? req.ip ?? "anon"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "تم تجاوز الحد المسموح لطلبات التسميع الذكي، يرجى المحاولة لاحقاً" },
});

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function hasValidAudioMagic(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // WAV: RIFF....WAVE
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WAVE") return true;
  // OGG: OggS
  if (buf.subarray(0, 4).toString("ascii") === "OggS") return true;
  // FLAC: fLaC
  if (buf.subarray(0, 4).toString("ascii") === "fLaC") return true;
  // WebM/Matroska EBML
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  // MP3: ID3 tag or MPEG frame sync
  if (buf.subarray(0, 3).toString("ascii") === "ID3") return true;
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  // MP4 / M4A: ....ftyp
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") return true;
  return false;
}

const checkSchema = z.object({
  expectedText: z.string().trim().min(1).max(5000),
  expectedImlaei: z.string().max(5000).optional(),
  spokenText: z.string().max(5000).optional(),
  audioBase64: z.string().max(15_000_000).optional(),
  mimeType: z.string().max(100).optional(),
  strictness: z.enum(["easy", "normal", "strict"]).default("normal"),
});

const createLogSchema = z.object({
  surahNumber: z.number().int().min(1).max(114),
  surahName: z.string().trim().min(1).max(100),
  fromAyah: z.number().int().min(1).max(286).default(1),
  toAyah: z.number().int().min(1).max(286).default(7),
  mode: z.enum(["hifz_reveal", "talqeen", "listen_repeat"]).default("hifz_reveal"),
  strictness: z.enum(["easy", "normal", "strict"]).default("normal"),
  accuracyPct: z.number().int().min(0).max(100),
  mistakesCount: z.number().int().min(0).max(500),
  mistakesJson: z.string().max(10000).optional(),
  engine: z.string().trim().min(1).max(60).default("browser_align"),
});

router.get("/ai/status", requireAuth, (_req, res) => {
  const pythonServiceConfigured = Boolean(process.env.AI_RECITATION_URL?.trim());
  const huggingFaceConfigured = Boolean(process.env.HF_API_TOKEN?.trim());

  const activeEngine = pythonServiceConfigured
    ? "python_local"
    : huggingFaceConfigured
      ? "huggingface_inference"
      : "browser_align";

  res.json({
    pythonServiceConfigured,
    huggingFaceConfigured,
    activeEngine,
    recommendedModels: [
      {
        id: "tarteel-ai/whisper-base-ar-quran",
        role: "asr_word_tracking",
        label: "Whisper Base Arabic Quran (Tarteel AI)",
      },
      {
        id: "obadx/muaalem-model-v3_2",
        role: "tajweed_phonemes",
        label: "Quran Muaalem v3.2 (Wav2Vec2-BERT)",
      },
    ],
  });
});

router.post(
  "/ai/recitation/check",
  requireAuth,
  aiRecitationLimiter,
  express.json({ limit: "15mb" }),
  async (req, res) => {
  const parsed = checkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات التسميع غير صالحة" });
    return;
  }

  const {
    expectedText,
    expectedImlaei,
    spokenText,
    audioBase64,
    mimeType,
    strictness,
  } = parsed.data;

  if (
    countWords(expectedText) > MAX_WORDS ||
    (expectedImlaei && countWords(expectedImlaei) > MAX_WORDS) ||
    (spokenText && countWords(spokenText) > MAX_WORDS)
  ) {
    res.status(400).json({ error: `الحد الأقصى للنص هو ${MAX_WORDS} كلمة في المرة الواحدة` });
    return;
  }

  const pythonUrl = process.env.AI_RECITATION_URL?.trim();
  const aiSecret = process.env.AI_SERVICE_SECRET?.trim();
  const hfToken = process.env.HF_API_TOKEN?.trim();

  if (audioBase64 && audioBase64.length > 0) {
    const cleanB64 = audioBase64.includes(",")
      ? audioBase64.split(",").pop() ?? ""
      : audioBase64;
    const audioBuf = Buffer.from(cleanB64, "base64");
    if (audioBuf.length > MAX_AUDIO_BYTES) {
      res.status(413).json({ error: "الحد الأقصى لحجم التسجيل 10 ميجابايت" });
      return;
    }
    if (!hasValidAudioMagic(audioBuf)) {
      res.status(400).json({ error: "صيغة الملف الصوتي غير مدعومة أو تالفة" });
      return;
    }

    // Priority 1: Local open-source Python microservice (Whisper + optional Muaalem)
    if (pythonUrl) {
      try {
        const form = new FormData();
        form.append(
          "audio",
          new Blob([audioBuf], { type: mimeType || "audio/webm" }),
          "recitation.webm",
        );
        form.append("expected_text", expectedText);
        form.append("strictness", strictness);

        const headers: Record<string, string> = {};
        if (aiSecret) {
          headers["X-AI-Service-Secret"] = aiSecret;
        }

        const aiRes = await fetch(`${pythonUrl.replace(/\/+$/, "")}/analyze`, {
          method: "POST",
          headers,
          body: form,
          signal: AbortSignal.timeout(20_000),
        });
        if (aiRes.ok) {
          const data = (await aiRes.json()) as Record<string, unknown>;
          res.json(data);
          return;
        }
      } catch {
        // Fall through cleanly to HF or browser text alignment
      }
    }

    // Priority 2: Hugging Face Inference API with tarteel-ai/whisper-base-ar-quran
    if (hfToken) {
      try {
        const hfRes = await fetch(
          "https://router.huggingface.co/hf-inference/models/tarteel-ai/whisper-base-ar-quran",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${hfToken}`,
              "Content-Type": mimeType || "audio/webm",
            },
            body: audioBuf,
            signal: AbortSignal.timeout(20_000),
          },
        );
        if (hfRes.ok) {
          const hfJson = (await hfRes.json()) as { text?: string };
          const transcript = typeof hfJson?.text === "string" ? hfJson.text : "";
          const result = alignQuranWords(
            expectedText,
            transcript,
            strictness,
            expectedImlaei,
          );
          res.json({
            transcript,
            ...result,
            engine: "tarteel-ai/whisper-base-ar-quran",
          });
          return;
        }
      } catch {
        // Fall through to browser text alignment or notice
      }
    }

    if (!spokenText) {
      res.json({
        transcript: "",
        words: [],
        accuracyPct: 0,
        mistakesCount: 0,
        tajweedNotes: [],
        engine: "unconfigured",
        notice:
          "يرجى استخدام التسميع المباشر عبر المتصفح أو تشغيل خدمة ai-service المحلية (whisper-base-ar-quran) أو ضبط HF_API_TOKEN.",
      });
      return;
    }
  }

  const transcript = (spokenText ?? "").trim();
  const result = alignQuranWords(
    expectedText,
    transcript,
    strictness,
    expectedImlaei,
  );
  res.json({
    transcript,
    ...result,
    engine: "browser_align",
  });
});

router.post("/ai/recitation/logs", requireAuth, async (req, res) => {
  const parsed = createLogSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات سجل التسميع غير صالحة" });
    return;
  }

  const [log] = await db
    .insert(aiRecitationLogsTable)
    .values({
      studentId: req.session.userId!,
      surahNumber: parsed.data.surahNumber,
      surahName: parsed.data.surahName,
      fromAyah: parsed.data.fromAyah,
      toAyah: parsed.data.toAyah,
      mode: parsed.data.mode,
      strictness: parsed.data.strictness,
      accuracyPct: parsed.data.accuracyPct,
      mistakesCount: parsed.data.mistakesCount,
      mistakesJson: parsed.data.mistakesJson ?? null,
      engine: parsed.data.engine,
    })
    .returning();

  res.status(201).json({ log });
});

router.get("/ai/recitation/logs", requireAuth, async (req, res) => {
  let targetStudentId = req.session.userId!;
  if (typeof req.query.studentId === "string") {
    const requested = parsePositiveInt(req.query.studentId);
    if (!requested) {
      res.status(400).json({ error: "معرف الطالب غير صالح" });
      return;
    }
    const allowed = await canAccessStudent(req, requested);
    if (!allowed) {
      res.status(403).json({ error: "غير مصرح بعرض سجل هذا الطالب" });
      return;
    }
    targetStudentId = requested;
  }

  const logs = await db
    .select()
    .from(aiRecitationLogsTable)
    .where(eq(aiRecitationLogsTable.studentId, targetStudentId))
    .orderBy(desc(aiRecitationLogsTable.createdAt))
    .limit(30);

  res.json({ logs });
});

export default router;
