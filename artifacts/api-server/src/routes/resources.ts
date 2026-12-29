import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import { teachingResourcesTable, usersTable } from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import { parsePositiveInt } from "../lib/helpers";

const router = Router();

const MAX_RESOURCE_BYTES = 25 * 1024 * 1024;
const MAX_USER_RESOURCE_QUOTA_BYTES = 250 * 1024 * 1024;
const RESOURCE_UPLOAD_DIR = path.resolve(
  process.env.UPLOADS_DIR ?? path.resolve(process.cwd(), "uploads"),
  "resources",
);

const FILENAME_RE = /^res-(\d+)-\d+-[a-f0-9]{12}\.(pdf|png|jpg|webp)$/;

const ALLOWED_RESOURCE_MIME: Record<string, { ext: string; fileType: "pdf" | "image" }> = {
  "application/pdf": { ext: "pdf", fileType: "pdf" },
  "image/png": { ext: "png", fileType: "image" },
  "image/jpeg": { ext: "jpg", fileType: "image" },
  "image/webp": { ext: "webp", fileType: "image" },
};

const EXT_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

const CATEGORIES = [
  "tajweed_book",
  "illustrated_guide",
  "worksheet",
  "flashcards",
  "audio_lesson",
  "game",
] as const;

function matchesResourceMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  switch (ext) {
    case "pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    case "png":
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case "jpg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "webp":
      return (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    default:
      return false;
  }
}

function extractLocalResourceFilename(raw: string): { filename: string; uploaderId: number } | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/api/resources/file/")) return null;
  const filename = trimmed.slice("/api/resources/file/".length);
  const match = FILENAME_RE.exec(filename);
  if (!match) return null;
  return { filename, uploaderId: Number(match[1]) };
}

function isSafeResourceUrl(raw: string): boolean {
  return extractLocalResourceFilename(raw) !== null;
}

async function getUserResourceDiskUsage(userId: number): Promise<number> {
  try {
    const entries = await fsp.readdir(RESOURCE_UPLOAD_DIR);
    const prefix = `res-${userId}-`;
    let total = 0;
    for (const name of entries) {
      if (!name.startsWith(prefix)) continue;
      const st = await fsp.stat(path.join(RESOURCE_UPLOAD_DIR, name)).catch(() => null);
      if (st?.isFile()) total += st.size;
    }
    return total;
  } catch {
    return 0;
  }
}

const createResourceSchema = z.object({
  title: z.string().trim().min(2).max(255),
  description: z.string().trim().max(2000).optional(),
  category: z.enum(CATEGORIES).default("tajweed_book"),
  fileUrl: z.string().trim().min(1).max(500).refine(isSafeResourceUrl, {
    message: "رابط الملف غير صالح (يجب رفع الملف عبر النظام فقط)",
  }),
  fileType: z
    .enum(["pdf", "image", "audio", "interactive"])
    .default("pdf"),
  fileSizeBytes: z.number().int().min(0).max(MAX_RESOURCE_BYTES).optional(),
});

router.get("/resources", requireAuth, async (req, res) => {
  const category =
    typeof req.query.category === "string" &&
    (CATEGORIES as readonly string[]).includes(req.query.category)
      ? req.query.category
      : undefined;

  const baseQuery = db
    .select({
      id: teachingResourcesTable.id,
      title: teachingResourcesTable.title,
      description: teachingResourcesTable.description,
      category: teachingResourcesTable.category,
      fileUrl: teachingResourcesTable.fileUrl,
      fileType: teachingResourcesTable.fileType,
      fileSizeBytes: teachingResourcesTable.fileSizeBytes,
      uploadedBy: teachingResourcesTable.uploadedBy,
      uploaderName: usersTable.name,
      isPublic: teachingResourcesTable.isPublic,
      createdAt: teachingResourcesTable.createdAt,
    })
    .from(teachingResourcesTable)
    .leftJoin(usersTable, eq(usersTable.id, teachingResourcesTable.uploadedBy));

  const resources = category
    ? await baseQuery
        .where(eq(teachingResourcesTable.category, category))
        .orderBy(desc(teachingResourcesTable.createdAt))
    : await baseQuery.orderBy(desc(teachingResourcesTable.createdAt));

  res.json({ resources });
});

router.post(
  "/resources/upload",
  requireRole("teacher", "admin"),
  express.raw({
    type: Object.keys(ALLOWED_RESOURCE_MIME),
    limit: MAX_RESOURCE_BYTES,
  }),
  async (req, res) => {
    const contentType = (req.headers["content-type"] ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const spec = Object.hasOwn(ALLOWED_RESOURCE_MIME, contentType)
      ? ALLOWED_RESOURCE_MIME[contentType]
      : undefined;

    if (!spec) {
      res.status(400).json({
        error: "نوع الملف غير مدعوم. المسموح: PDF أو صور PNG / JPG / WebP",
      });
      return;
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: "الملف فارغ أو غير صالح" });
      return;
    }

    if (req.body.length > MAX_RESOURCE_BYTES) {
      res.status(413).json({ error: "الحد الأقصى لحجم الملف 25 ميجابايت" });
      return;
    }

    if (!matchesResourceMagicBytes(req.body, spec.ext)) {
      res.status(400).json({
        error: "محتوى الملف لا يطابق الصيغة المعلنة (PDF/PNG/JPG/WebP)",
      });
      return;
    }

    await fsp.mkdir(RESOURCE_UPLOAD_DIR, { recursive: true });
    if (req.session.role !== "admin") {
      const used = await getUserResourceDiskUsage(req.session.userId!);
      if (used + req.body.length > MAX_USER_RESOURCE_QUOTA_BYTES) {
        res.status(413).json({
          error: "تم تجاوز مساحة التخزين المخصصة لحسابك (250 ميجابايت)",
        });
        return;
      }
    }
    const filename = `res-${req.session.userId}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${spec.ext}`;
    const fullPath = path.join(RESOURCE_UPLOAD_DIR, filename);
    await fsp.writeFile(fullPath, req.body);

    res.status(201).json({
      filename,
      fileUrl: `/api/resources/file/${filename}`,
      fileType: spec.fileType,
      fileSizeBytes: req.body.length,
    });
  },
);

router.post("/resources", requireRole("teacher", "admin"), async (req, res) => {
  const parsed = createResourceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "بيانات الملف غير صالحة",
    });
    return;
  }

  const localInfo = extractLocalResourceFilename(parsed.data.fileUrl);
  if (!localInfo) {
    res.status(400).json({ error: "رابط الملف غير صالح" });
    return;
  }
  if (req.session.role !== "admin" && localInfo.uploaderId !== req.session.userId) {
    res.status(403).json({ error: "لا يمكنك ربط ملف تم رفعه بواسطة مستخدم آخر" });
    return;
  }
  const fullPath = path.join(RESOURCE_UPLOAD_DIR, localInfo.filename);
  const stat = await fsp.stat(fullPath).catch(() => null);
  if (!stat?.isFile()) {
    res.status(400).json({ error: "الملف المرفوع غير موجود على الخادم" });
    return;
  }
  const [dup] = await db
    .select({ id: teachingResourcesTable.id })
    .from(teachingResourcesTable)
    .where(eq(teachingResourcesTable.fileUrl, parsed.data.fileUrl))
    .limit(1);
  if (dup) {
    res.status(409).json({ error: "هذا الملف مضاف مسبقاً إلى المكتبة" });
    return;
  }

  const [created] = await db
    .insert(teachingResourcesTable)
    .values({
      title: parsed.data.title,
      description: parsed.data.description || null,
      category: parsed.data.category,
      fileUrl: parsed.data.fileUrl,
      fileType: parsed.data.fileType,
      fileSizeBytes: stat.size,
      uploadedBy: req.session.userId!,
      isPublic: true,
    })
    .returning();

  res.status(201).json({ resource: created });
});

router.get("/resources/file/:filename", requireAuth, async (req, res) => {
  const filename = String(req.params.filename ?? "");
  if (!FILENAME_RE.test(filename)) {
    res.status(400).json({ error: "اسم الملف غير صالح" });
    return;
  }

  const fullPath = path.join(RESOURCE_UPLOAD_DIR, filename);
  if (!fullPath.startsWith(RESOURCE_UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: "مسار غير صالح" });
    return;
  }

  let handle: fsp.FileHandle | null = null;
  try {
    handle = await fsp.open(fullPath, "r");
    const stat = await handle.stat();
    if (!stat.isFile()) {
      await handle.close();
      res.status(404).json({ error: "الملف غير موجود" });
      return;
    }

    const ext = filename.split(".").pop() ?? "";
    res.setHeader("Content-Type", EXT_TO_MIME[ext] ?? "application/octet-stream");
    res.setHeader("Content-Length", String(stat.size));
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; object-src 'self'; frame-ancestors 'self'",
    );
    res.setHeader("Cache-Control", "private, max-age=3600");

    const stream = handle.createReadStream();
    handle = null;
    stream.on("error", () => {
      if (!res.headersSent) {
        res.status(404).json({ error: "الملف غير موجود" });
      } else {
        res.destroy();
      }
    });
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  } catch {
    if (handle) await handle.close().catch(() => undefined);
    if (!res.headersSent) {
      res.status(404).json({ error: "الملف غير موجود" });
    }
  }
});

router.delete("/resources/:id", requireRole("teacher", "admin"), async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: "معرف الملف غير صالح" });
    return;
  }

  const [existing] = await db
    .select()
    .from(teachingResourcesTable)
    .where(eq(teachingResourcesTable.id, id))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "الملف غير موجود" });
    return;
  }

  if (
    req.session.role !== "admin" &&
    existing.uploadedBy !== req.session.userId
  ) {
    res.status(403).json({ error: "غير مصرح بحذف هذا الملف" });
    return;
  }

  const shouldDeleteFile = await db.transaction(async (tx) => {
    await tx
      .delete(teachingResourcesTable)
      .where(eq(teachingResourcesTable.id, id));
    const remaining = await tx
      .select({ id: teachingResourcesTable.id })
      .from(teachingResourcesTable)
      .where(eq(teachingResourcesTable.fileUrl, existing.fileUrl))
      .limit(1);
    return remaining.length === 0;
  });

  if (shouldDeleteFile) {
    const info = extractLocalResourceFilename(existing.fileUrl);
    if (info) {
      await fsp.rm(path.join(RESOURCE_UPLOAD_DIR, info.filename), { force: true });
    }
  }

  res.json({ ok: true });
});

export default router;
