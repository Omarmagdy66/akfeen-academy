import { Router } from "express";
import { eq, and, asc, inArray, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import { teacherAvailabilityTable, sessionsTable } from "@workspace/db/schema";
import { requireAuth, requireRole } from "../middlewares/auth";
import { parsePositiveInt } from "../lib/helpers";

const router = Router();

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const slotInputSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(TIME_RE, "صيغة الوقت يجب أن تكون HH:MM"),
  endTime: z.string().regex(TIME_RE, "صيغة الوقت يجب أن تكون HH:MM"),
  isActive: z.boolean().default(true),
});

const updateAvailabilitySchema = z.object({
  slots: z.array(slotInputSchema).max(35),
});

router.get("/teachers/me/availability", requireRole("teacher"), async (req, res) => {
  const slots = await db
    .select({
      id: teacherAvailabilityTable.id,
      teacherId: teacherAvailabilityTable.teacherId,
      dayOfWeek: teacherAvailabilityTable.dayOfWeek,
      startTime: teacherAvailabilityTable.startTime,
      endTime: teacherAvailabilityTable.endTime,
      isActive: teacherAvailabilityTable.isActive,
    })
    .from(teacherAvailabilityTable)
    .where(eq(teacherAvailabilityTable.teacherId, req.session.userId!))
    .orderBy(
      asc(teacherAvailabilityTable.dayOfWeek),
      asc(teacherAvailabilityTable.startTime),
    );

  res.json({ slots });
});

router.put("/teachers/me/availability", requireRole("teacher"), async (req, res) => {
  const parsed = updateAvailabilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات أوقات التوفر غير صالحة" });
    return;
  }

  const slots = parsed.data.slots;
  const activeByDay = new Map<number, Array<{ startTime: string; endTime: string }>>();

  for (const s of slots) {
    if (s.startTime >= s.endTime) {
      res.status(400).json({
        error: "وقت البداية يجب أن يكون قبل وقت النهاية",
      });
      return;
    }
    if (s.isActive) {
      const dayList = activeByDay.get(s.dayOfWeek) ?? [];
      for (const existing of dayList) {
        if (s.startTime < existing.endTime && existing.startTime < s.endTime) {
          res.status(400).json({
            error: "يوجد تداخل بين فترتين نشطتين في نفس اليوم",
          });
          return;
        }
      }
      dayList.push({ startTime: s.startTime, endTime: s.endTime });
      activeByDay.set(s.dayOfWeek, dayList);
    }
  }

  const teacherId = req.session.userId!;
  const saved = await db.transaction(async (tx) => {
    await tx
      .delete(teacherAvailabilityTable)
      .where(eq(teacherAvailabilityTable.teacherId, teacherId));

    if (slots.length === 0) return [];

    return tx
      .insert(teacherAvailabilityTable)
      .values(
        slots.map((s) => ({
          teacherId,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: s.isActive,
        })),
      )
      .returning({
        id: teacherAvailabilityTable.id,
        teacherId: teacherAvailabilityTable.teacherId,
        dayOfWeek: teacherAvailabilityTable.dayOfWeek,
        startTime: teacherAvailabilityTable.startTime,
        endTime: teacherAvailabilityTable.endTime,
        isActive: teacherAvailabilityTable.isActive,
      });
  });

  saved.sort((a, b) =>
    a.dayOfWeek !== b.dayOfWeek
      ? a.dayOfWeek - b.dayOfWeek
      : a.startTime.localeCompare(b.startTime),
  );

  res.json({ slots: saved });
});

router.get("/teachers/:teacherId/availability", requireAuth, async (req, res) => {
  const teacherId = parsePositiveInt(req.params.teacherId);
  if (!teacherId) {
    res.status(400).json({ error: "معرّف المعلم غير صالح" });
    return;
  }

  const slots = await db
    .select({
      id: teacherAvailabilityTable.id,
      teacherId: teacherAvailabilityTable.teacherId,
      dayOfWeek: teacherAvailabilityTable.dayOfWeek,
      startTime: teacherAvailabilityTable.startTime,
      endTime: teacherAvailabilityTable.endTime,
      isActive: teacherAvailabilityTable.isActive,
    })
    .from(teacherAvailabilityTable)
    .where(
      and(
        eq(teacherAvailabilityTable.teacherId, teacherId),
        eq(teacherAvailabilityTable.isActive, true),
      ),
    )
    .orderBy(
      asc(teacherAvailabilityTable.dayOfWeek),
      asc(teacherAvailabilityTable.startTime),
    );

  let bookedSlots: Array<{ scheduledAt: Date; durationMinutes: number }> = [];
  const dateParam = req.query.date;
  if (typeof dateParam === "string" && DATE_RE.test(dateParam)) {
    const base = new Date(`${dateParam}T00:00:00.000Z`);
    if (!Number.isNaN(base.getTime())) {
      const rangeStart = new Date(base.getTime() - 24 * 60 * 60_000);
      const rangeEnd = new Date(base.getTime() + 48 * 60 * 60_000);
      const rows = await db
        .select({
          scheduledAt: sessionsTable.scheduledAt,
          durationMinutes: sessionsTable.durationMinutes,
        })
        .from(sessionsTable)
        .where(
          and(
            eq(sessionsTable.teacherId, teacherId),
            inArray(sessionsTable.status, ["scheduled", "live"]),
            gte(sessionsTable.scheduledAt, rangeStart),
            lte(sessionsTable.scheduledAt, rangeEnd),
          ),
        );

      bookedSlots = rows.filter(
        (r) => r.scheduledAt.toISOString().slice(0, 10) === dateParam,
      );
    }
  }

  res.json({ slots, bookedSlots });
});

export default router;
