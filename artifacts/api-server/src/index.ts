import app, { ensureSessionTable } from "./app";
import { pool } from "@workspace/db";
import { logger } from "./lib/logger";
import { attachClassroomSignaling } from "./ws/classroomSignaling";
import { startSessionReminderWorker } from "./lib/reminders";

const rawPort = process.env["PORT"] ?? "5000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

await ensureSessionTable();

const server = app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});

const closeClassroomSignaling = attachClassroomSignaling(server);
const stopReminders = startSessionReminderWorker();

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down server");
  stopReminders();
  closeClassroomSignaling();
  server.close(async () => {
    try {
      await pool.end();
    } catch (err) {
      logger.error({ err }, "Error closing database pool");
    }
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
