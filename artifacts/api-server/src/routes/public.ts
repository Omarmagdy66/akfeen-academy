import fs from "node:fs";
import path from "node:path";
import { Router, type IRouter } from "express";
import { eq, and, asc, desc, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  packagesTable,
  usersTable,
  teacherProfilesTable,
  studentProfilesTable,
  sessionsTable,
  academySettingsTable,
  contactInquiriesTable,
  notificationsTable,
} from "@workspace/db/schema";
import { normalizeEmail } from "../lib/helpers";

const router: IRouter = Router();

const inquirySubjectLabels: Record<string, string> = {
  enrollment: "الاستفسار عن التسجيل",
  programs: "الاستفسار عن البرامج",
  packages: "الاستفسار عن الباقات",
  teacher: "طلب انضمام كمعلم",
  technical: "مشكلة تقنية",
  other: "موضوع آخر",
};

const contactSchema = z.object({
  name: z.string().trim().min(2).max(255),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(50).optional(),
  subject: z.enum([
    "enrollment",
    "programs",
    "packages",
    "teacher",
    "technical",
    "other",
  ]),
  message: z.string().trim().min(10).max(3000),
});

router.get("/public/packages", async (_req, res) => {
  const packages = await db
    .select({
      id: packagesTable.id,
      name: packagesTable.name,
      description: packagesTable.description,
      sessionsPerWeek: packagesTable.sessionsPerWeek,
      sessionDurationMinutes: packagesTable.sessionDurationMinutes,
      priceMonthly: packagesTable.priceMonthly,
      isActive: packagesTable.isActive,
      createdAt: packagesTable.createdAt,
      updatedAt: packagesTable.updatedAt,
    })
    .from(packagesTable)
    .where(eq(packagesTable.isActive, true))
    .orderBy(asc(packagesTable.priceMonthly), asc(packagesTable.id));

  res.json({ packages });
});

router.get("/public/teachers", async (_req, res) => {
  const rows = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      bio: teacherProfilesTable.bio,
      specialization: teacherProfilesTable.specialization,
      rating: teacherProfilesTable.rating,
      profileActive: teacherProfilesTable.isActive,
    })
    .from(usersTable)
    .leftJoin(teacherProfilesTable, eq(teacherProfilesTable.userId, usersTable.id))
    .where(
      and(
        eq(usersTable.role, "teacher"),
        eq(usersTable.isActive, true),
        isNull(usersTable.deletedAt),
      ),
    )
    .orderBy(desc(teacherProfilesTable.rating), asc(usersTable.id));

  const studentCounts = await db
    .select({
      teacherId: studentProfilesTable.teacherId,
      count: sql<number>`count(*)::int`,
    })
    .from(studentProfilesTable)
    .innerJoin(usersTable, eq(usersTable.id, studentProfilesTable.userId))
    .where(and(eq(studentProfilesTable.isActive, true), eq(usersTable.isActive, true)))
    .groupBy(studentProfilesTable.teacherId);

  const countMap = new Map<number, number>();
  for (const row of studentCounts) {
    if (row.teacherId !== null) {
      countMap.set(row.teacherId, Number(row.count));
    }
  }

  const teachers = rows
    .filter((r) => r.profileActive !== false)
    .map((r) => ({
      id: r.id,
      name: r.name,
      bio: r.bio ?? null,
      specialization: r.specialization ?? null,
      rating: r.rating ?? 0,
      totalStudents: countMap.get(r.id) ?? 0,
    }));

  res.json({ teachers });
});

router.get("/public/stats", async (_req, res) => {
  const [
    [studentRow],
    [teacherRow],
    [completedSessionsRow],
    [activePackagesRow],
    [ratingRow],
    [settings],
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(usersTable)
      .where(and(eq(usersTable.role, "student"), eq(usersTable.isActive, true))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(usersTable)
      .where(
      and(
        eq(usersTable.role, "teacher"),
        eq(usersTable.isActive, true),
        isNull(usersTable.deletedAt),
      ),
    ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(sessionsTable)
      .where(eq(sessionsTable.status, "completed")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(packagesTable)
      .where(eq(packagesTable.isActive, true)),
    db
      .select({ avgRating: sql<number | null>`avg(${teacherProfilesTable.rating})::float` })
      .from(teacherProfilesTable)
      .innerJoin(usersTable, eq(usersTable.id, teacherProfilesTable.userId))
      .where(
        and(
          eq(usersTable.role, "teacher"),
          eq(usersTable.isActive, true),
          eq(teacherProfilesTable.isActive, true),
          sql`${teacherProfilesTable.rating} > 0`,
        ),
      ),
    db.select().from(academySettingsTable).limit(1),
  ]);

  const rawAvg = ratingRow?.avgRating;
  const averageRating =
    rawAvg !== null && rawAvg !== undefined && Number.isFinite(Number(rawAvg)) && Number(rawAvg) > 0
      ? Number((Number(rawAvg) / 20).toFixed(1))
      : 4.9;

  res.json({
    stats: {
      totalStudents: Number(studentRow?.count ?? 0),
      totalTeachers: Number(teacherRow?.count ?? 0),
      completedSessions: Number(completedSessionsRow?.count ?? 0),
      activePackages: Number(activePackagesRow?.count ?? 0),
      averageRating,
    },
    academy: {
      name: settings?.academyName ?? "أكاديمية عاكفين للقرآن الكريم",
      email: settings?.academyEmail ?? "info@akfeen.com",
      phone: settings?.academyPhone ?? "+966 50 000 0000",
      description:
        settings?.academyDescription ??
        "منصة تعليم القرآن الكريم والتجويد والحفظ عن بُعد",
      allowTrialBooking: settings?.allowTrialBooking ?? true,
    },
  });
});

router.post("/public/contact", async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات غير صالحة، يرجى التحقق من جميع الحقول" });
    return;
  }

  const { name, phone, subject, message } = parsed.data;
  const email = normalizeEmail(parsed.data.email);

  const [inquiry] = await db
    .insert(contactInquiriesTable)
    .values({
      name,
      email,
      phone: phone && phone.length > 0 ? phone : null,
      subject,
      message,
      status: "new",
    })
    .returning();

  try {
    const admins = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.role, "admin"), eq(usersTable.isActive, true)));

    if (admins.length > 0) {
      const subjectLabel = inquirySubjectLabels[subject] ?? "استفسار جديد";
      await db.insert(notificationsTable).values(
        admins.map((admin) => ({
          userId: admin.id,
          type: "inquiry",
          title: "استفسار جديد من الموقع",
          body: `رسالة جديدة من ${inquiry.name} — ${subjectLabel}`,
        })),
      );
    }
  } catch {
    // Non-fatal: inquiry is already saved
  }

  res.status(201).json({ inquiry });
});

function resolveLocalApkPath(): string | null {
  const candidates = [
    process.env.APP_APK_PATH?.trim() || "",
    path.resolve(process.cwd(), "public/downloads/akfeen-academy.apk"),
    path.resolve(process.cwd(), "../public-website/dist/public/downloads/akfeen-academy.apk"),
    path.resolve(
      process.cwd(),
      "../mobile-app/build/app/outputs/flutter-apk/app-release.apk",
    ),
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // ignore inaccessible candidate
    }
  }
  return null;
}

function getSafeExternalApkUrl(): string | null {
  const raw = process.env.APP_DOWNLOAD_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

router.get("/public/app-info", (_req, res) => {
  const externalUrl = getSafeExternalApkUrl();
  const localPath = resolveLocalApkPath();
  const version = process.env.APP_VERSION?.trim() || "1.0.0";

  let sizeBytes: number | null = null;
  if (localPath) {
    try {
      sizeBytes = fs.statSync(localPath).size;
    } catch {
      sizeBytes = null;
    }
  }

  const sizeLabel =
    sizeBytes !== null
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : process.env.APP_APK_SIZE?.trim() || null;

  const available = Boolean(externalUrl || localPath);
  res.json({
    app: {
      name: "أكاديمية عاكفين",
      platform: "android",
      packageName: "com.akfeen.academy",
      version,
      available,
      sizeBytes,
      sizeLabel,
      downloadUrl: "/api/public/download-app",
      source: externalUrl ? "external" : localPath ? "local" : "none",
    },
  });
});

router.get("/public/download-app", (_req, res) => {
  const externalUrl = getSafeExternalApkUrl();
  if (externalUrl) {
    res.redirect(302, externalUrl);
    return;
  }

  const localPath = resolveLocalApkPath();
  if (!localPath) {
    res.status(404).json({
      error: "ملف تطبيق الأندرويد غير متوفر للتحميل حالياً، يرجى المحاولة لاحقاً",
    });
    return;
  }

  res.setHeader("Content-Type", "application/vnd.android.package-archive");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="akfeen-academy.apk"',
  );
  res.setHeader("Cache-Control", "public, max-age=300");
  res.sendFile(localPath);
});

export default router;
