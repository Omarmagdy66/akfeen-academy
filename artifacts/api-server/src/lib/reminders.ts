import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@workspace/db";
import { notificationsTable, sessionsTable } from "@workspace/db/schema";
import { logger } from "./logger";
import { emitUserNotifications } from "./pushBus";
import {
  ensureDefaultAutomationRules,
  processScheduledCampaigns,
  runAllEnabledAutomations,
} from "./campaigns";

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const AUTOMATION_INTERVAL_MS = 30 * 60 * 1000;

async function checkUpcomingSessions(): Promise<void> {
  const now = new Date();
  const soon = new Date(now.getTime() + 35 * 60 * 1000);

  const upcoming = await db
    .select({
      id: sessionsTable.id,
      studentId: sessionsTable.studentId,
      teacherId: sessionsTable.teacherId,
      surah: sessionsTable.surah,
      scheduledAt: sessionsTable.scheduledAt,
    })
    .from(sessionsTable)
    .where(
      and(
        eq(sessionsTable.status, "scheduled"),
        gte(sessionsTable.scheduledAt, now),
        lte(sessionsTable.scheduledAt, soon),
      ),
    );

  for (const s of upcoming) {
    const [already] = await db
      .select({ id: notificationsTable.id })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.type, "session_reminder"),
          eq(notificationsTable.relatedId, s.id),
          eq(notificationsTable.userId, s.studentId),
        ),
      )
      .limit(1);

    if (already) continue;

    const minsLeft = Math.max(
      1,
      Math.round((new Date(s.scheduledAt).getTime() - Date.now()) / 60000),
    );
    const label = s.surah ?? "حلقة القرآن الكريم";
    const inserted = await db
      .insert(notificationsTable)
      .values([
        {
          userId: s.studentId,
          type: "session_reminder",
          title: `تذكير: جلستك تبدأ خلال ${minsLeft} دقيقة`,
          body: `موعد «${label}» اقترب. يمكنك الدخول مباشرة من لوحة التحكم.`,
          relatedId: s.id,
        },
        {
          userId: s.teacherId,
          type: "session_reminder",
          title: `تذكير: لديك جلسة خلال ${minsLeft} دقيقة`,
          body: `موعد «${label}» اقترب. القاعة المباشرة جاهزة.`,
          relatedId: s.id,
        },
      ])
      .returning();
    emitUserNotifications(inserted);
  }
}

export function startSessionReminderWorker(): () => void {
  ensureDefaultAutomationRules().catch((err) => {
    logger.warn({ err }, "Failed to seed default automation rules");
  });

  const timer = setInterval(() => {
    checkUpcomingSessions().catch((err) => {
      logger.warn({ err }, "Session reminder check failed");
    });
    processScheduledCampaigns().catch((err) => {
      logger.warn({ err }, "Scheduled campaign check failed");
    });
  }, CHECK_INTERVAL_MS);
  timer.unref?.();

  const autoTimer = setInterval(() => {
    runAllEnabledAutomations().catch((err) => {
      logger.warn({ err }, "Automation rules run failed");
    });
  }, AUTOMATION_INTERVAL_MS);
  autoTimer.unref?.();

  return () => {
    clearInterval(timer);
    clearInterval(autoTimer);
  };
}
