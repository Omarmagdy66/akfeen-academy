import "dotenv/config";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@workspace/db/schema";

const { Pool } = pg;
const useSsl =
  process.env.DATABASE_SSL === "true" ||
  /[?&]sslmode=require\b/i.test(process.env.DATABASE_URL ?? "") ||
  /\.render\.com\b/i.test(process.env.DATABASE_URL ?? "");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});
const db = drizzle(pool, { schema });

const {
  usersTable, studentProfilesTable, teacherProfilesTable, parentProfilesTable,
  studentParentRelationsTable, packagesTable, subscriptionsTable,
  sessionsTable, attendanceTable, homeworkTable, evaluationsTable,
  memorizationProgressTable, juzProgressTable, notificationsTable,
} = schema;

async function main() {
  console.log("🌱 Seeding database...");

  const hash = (p: string) => bcrypt.hash(p, 12);

  // ── Users ───────────────────────────────────────────────────────────────────
  const [admin] = await db.insert(usersTable).values({
    name: "مدير النظام", email: "admin@akfeen.com",
    phone: "0500000001", role: "admin",
    passwordHash: await hash("Admin@1234"),
  }).onConflictDoNothing().returning();

  const [teacher1] = await db.insert(usersTable).values({
    name: "الشيخ أحمد الغامدي", email: "teacher@test.com",
    phone: "0500000002", role: "teacher",
    passwordHash: await hash("Test@1234"),
  }).onConflictDoNothing().returning();

  const [teacher2] = await db.insert(usersTable).values({
    name: "الأستاذة منى الشهري", email: "teacher2@test.com",
    phone: "0500000003", role: "teacher",
    passwordHash: await hash("Test@1234"),
  }).onConflictDoNothing().returning();

  const [student1] = await db.insert(usersTable).values({
    name: "محمد عبدالله الغامدي", email: "student@test.com",
    phone: "0500000004", role: "student",
    passwordHash: await hash("Test@1234"),
  }).onConflictDoNothing().returning();

  const [student2] = await db.insert(usersTable).values({
    name: "آية عبدالله الغامدي", email: "student2@test.com",
    phone: "0500000005", role: "student",
    passwordHash: await hash("Test@1234"),
  }).onConflictDoNothing().returning();

  const [parent1] = await db.insert(usersTable).values({
    name: "أبو محمد الغامدي", email: "parent@test.com",
    phone: "0500000006", role: "parent",
    passwordHash: await hash("Test@1234"),
  }).onConflictDoNothing().returning();

  if (!teacher1 || !teacher2 || !student1 || !student2 || !parent1) {
    console.log("⚠️  Some users already exist, skipping seed. Delete all users first to re-seed.");
    await pool.end();
    return;
  }

  console.log("✅ Users created");

  // ── Teacher profiles ─────────────────────────────────────────────────────
  await db.insert(teacherProfilesTable).values([
    { userId: teacher1.id, bio: "حافظ للقرآن الكريم، متخصص في التجويد والتحفيظ، خبرة ١٥ عامًا", specialization: "تجويد وحفظ", rating: 98, totalStudents: 12 },
    { userId: teacher2.id, bio: "حافظة للقرآن الكريم، متخصصة في تعليم الأطفال", specialization: "تحفيظ الأطفال", rating: 96, totalStudents: 8 },
  ]);

  // ── Packages ─────────────────────────────────────────────────────────────
  const [pkgGold, pkgSilver] = await db.insert(packagesTable).values([
    { name: "الذهبية", description: "ثلاث جلسات أسبوعيًا مع أفضل المعلمين", sessionsPerWeek: 3, sessionDurationMinutes: 45, priceMonthly: "499" },
    { name: "الفضية", description: "جلستان أسبوعيًا للمبتدئين", sessionsPerWeek: 2, sessionDurationMinutes: 45, priceMonthly: "299" },
  ]).returning();

  // ── Student profiles ──────────────────────────────────────────────────────
  await db.insert(studentProfilesTable).values([
    { userId: student1.id, teacherId: teacher1.id, level: "متوسط", currentJuz: 3, currentSurah: "سورة البقرة (٢٦٠–٢٨٦)", streak: 12, bestStreak: 14, totalSessions: 24 },
    { userId: student2.id, teacherId: teacher2.id, level: "مبتدئة", currentJuz: 1, currentSurah: "سورة الفاتحة", streak: 28, bestStreak: 28, totalSessions: 14 },
  ]);

  // ── Parent profile ────────────────────────────────────────────────────────
  await db.insert(parentProfilesTable).values([{ userId: parent1.id }]);

  // ── Student-parent links ──────────────────────────────────────────────────
  await db.insert(studentParentRelationsTable).values([
    { studentId: student1.id, parentId: parent1.id },
    { studentId: student2.id, parentId: parent1.id },
  ]);

  // ── Subscriptions ─────────────────────────────────────────────────────────
  await db.insert(subscriptionsTable).values([
    { studentId: student1.id, packageId: pkgGold.id, status: "active", endDate: new Date(Date.now() + 30 * 86400000) },
    { studentId: student2.id, packageId: pkgSilver.id, status: "active", endDate: new Date(Date.now() + 30 * 86400000) },
  ]);

  console.log("✅ Profiles, packages, subscriptions created");

  // ── Sessions ──────────────────────────────────────────────────────────────
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);
  const daysAhead = (d: number) => new Date(now.getTime() + d * 86400000);

  const s1Sessions = await db.insert(sessionsTable).values([
    { studentId: student1.id, teacherId: teacher1.id, scheduledAt: daysAhead(1), surah: "سورة البقرة (٢٦٠–٢٨٦)", status: "scheduled" },
    { studentId: student1.id, teacherId: teacher1.id, scheduledAt: daysAhead(3), surah: "سورة آل عمران (١–١٠)", status: "scheduled" },
    { studentId: student1.id, teacherId: teacher1.id, scheduledAt: daysAgo(1), surah: "سورة البقرة (٢٤٠–٢٦٠)", status: "completed", teacherNotes: "أداء ممتاز في التجويد. الحفظ قوي جداً، واصل.", homeworkAssigned: "حفظ البقرة ٢٦٠–٢٧٥" },
    { studentId: student1.id, teacherId: teacher1.id, scheduledAt: daysAgo(5), surah: "سورة البقرة (٢٢٠–٢٤٠)", status: "completed", teacherNotes: "جيد جداً. أحكام الغنة تحتاج تطبيقاً أدق.", homeworkAssigned: "مراجعة البقرة ٢٠٠–٢٤٠" },
    { studentId: student1.id, teacherId: teacher1.id, scheduledAt: daysAgo(8), surah: "سورة البقرة (١٩٠–٢٢٠)", status: "completed", teacherNotes: "ممتاز. تطور ملحوظ منذ الشهر الماضي." },
  ]).returning();

  const s2Sessions = await db.insert(sessionsTable).values([
    { studentId: student2.id, teacherId: teacher2.id, scheduledAt: daysAhead(2), surah: "سورة الفاتحة — مراجعة", status: "scheduled" },
    { studentId: student2.id, teacherId: teacher2.id, scheduledAt: daysAgo(2), surah: "سورة الفاتحة", status: "completed", teacherNotes: "أداء ممتاز. صوتها جميل وتلاوتها دقيقة.", homeworkAssigned: "مراجعة الفاتحة يومياً" },
    { studentId: student2.id, teacherId: teacher2.id, scheduledAt: daysAgo(5), surah: "سورة الفاتحة", status: "completed", teacherNotes: "تحسن ملحوظ في النطق." },
  ]).returning();

  // ── Attendance ────────────────────────────────────────────────────────────
  for (const sess of [...s1Sessions, ...s2Sessions].filter(s => s.status === "completed")) {
    await db.insert(attendanceTable).values({ sessionId: sess.id, studentId: sess.studentId, attended: true });
  }

  // ── Homework ──────────────────────────────────────────────────────────────
  const futureDate = (d: number) => new Date(now.getTime() + d * 86400000);

  await db.insert(homeworkTable).values([
    { studentId: student1.id, teacherId: teacher1.id, sessionId: s1Sessions[2].id, title: "حفظ البقرة (٢٦٠–٢٧٥)", surah: "البقرة", instructions: "يجب الحفظ ممتاز مع التدبر والتجويد", dueDate: futureDate(5), priority: "عالية", status: "معلق", audioRequired: true },
    { studentId: student1.id, teacherId: teacher1.id, sessionId: s1Sessions[3].id, title: "مراجعة البقرة (٢٠٠–٢٤٠)", surah: "البقرة", instructions: "مراجعة شاملة مع تطبيق أحكام التجويد", dueDate: futureDate(-2), priority: "متوسطة", status: "مكتمل", audioRequired: true, teacherFeedback: "أداء ممتاز في المراجعة" },
    { studentId: student2.id, teacherId: teacher2.id, sessionId: s2Sessions[1].id, title: "مراجعة سورة الفاتحة", surah: "الفاتحة", instructions: "ركّزي على أحكام المد والمدود", dueDate: futureDate(3), priority: "عالية", status: "معلق", audioRequired: true },
    { studentId: student2.id, teacherId: teacher2.id, sessionId: s2Sessions[2].id, title: "تحسين مخارج الحروف", surah: "الفاتحة", instructions: "تمرين يومي على مخارج الحروف", dueDate: futureDate(-1), priority: "متوسطة", status: "مكتمل", audioRequired: false, teacherFeedback: "تحسن ملحوظ في النطق" },
  ]);

  console.log("✅ Sessions, attendance, homework created");

  // ── Evaluations ───────────────────────────────────────────────────────────
  await db.insert(evaluationsTable).values([
    { studentId: student1.id, teacherId: teacher1.id, sessionId: s1Sessions[2].id, tajweedScore: 90, memorizationScore: 88, attentionScore: 95, strengths: "حفظ قوي والتجويد ممتاز", improvements: "المدود في الآيات الطويلة", recommendations: "مراجعة أحكام المد يومياً", homeworkAssigned: "حفظ البقرة ٢٦٠–٢٧٥" },
    { studentId: student1.id, teacherId: teacher1.id, sessionId: s1Sessions[3].id, tajweedScore: 82, memorizationScore: 85, attentionScore: 90, strengths: "أداء جيد جداً وتقدم ملحوظ", improvements: "أحكام الغنة في موضعين", recommendations: "التركيز على الإدغام والإقلاب", homeworkAssigned: "مراجعة البقرة ٢٠٠–٢٤٠" },
    { studentId: student1.id, teacherId: teacher1.id, sessionId: s1Sessions[4].id, tajweedScore: 88, memorizationScore: 92, attentionScore: 87, strengths: "تطور ملحوظ في التجويد والحفظ", improvements: "الوقف والابتداء", recommendations: "تطبيق أحكام الوقف" },
    { studentId: student2.id, teacherId: teacher2.id, sessionId: s2Sessions[1].id, tajweedScore: 92, memorizationScore: 85, attentionScore: 90, strengths: "تلاوة دقيقة وصوت جميل", improvements: "بعض مخارج الحروف", recommendations: "مراجعة يومية مع الأسرة" },
    { studentId: student2.id, teacherId: teacher2.id, sessionId: s2Sessions[2].id, tajweedScore: 88, memorizationScore: 82, attentionScore: 88, strengths: "تحسن ملحوظ في النطق", improvements: "بعض المخارج", recommendations: "الاستمرار في التمرين اليومي" },
  ]);

  // ── Memorization progress ─────────────────────────────────────────────────
  await db.insert(memorizationProgressTable).values([
    { studentId: student1.id, totalJuzMemorized: 8, totalJuzReviewing: 1, hifzPct: "27.00", currentJuz: 3, currentSurah: "سورة البقرة (٢٦٠–٢٨٦)" },
    { studentId: student2.id, totalJuzMemorized: 1, totalJuzReviewing: 0, hifzPct: "3.33", currentJuz: 1, currentSurah: "سورة الفاتحة" },
  ]);

  const juzStatuses: ("memorized" | "reviewing" | "in_progress" | "not_started")[] = [];
  for (let i = 1; i <= 30; i++) {
    if (i <= 8) juzStatuses.push("memorized");
    else if (i === 9) juzStatuses.push("reviewing");
    else if (i === 10) juzStatuses.push("in_progress");
    else juzStatuses.push("not_started");
  }
  await db.insert(juzProgressTable).values(
    juzStatuses.map((status, i) => ({
      studentId: student1.id, juzNumber: i + 1, status,
      pct: status === "memorized" ? "100" : status === "reviewing" ? "80" : status === "in_progress" ? "30" : "0",
      memorizedAt: status === "memorized" ? daysAgo(30 - i) : undefined,
    }))
  );
  await db.insert(juzProgressTable).values([
    { studentId: student2.id, juzNumber: 1, status: "memorized", pct: "100", memorizedAt: daysAgo(5) },
    ...Array.from({ length: 29 }, (_, i) => ({ studentId: student2.id, juzNumber: i + 2, status: "not_started" as const, pct: "0" })),
  ]);

  console.log("✅ Evaluations, memorization progress created");

  // ── Notifications ─────────────────────────────────────────────────────────
  await db.insert(notificationsTable).values([
    { userId: student1.id, type: "evaluation", title: "تقييم جديد", body: "الشيخ أحمد أضاف تقييمًا لجلسة اليوم. أداء ممتاز." },
    { userId: student1.id, type: "homework", title: "واجب جديد", body: "تم تعيين واجب: حفظ البقرة (٢٦٠–٢٧٥). الموعد خلال ٥ أيام." },
    { userId: student2.id, type: "session", title: "تذكير بالجلسة", body: "جلستك مع الأستاذة منى غداً الساعة ٤:٠٠ م." },
    { userId: parent1.id, type: "evaluation", title: "تقييم جديد لمحمد", body: "الشيخ أحمد قدم تقييمًا لجلسة محمد. أداء ممتاز." },
    { userId: parent1.id, type: "homework", title: "واجب جديد لآية", body: "تم تعيين واجب جديد لآية. ينتهي خلال ٣ أيام." },
    { userId: teacher1.id, type: "info", title: "مراجعة الواجب", body: "لديك واجب من محمد بانتظار المراجعة." },
  ]);

  console.log("✅ Notifications created");
  console.log("\n🎉 Seed complete!\n");
  console.log("Test accounts:");
  console.log("  Admin:    admin@akfeen.com / Admin@1234");
  console.log("  Teacher:  teacher@test.com / Test@1234");
  console.log("  Teacher2: teacher2@test.com / Test@1234");
  console.log("  Student:  student@test.com / Test@1234");
  console.log("  Student2: student2@test.com / Test@1234");
  console.log("  Parent:   parent@test.com / Test@1234");

  await pool.end();
}

main().catch(err => { console.error("❌ Seed failed:", err); process.exit(1); });
