import { inArray, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { deviceTokensTable, type Notification } from "@workspace/db/schema";
import { logger } from "./logger";

export type NotificationListener = (notification: Notification) => void;

export const MAX_SSE_LISTENERS_PER_USER = 4;

const listenersByUser = new Map<number, Set<NotificationListener>>();

export function subscribeUserNotifications(
  userId: number,
  listener: NotificationListener,
): (() => void) | null {
  let listeners = listenersByUser.get(userId);
  if (!listeners) {
    listeners = new Set();
    listenersByUser.set(userId, listeners);
  }
  if (listeners.size >= MAX_SSE_LISTENERS_PER_USER) {
    return null;
  }
  listeners.add(listener);

  return () => {
    const current = listenersByUser.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      listenersByUser.delete(userId);
    }
  };
}

function getFcmConfig(): { projectId: string; accessToken: string } | null {
  const projectId = process.env.FCM_PROJECT_ID?.trim();
  const accessToken = process.env.FCM_ACCESS_TOKEN?.trim();
  if (!projectId || !accessToken) return null;
  return { projectId, accessToken };
}

function channelForNotification(n: Notification): string {
  if (n.priority === "urgent" || n.type === "session_reminder") {
    return "akfeen_urgent";
  }
  if (n.type === "discount" || n.type === "campaign" || n.couponCode) {
    return "akfeen_campaigns";
  }
  return "akfeen_general";
}

async function sendFcmForNotifications(
  notifications: Notification[],
  projectId: string,
  accessToken: string,
): Promise<void> {
  const userIds = Array.from(new Set(notifications.map((n) => n.userId)));
  if (userIds.length === 0) return;

  const tokens = await db
    .select({
      token: deviceTokensTable.token,
      userId: deviceTokensTable.userId,
    })
    .from(deviceTokensTable)
    .where(inArray(deviceTokensTable.userId, userIds));

  if (tokens.length === 0) return;

  const tokensByUser = new Map<number, string[]>();
  for (const row of tokens) {
    const arr = tokensByUser.get(row.userId) ?? [];
    arr.push(row.token);
    tokensByUser.set(row.userId, arr);
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`;

  for (const n of notifications) {
    const userTokens = tokensByUser.get(n.userId);
    if (!userTokens || userTokens.length === 0) continue;

    const channelId = channelForNotification(n);
    for (const token of userTokens) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: n.title,
                body: n.body,
              },
              android: {
                priority:
                  n.priority === "urgent" || n.priority === "high"
                    ? "HIGH"
                    : "NORMAL",
                notification: {
                  channel_id: channelId,
                },
              },
              data: {
                notificationId: String(n.id),
                type: n.type,
                priority: n.priority,
                actionUrl: n.actionUrl ?? "",
                couponCode: n.couponCode ?? "",
              },
            },
          }),
        });

        if (res.status === 404) {
          await db
            .delete(deviceTokensTable)
            .where(eq(deviceTokensTable.token, token));
        } else if (!res.ok) {
          const text = await res.text().catch(() => "");
          if (text.includes("UNREGISTERED")) {
            await db
              .delete(deviceTokensTable)
              .where(eq(deviceTokensTable.token, token));
          } else {
            logger.warn(
              { status: res.status, userId: n.userId },
              "FCM send failed",
            );
          }
        }
      } catch (err) {
        logger.warn({ err, userId: n.userId }, "FCM request error");
      }
    }
  }
}

export function emitUserNotifications(notifications: Notification[]): void {
  if (notifications.length === 0) return;

  for (const n of notifications) {
    const listeners = listenersByUser.get(n.userId);
    if (!listeners || listeners.size === 0) continue;
    for (const listener of listeners) {
      try {
        listener(n);
      } catch (err) {
        logger.warn({ err, userId: n.userId }, "SSE notification listener error");
      }
    }
  }

  const fcm = getFcmConfig();
  if (fcm) {
    void sendFcmForNotifications(notifications, fcm.projectId, fcm.accessToken).catch(
      (err) => {
        logger.warn({ err }, "FCM dispatch batch failed");
      },
    );
  }
}
