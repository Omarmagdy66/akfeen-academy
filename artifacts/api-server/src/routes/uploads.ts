import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { homeworkSubmissionsTable } from "@workspace/db/schema";
import { requireAuth } from "../middlewares/auth";
import { canAccessStudent } from "../lib/helpers";

const router = Router();

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MAX_USER_AUDIO_QUOTA_BYTES = 150 * 1024 * 1024;
const AUDIO_UPLOAD_DIR = path.resolve(
  process.env.UPLOADS_DIR ?? path.resolve(process.cwd(), "uploads"),
  "audio",
);

async function getUserAudioDiskUsage(userId: number): Promise<number> {
  try {
    const entries = await fs.readdir(AUDIO_UPLOAD_DIR);
    const prefix = `rec-${userId}-`;
    let total = 0;
    for (const name of entries) {
      if (!name.startsWith(prefix)) continue;
      const st = await fs.stat(path.join(AUDIO_UPLOAD_DIR, name)).catch(() => null);
      if (st?.isFile()) total += st.size;
    }
    return total;
  } catch {
    return 0;
  }
}

const ALLOWED_AUDIO_MIME: Record<string, string> = {
  "audio/webm": ".webm",
  "audio/ogg": ".ogg",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/aac": ".aac",
};

const EXT_TO_MIME: Record<string, string> = {
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
};

const FILENAME_RE =
  /^rec-(\d+)-\d+-[a-f0-9]{12}\.(webm|ogg|mp3|m4a|wav|aac)$/;

function matchesAudioMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  switch (ext) {
    case ".webm":
      return (
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    case ".ogg":
      return buf.subarray(0, 4).toString("ascii") === "OggS";
    case ".mp3":
      return (
        buf.subarray(0, 3).toString("ascii") === "ID3" ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
      );
    case ".wav":
      return (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WAVE"
      );
    case ".m4a":
      return buf.subarray(4, 8).toString("ascii") === "ftyp";
    case ".aac":
      return (
        (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0) ||
        buf.subarray(4, 8).toString("ascii") === "ftyp"
      );
    default:
      return false;
  }
}

router.post(
  "/uploads/audio",
  requireAuth,
  express.raw({
    type: ["audio/*", "application/octet-stream"],
    limit: "15mb",
  }),
  async (req, res) => {
    const rawHeader =
      typeof req.headers["content-type"] === "string"
        ? req.headers["content-type"]
        : "";
    const fallbackMime =
      typeof req.headers["x-audio-mime"] === "string"
        ? req.headers["x-audio-mime"]
        : "";

    let cleanMime = rawHeader.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!ALLOWED_AUDIO_MIME[cleanMime]) {
      cleanMime = fallbackMime.split(";")[0]?.trim().toLowerCase() ?? "";
    }
    const ext = ALLOWED_AUDIO_MIME[cleanMime];
    if (!ext) {
      res.status(400).json({
        error: "صيغة الصوت غير مدعومة (المسموح: webm, ogg, mp3, m4a, wav, aac)",
      });
      return;
    }

    if (
      !Buffer.isBuffer(req.body) ||
      req.body.length === 0 ||
      req.body.length > MAX_AUDIO_BYTES
    ) {
      res.status(400).json({
        error: "حجم الملف الصوتي غير صالح (الحد الأقصى 15 ميجابايت)",
      });
      return;
    }

    if (!matchesAudioMagicBytes(req.body, ext)) {
      res.status(400).json({ error: "ملف صوتي غير صالح" });
      return;
    }

    await fs.mkdir(AUDIO_UPLOAD_DIR, { recursive: true });
    if (req.session.role !== "admin") {
      const used = await getUserAudioDiskUsage(req.session.userId!);
      if (used + req.body.length > MAX_USER_AUDIO_QUOTA_BYTES) {
        res.status(413).json({
          error: "تم تجاوز مساحة التخزين المخصصة للتسجيلات (150 ميجابايت)",
        });
        return;
      }
    }
    const filename = `rec-${req.session.userId}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const fullPath = path.join(AUDIO_UPLOAD_DIR, filename);

    await fs.writeFile(fullPath, req.body);

    res.status(201).json({
      audioUrl: `/api/uploads/audio/${filename}`,
      filename,
      mimeType: cleanMime,
      sizeBytes: req.body.length,
    });
  },
);

router.get("/uploads/audio/:filename", requireAuth, async (req, res) => {
  const filename = String(req.params.filename ?? "");
  const match = FILENAME_RE.exec(filename);
  if (!match) {
    res.status(400).json({ error: "اسم الملف غير صالح" });
    return;
  }

  const ownerId = Number(match[1]);
  const ext = `.${match[2]}`;
  const audioUrl = `/api/uploads/audio/${filename}`;

  let allowed =
    req.session.role === "admin" ||
    req.session.userId === ownerId ||
    (await canAccessStudent(req, ownerId));

  if (!allowed) {
    const subs = await db
      .select({ studentId: homeworkSubmissionsTable.studentId })
      .from(homeworkSubmissionsTable)
      .where(eq(homeworkSubmissionsTable.audioUrl, audioUrl))
      .limit(5);
    for (const sub of subs) {
      if (sub.studentId === ownerId && (await canAccessStudent(req, sub.studentId))) {
        allowed = true;
        break;
      }
    }
  }

  if (!allowed) {
    res.status(403).json({ error: "غير مصرح بالوصول إلى هذا التسجيل" });
    return;
  }

  const fullPath = path.join(AUDIO_UPLOAD_DIR, filename);
  let handle: fs.FileHandle | null = null;
  let stat;
  try {
    handle = await fs.open(fullPath, "r");
    stat = await handle.stat();
    if (!stat.isFile()) {
      await handle.close();
      res.status(404).json({ error: "الملف الصوتي غير موجود" });
      return;
    }
  } catch {
    if (handle) await handle.close().catch(() => undefined);
    res.status(404).json({ error: "الملف الصوتي غير موجود" });
    return;
  }

  const totalSize = stat.size;
  const contentType = EXT_TO_MIME[ext] ?? "application/octet-stream";

  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  res.setHeader("X-Content-Type-Options", "nosniff");

  const range = req.headers.range;
  if (range) {
    const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!rangeMatch) {
      await handle.close().catch(() => undefined);
      res.status(416).setHeader("Content-Range", `bytes */${totalSize}`).end();
      return;
    }
    const start = rangeMatch[1] ? Number(rangeMatch[1]) : 0;
    const end = rangeMatch[2]
      ? Math.min(Number(rangeMatch[2]), totalSize - 1)
      : totalSize - 1;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start > end ||
      start >= totalSize
    ) {
      await handle.close().catch(() => undefined);
      res.status(416).setHeader("Content-Range", `bytes */${totalSize}`).end();
      return;
    }
    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
    res.setHeader("Content-Length", String(end - start + 1));
    const rStream = handle.createReadStream({ start, end });
    rStream.on("error", () => {
      if (!res.headersSent) res.status(404).end();
      else res.destroy();
    });
    res.on("close", () => rStream.destroy());
    rStream.pipe(res);
    return;
  }

  res.setHeader("Content-Length", String(totalSize));
  const stream = handle.createReadStream();
  stream.on("error", () => {
    if (!res.headersSent) res.status(404).end();
    else res.destroy();
  });
  res.on("close", () => stream.destroy());
  stream.pipe(res);
});

export default router;
