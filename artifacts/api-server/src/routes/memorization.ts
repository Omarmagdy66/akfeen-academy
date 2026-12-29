import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  memorizationProgressTable,
  juzProgressTable,
  surahProgressTable,
  studentProfilesTable,
} from "@workspace/db/schema";
import { requireAuth } from "../middlewares/auth";
import {
  parsePositiveInt,
  canAccessStudent,
  isTeacherOfStudent,
} from "../lib/helpers";
import { getSurahName } from "../lib/surahs";

const router = Router();

const juzUpdateSchema = z.object({
  studentId: z.number().int().positive().optional(),
  juzNumber: z.number().int().min(1).max(30),
  status: z.enum(["memorized", "reviewing", "in_progress", "not_started"]),
  pct: z.number().min(0).max(100).default(0),
});

const surahUpdateSchema = z.object({
  studentId: z.number().int().positive().optional(),
  surahNumber: z.number().int().min(1).max(114),
  status: z.enum(["memorized", "reviewing", "in_progress", "not_started"]),
  pct: z.number().min(0).max(100).default(0),
  setCurrent: z.boolean().optional(),
});

const progressUpdateSchema = z.object({
  studentId: z.number().int().positive().optional(),
  currentJuz: z.number().int().min(1).max(30).optional(),
  currentSurah: z.string().trim().max(255).optional(),
});

router.get("/memorization", requireAuth, async (req, res) => {
  let studentId: number;
  if (req.query.studentId !== undefined) {
    const parsedId = parsePositiveInt(req.query.studentId);
    if (!parsedId) {
      res.status(400).json({ error: "معرّف الطالب غير صالح" });
      return;
    }
    studentId = parsedId;
  } else {
    studentId = req.session.userId!;
  }

  const allowed = await canAccessStudent(req, studentId);
  if (!allowed) {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const [progress] = await db
    .select()
    .from(memorizationProgressTable)
    .where(eq(memorizationProgressTable.studentId, studentId))
    .limit(1);
  const juz = await db
    .select()
    .from(juzProgressTable)
    .where(eq(juzProgressTable.studentId, studentId))
    .orderBy(juzProgressTable.juzNumber);
  const surahs = await db
    .select()
    .from(surahProgressTable)
    .where(eq(surahProgressTable.studentId, studentId))
    .orderBy(surahProgressTable.surahNumber);

  res.json({ progress: progress ?? null, juz, surahs });
});

router.put("/memorization/juz", requireAuth, async (req, res) => {
  if (req.session.role === "parent") {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const parsed = juzUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  let targetStudentId = req.session.userId!;
  if (req.session.role === "admin") {
    if (parsed.data.studentId !== undefined) {
      targetStudentId = parsed.data.studentId;
    }
  } else if (req.session.role === "teacher") {
    if (parsed.data.studentId === undefined) {
      res.status(400).json({ error: "معرّف الطالب مطلوب" });
      return;
    }
    const allowed = await isTeacherOfStudent(
      req.session.userId!,
      parsed.data.studentId,
    );
    if (!allowed) {
      res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
      return;
    }
    targetStudentId = parsed.data.studentId;
  }

  const now = new Date();
  const juz = await db.transaction(async (tx) => {
    const [updated] = await tx
      .insert(juzProgressTable)
      .values({
        studentId: targetStudentId,
        juzNumber: parsed.data.juzNumber,
        status: parsed.data.status,
        pct: parsed.data.pct.toString(),
        memorizedAt: parsed.data.status === "memorized" ? now : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [juzProgressTable.studentId, juzProgressTable.juzNumber],
        set: {
          status: parsed.data.status,
          pct: parsed.data.pct.toString(),
          updatedAt: now,
          ...(parsed.data.status === "memorized" ? { memorizedAt: now } : {}),
        },
      })
      .returning();

    const allJuz = await tx
      .select()
      .from(juzProgressTable)
      .where(eq(juzProgressTable.studentId, targetStudentId));
    const memorized = allJuz.filter((j) => j.status === "memorized").length;
    const reviewing = allJuz.filter((j) => j.status === "reviewing").length;
    const hifzPct = ((memorized / 30) * 100).toFixed(2);

    await tx
      .insert(memorizationProgressTable)
      .values({
        studentId: targetStudentId,
        totalJuzMemorized: memorized,
        totalJuzReviewing: reviewing,
        hifzPct,
      })
      .onConflictDoUpdate({
        target: memorizationProgressTable.studentId,
        set: {
          totalJuzMemorized: memorized,
          totalJuzReviewing: reviewing,
          hifzPct,
          updatedAt: now,
        },
      });

    return updated;
  });

  res.json({ juz });
});

router.patch("/memorization/progress", requireAuth, async (req, res) => {
  if (req.session.role === "parent") {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const parsed = progressUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  let targetStudentId = req.session.userId!;
  if (req.session.role === "admin") {
    if (parsed.data.studentId !== undefined) {
      targetStudentId = parsed.data.studentId;
    }
  } else if (req.session.role === "teacher") {
    if (parsed.data.studentId === undefined) {
      res.status(400).json({ error: "معرّف الطالب مطلوب" });
      return;
    }
    const allowed = await isTeacherOfStudent(
      req.session.userId!,
      parsed.data.studentId,
    );
    if (!allowed) {
      res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
      return;
    }
    targetStudentId = parsed.data.studentId;
  }

  const patchData = {
    ...(parsed.data.currentJuz !== undefined
      ? { currentJuz: parsed.data.currentJuz }
      : {}),
    ...(parsed.data.currentSurah !== undefined
      ? { currentSurah: parsed.data.currentSurah }
      : {}),
  };

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .insert(memorizationProgressTable)
      .values({ studentId: targetStudentId, ...patchData })
      .onConflictDoUpdate({
        target: memorizationProgressTable.studentId,
        set: { ...patchData, updatedAt: now },
      });

    if (Object.keys(patchData).length > 0) {
      await tx
        .update(studentProfilesTable)
        .set({ ...patchData, updatedAt: now })
        .where(eq(studentProfilesTable.userId, targetStudentId));
    }
  });

  res.json({ ok: true });
});

router.put("/memorization/surah", requireAuth, async (req, res) => {
  if (req.session.role === "parent") {
    res.status(403).json({ error: "غير مصرح" });
    return;
  }

  const parsed = surahUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة" });
    return;
  }

  const surahName = getSurahName(parsed.data.surahNumber);
  if (!surahName) {
    res.status(400).json({ error: "رقم السورة غير صالح" });
    return;
  }

  let targetStudentId = req.session.userId!;
  if (req.session.role === "admin") {
    if (parsed.data.studentId !== undefined) {
      targetStudentId = parsed.data.studentId;
    }
  } else if (req.session.role === "teacher") {
    if (parsed.data.studentId === undefined) {
      res.status(400).json({ error: "معرّف الطالب مطلوب" });
      return;
    }
    const allowed = await isTeacherOfStudent(
      req.session.userId!,
      parsed.data.studentId,
    );
    if (!allowed) {
      res.status(403).json({ error: "هذا الطالب ليس من طلابك" });
      return;
    }
    targetStudentId = parsed.data.studentId;
  }

  const normalizedPct =
    parsed.data.status === "memorized"
      ? 100
      : parsed.data.status === "not_started"
        ? 0
        : parsed.data.pct;
  const now = new Date();

  const surah = await db.transaction(async (tx) => {
    const [updated] = await tx
      .insert(surahProgressTable)
      .values({
        studentId: targetStudentId,
        surahNumber: parsed.data.surahNumber,
        surahName,
        status: parsed.data.status,
        pct: normalizedPct.toString(),
        memorizedAt: parsed.data.status === "memorized" ? now : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [surahProgressTable.studentId, surahProgressTable.surahNumber],
        set: {
          surahName,
          status: parsed.data.status,
          pct: normalizedPct.toString(),
          updatedAt: now,
          ...(parsed.data.status === "memorized"
            ? { memorizedAt: now }
            : parsed.data.status === "not_started"
              ? { memorizedAt: null }
              : {}),
        },
      })
      .returning();

    if (parsed.data.setCurrent) {
      await tx
        .insert(memorizationProgressTable)
        .values({ studentId: targetStudentId, currentSurah: surahName })
        .onConflictDoUpdate({
          target: memorizationProgressTable.studentId,
          set: { currentSurah: surahName, updatedAt: now },
        });
      await tx
        .update(studentProfilesTable)
        .set({ currentSurah: surahName, updatedAt: now })
        .where(eq(studentProfilesTable.userId, targetStudentId));
    }

    return updated;
  });

  res.json({ surah });
});

export default router;
