import crypto from "node:crypto";
import { ServerResponse, type IncomingMessage, type Server } from "node:http";
import type { Duplex } from "node:stream";
import type { Request, Response } from "express";
import { WebSocketServer, WebSocket } from "ws";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import { sessionsTable, usersTable } from "@workspace/db/schema";
import { isOriginAllowed, sessionMiddleware } from "../app";
import {
  parsePositiveInt,
  registerSocketRevoker,
  registerRoomCloser,
} from "../lib/helpers";
import { teachingResourcesTable } from "@workspace/db/schema";
import { logger } from "../lib/logger";

const WS_PATH = "/api/ws/classroom";
const MAX_PEERS_PER_ROOM = 10;
const MAX_CONNECTIONS_PER_USER_PER_ROOM = 2;
const HEARTBEAT_INTERVAL_MS = 30_000;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const CHAT_WINDOW_MS = 10_000;
const MAX_CHAT_PER_WINDOW = 20;
const UPGRADE_WINDOW_MS = 60_000;
const MAX_UPGRADES_PER_IP = 40;
const MAX_MUSHAF_MARKS = 300;
const LOCAL_RESOURCE_URL_RE =
  /^\/api\/resources\/file\/res-\d+-\d+-[a-f0-9]{12}\.(pdf|png|jpg|webp)$/;

interface RateBucket {
  timestamps: number[];
}

function allowBucket(bucket: RateBucket, max: number, windowMs: number): boolean {
  const now = Date.now();
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
  if (bucket.timestamps.length >= max) return false;
  bucket.timestamps.push(now);
  return true;
}

interface PublicPeer {
  peerId: string;
  userId: number;
  name: string;
  role: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

interface ClassroomClient extends PublicPeer {
  ws: WebSocket;
  isAlive: boolean;
  chatBucket: RateBucket;
  strokeBucket: RateBucket;
  signalBucket: RateBucket;
  controlBucket: RateBucket;
}

const sdpSchema = z.object({
  type: z.enum(["offer", "answer"]),
  sdp: z.string().min(1).max(60_000),
});

const stageModeSchema = z.enum([
  "video",
  "mushaf",
  "whiteboard",
  "resource",
  "game",
]);

const mushafSyncSchema = z.object({
  surahNumber: z.number().int().min(1).max(114),
  marks: z.record(z.string().max(32), z.enum(["jali", "khafi", "tajweed"])).optional(),
});

const sharedResourceSchema = z
  .object({
    id: z.number().int().positive(),
    title: z.string().max(255),
    fileUrl: z.string().max(500).regex(LOCAL_RESOURCE_URL_RE),
    fileType: z.string().max(30),
  })
  .nullable();

const gameStateSchema = z.object({
  gameType: z.enum([
    "complete_ayah",
    "tajweed_quiz",
    "word_order",
    "makharij_map",
    "memory_match",
  ]),
  questionIndex: z.number().int().min(0).max(50),
  selectedOption: z.number().int().min(0).max(10).nullable().optional(),
  wordOrder: z.array(z.string().max(64)).max(30).optional(),
  revealed: z.boolean().optional(),
  score: z.number().int().min(0).max(1000),
  total: z.number().int().min(0).max(1000),
});

interface RoomInteractiveState {
  stageMode: z.infer<typeof stageModeSchema>;
  mushaf: {
    surahNumber: number;
    marks: Record<string, "jali" | "khafi" | "tajweed">;
  };
  sharedResource: z.infer<typeof sharedResourceSchema>;
  gameState: z.infer<typeof gameStateSchema>;
}

const clientMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("offer"),
    targetPeerId: z.string().min(1).max(100),
    sdp: sdpSchema.refine((s) => s.type === "offer"),
  }),
  z.object({
    type: z.literal("answer"),
    targetPeerId: z.string().min(1).max(100),
    sdp: sdpSchema.refine((s) => s.type === "answer"),
  }),
  z.object({
    type: z.literal("ice-candidate"),
    targetPeerId: z.string().min(1).max(100),
    candidate: z.object({
      candidate: z.string().max(4096),
      sdpMid: z.string().max(256).nullable().optional(),
      sdpMLineIndex: z.number().int().min(0).max(100).nullable().optional(),
      usernameFragment: z.string().max(256).nullable().optional(),
    }),
  }),
  z.object({
    type: z.literal("media-state"),
    audioEnabled: z.boolean().optional(),
    videoEnabled: z.boolean().optional(),
    screenSharing: z.boolean().optional(),
    handRaised: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("chat"),
    text: z.string().trim().min(1).max(1000),
  }),
  z.object({
    type: z.literal("stage-mode"),
    mode: stageModeSchema,
  }),
  z.object({
    type: z.literal("mushaf-sync"),
    surahNumber: z.number().int().min(1).max(114),
    marks: z.record(z.string().max(32), z.enum(["jali", "khafi", "tajweed"])).optional(),
  }),
  z.object({
    type: z.literal("whiteboard-stroke"),
    fromX: z.number().min(0).max(1),
    fromY: z.number().min(0).max(1),
    toX: z.number().min(0).max(1),
    toY: z.number().min(0).max(1),
    color: z.string().max(32),
    width: z.number().min(1).max(24),
  }),
  z.object({
    type: z.literal("whiteboard-clear"),
  }),
  z.object({
    type: z.literal("resource-share"),
    resourceId: z.number().int().positive().nullable().optional(),
    resource: z
      .object({ id: z.number().int().positive() })
      .passthrough()
      .nullable()
      .optional(),
  }),
  z.object({
    type: z.literal("game-state"),
    gameType: z.enum([
      "complete_ayah",
      "tajweed_quiz",
      "word_order",
      "makharij_map",
      "memory_match",
    ]),
    questionIndex: z.number().int().min(0).max(50),
    selectedOption: z.number().int().min(0).max(10).nullable().optional(),
    wordOrder: z.array(z.string().max(64)).max(30).optional(),
    revealed: z.boolean().optional(),
    score: z.number().int().min(0).max(1000),
    total: z.number().int().min(0).max(1000),
  }),
  z.object({
    type: z.literal("ping"),
  }),
]);

function toPublicPeer(c: ClassroomClient): PublicPeer {
  return {
    peerId: c.peerId,
    userId: c.userId,
    name: c.name,
    role: c.role,
    audioEnabled: c.audioEnabled,
    videoEnabled: c.videoEnabled,
    screenSharing: c.screenSharing,
    handRaised: c.handRaised,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function rejectUpgrade(
  socket: Duplex,
  statusCode: number,
  reason: string,
): void {
  if (socket.destroyed) return;
  const body = JSON.stringify({ error: reason });
  socket.write(
    `HTTP/1.1 ${statusCode} ${statusText(statusCode)}\r\n` +
      `Content-Type: application/json; charset=utf-8\r\n` +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      `Connection: close\r\n\r\n` +
      body,
  );
  socket.destroy();
}

function statusText(code: number): string {
  switch (code) {
    case 400:
      return "Bad Request";
    case 401:
      return "Unauthorized";
    case 403:
      return "Forbidden";
    case 404:
      return "Not Found";
    case 429:
      return "Too Many Requests";
    default:
      return "Internal Server Error";
  }
}

function loadSession(req: IncomingMessage): Promise<void> {
  return new Promise((resolve, reject) => {
    const dummyRes = new ServerResponse(req) as unknown as Response;
    sessionMiddleware(req as Request, dummyRes, (err?: unknown) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}

export function attachClassroomSignaling(server: Server): () => void {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  const rooms = new Map<number, Map<string, ClassroomClient>>();
  const roomStates = new Map<number, RoomInteractiveState>();
  const upgradeBuckets = new Map<string, RateBucket>();

  const disconnectUserSockets = (userId: number) => {
    for (const [roomId, room] of rooms.entries()) {
      for (const client of Array.from(room.values())) {
        if (client.userId === userId) {
          sendJson(client.ws, {
            type: "error",
            message: "تم إنهاء جلستك، يرجى إعادة تسجيل الدخول",
          });
          try {
            client.ws.close(4001, "Session revoked");
          } catch {
            client.ws.terminate();
          }
          removeClient(roomId, client.peerId);
        }
      }
    }
  };

  const closeSessionRoom = (sessionId: number) => {
    const room = rooms.get(sessionId);
    if (!room) return;
    for (const client of Array.from(room.values())) {
      sendJson(client.ws, {
        type: "error",
        message: "تم إلغاء هذه الجلسة",
      });
      try {
        client.ws.close(4003, "Session cancelled");
      } catch {
        client.ws.terminate();
      }
    }
    rooms.delete(sessionId);
    roomStates.delete(sessionId);
  };

  registerSocketRevoker(disconnectUserSockets);
  registerRoomCloser(closeSessionRoom);

  const getOrCreateRoomState = (roomId: number): RoomInteractiveState => {
    let st = roomStates.get(roomId);
    if (!st) {
      st = {
        stageMode: "video",
        mushaf: { surahNumber: 1, marks: {} },
        sharedResource: null,
        gameState: {
          gameType: "complete_ayah",
          questionIndex: 0,
          selectedOption: null,
          wordOrder: [],
          revealed: false,
          score: 0,
          total: 0,
        },
      };
      roomStates.set(roomId, st);
    }
    return st;
  };

  const broadcast = (
    roomId: number,
    payload: unknown,
    excludePeerId?: string,
  ) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const serialized = JSON.stringify(payload);
    for (const peer of room.values()) {
      if (excludePeerId && peer.peerId === excludePeerId) continue;
      if (peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(serialized);
      }
    }
  };

  const removeClient = (roomId: number, peerId: string) => {
    const room = rooms.get(roomId);
    if (!room) return;
    if (!room.delete(peerId)) return;
    if (room.size === 0) {
      rooms.delete(roomId);
      roomStates.delete(roomId);
      return;
    }
    broadcast(roomId, { type: "peer-left", peerId });
  };

  const heartbeat = setInterval(() => {
    for (const [roomId, room] of rooms.entries()) {
      for (const client of Array.from(room.values())) {
        if (!client.isAlive) {
          client.ws.terminate();
          removeClient(roomId, client.peerId);
          continue;
        }
        client.isAlive = false;
        try {
          client.ws.ping();
        } catch {
          client.ws.terminate();
          removeClient(roomId, client.peerId);
        }
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref?.();

  const onUpgrade = async (
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => {
    let url: URL;
    try {
      url = new URL(req.url ?? "", "http://localhost");
    } catch {
      rejectUpgrade(socket, 400, "رابط غير صالح");
      return;
    }

    if (url.pathname !== WS_PATH) {
      return;
    }

    const origin = req.headers.origin;
    if (typeof origin === "string" && !isOriginAllowed(origin)) {
      rejectUpgrade(socket, 403, "طلب غير مصرح به (Origin)");
      return;
    }

    const remoteIp =
      (req.socket?.remoteAddress ?? "unknown").slice(0, 64);
    let ipBucket = upgradeBuckets.get(remoteIp);
    if (!ipBucket) {
      ipBucket = { timestamps: [] };
      upgradeBuckets.set(remoteIp, ipBucket);
    }
    if (!allowBucket(ipBucket, MAX_UPGRADES_PER_IP, UPGRADE_WINDOW_MS)) {
      rejectUpgrade(socket, 429, "تم تجاوز الحد المسموح لمحاولات الاتصال بالقاعة");
      return;
    }

    const sessionId = parsePositiveInt(url.searchParams.get("sessionId"));
    if (!sessionId) {
      rejectUpgrade(socket, 400, "معرف الجلسة غير صالح");
      return;
    }

    try {
      await loadSession(req);
      const expressReq = req as Request;
      const userId = expressReq.session?.userId;
      if (!userId) {
        rejectUpgrade(socket, 401, "يجب تسجيل الدخول أولاً");
        return;
      }

      const [user] = await db
        .select({
          id: usersTable.id,
          name: usersTable.name,
          role: usersTable.role,
          isActive: usersTable.isActive,
          deletedAt: usersTable.deletedAt,
        })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);

      if (!user || !user.isActive || user.deletedAt !== null) {
        rejectUpgrade(socket, 401, "الحساب غير نشط أو الجلسة منتهية");
        return;
      }

      const [sessionRecord] = await db
        .select({
          id: sessionsTable.id,
          studentId: sessionsTable.studentId,
          teacherId: sessionsTable.teacherId,
          status: sessionsTable.status,
        })
        .from(sessionsTable)
        .where(eq(sessionsTable.id, sessionId))
        .limit(1);

      if (!sessionRecord) {
        rejectUpgrade(socket, 404, "الجلسة غير موجودة");
        return;
      }

      if (sessionRecord.status === "cancelled") {
        rejectUpgrade(socket, 400, "هذه الجلسة ملغاة ولا يمكن الدخول إليها");
        return;
      }

      const isAdmin = user.role === "admin";
      const isParticipant =
        (user.role === "student" && sessionRecord.studentId === user.id) ||
        (user.role === "teacher" && sessionRecord.teacherId === user.id);

      if (!isAdmin && !isParticipant) {
        rejectUpgrade(socket, 403, "غير مصرح بدخول هذه القاعة");
        return;
      }

      const existingRoom = rooms.get(sessionId);
      if (existingRoom) {
        // Evict oldest duplicate sockets for the same user so one user cannot exhaust MAX_PEERS_PER_ROOM
        const sameUserPeers = Array.from(existingRoom.values()).filter(
          (p) => p.userId === user.id,
        );
        while (sameUserPeers.length >= MAX_CONNECTIONS_PER_USER_PER_ROOM) {
          const oldest = sameUserPeers.shift();
          if (oldest) {
            try {
              oldest.ws.close(4000, "Replaced by newer connection");
            } catch {
              oldest.ws.terminate();
            }
            removeClient(sessionId, oldest.peerId);
          }
        }
        if (existingRoom.size >= MAX_PEERS_PER_ROOM) {
          rejectUpgrade(socket, 429, "القاعة ممتلئة حالياً");
          return;
        }
      }

      if (socket.destroyed) return;

      wss.handleUpgrade(req, socket, head, (ws) => {
        const peerId = crypto.randomUUID();
        const client: ClassroomClient = {
          peerId,
          userId: user.id,
          name: user.name || "مشارك",
          role: user.role,
          audioEnabled: true,
          videoEnabled: true,
          screenSharing: false,
          handRaised: false,
          ws,
          isAlive: true,
          chatBucket: { timestamps: [] },
          strokeBucket: { timestamps: [] },
          signalBucket: { timestamps: [] },
          controlBucket: { timestamps: [] },
        };

        let room = rooms.get(sessionId);
        if (!room) {
          room = new Map();
          rooms.set(sessionId, room);
        }

        const existingPeers = Array.from(room.values()).map(toPublicPeer);
        room.set(peerId, client);

        logger.info(
          { sessionId, userId: user.id, role: user.role, peerId, peers: room.size },
          "Classroom WebSocket connected",
        );

        sendJson(ws, {
          type: "room-state",
          self: toPublicPeer(client),
          peers: existingPeers,
          roomState: getOrCreateRoomState(sessionId),
        });

        broadcast(
          sessionId,
          { type: "peer-joined", peer: toPublicPeer(client) },
          peerId,
        );

        ws.on("pong", () => {
          client.isAlive = true;
        });

        ws.on("message", (raw) => {
          client.isAlive = true;
          let json: unknown;
          try {
            json = JSON.parse(raw.toString());
          } catch {
            sendJson(ws, { type: "error", message: "تنسيق الرسالة غير صالح" });
            return;
          }

          const parsed = clientMessageSchema.safeParse(json);
          if (!parsed.success) {
            sendJson(ws, { type: "error", message: "بيانات الرسالة غير مكتملة" });
            return;
          }

          const msg = parsed.data;
          const activeRoom = rooms.get(sessionId);
          if (!activeRoom || !activeRoom.has(peerId)) return;

          const isStaff = client.role === "teacher" || client.role === "admin";

          switch (msg.type) {
            case "offer": {
              if (!allowBucket(client.signalBucket, 60, 10_000)) return;
              const target = activeRoom.get(msg.targetPeerId);
              if (!target) return;
              sendJson(target.ws, {
                type: "offer",
                fromPeerId: peerId,
                fromUser: {
                  userId: client.userId,
                  name: client.name,
                  role: client.role,
                },
                sdp: msg.sdp,
              });
              break;
            }
            case "answer": {
              if (!allowBucket(client.signalBucket, 60, 10_000)) return;
              const target = activeRoom.get(msg.targetPeerId);
              if (!target) return;
              sendJson(target.ws, {
                type: "answer",
                fromPeerId: peerId,
                sdp: msg.sdp,
              });
              break;
            }
            case "ice-candidate": {
              if (!allowBucket(client.signalBucket, 120, 10_000)) return;
              const target = activeRoom.get(msg.targetPeerId);
              if (!target) return;
              sendJson(target.ws, {
                type: "ice-candidate",
                fromPeerId: peerId,
                candidate: msg.candidate,
              });
              break;
            }
            case "media-state": {
              if (!allowBucket(client.controlBucket, 40, 10_000)) return;
              if (typeof msg.audioEnabled === "boolean") {
                client.audioEnabled = msg.audioEnabled;
              }
              if (typeof msg.videoEnabled === "boolean") {
                client.videoEnabled = msg.videoEnabled;
              }
              if (typeof msg.screenSharing === "boolean") {
                client.screenSharing = msg.screenSharing;
              }
              if (typeof msg.handRaised === "boolean") {
                client.handRaised = msg.handRaised;
              }
              broadcast(
                sessionId,
                {
                  type: "peer-media-state",
                  peerId,
                  audioEnabled: client.audioEnabled,
                  videoEnabled: client.videoEnabled,
                  screenSharing: client.screenSharing,
                  handRaised: client.handRaised,
                },
                peerId,
              );
              break;
            }
            case "chat": {
              if (!allowBucket(client.chatBucket, MAX_CHAT_PER_WINDOW, CHAT_WINDOW_MS)) {
                sendJson(ws, {
                  type: "error",
                  message: "تم إرسال رسائل كثيرة بسرعة، انتظر قليلاً",
                });
                return;
              }
              broadcast(sessionId, {
                type: "chat",
                id: crypto.randomUUID(),
                fromPeerId: peerId,
                userId: client.userId,
                name: client.name,
                role: client.role,
                text: msg.text,
                timestamp: new Date().toISOString(),
              });
              break;
            }
            case "stage-mode": {
              if (!isStaff) {
                sendJson(ws, { type: "error", message: "التحكم في منصة العرض متاح للمعلم فقط" });
                return;
              }
              if (!allowBucket(client.controlBucket, 30, 10_000)) return;
              const st = getOrCreateRoomState(sessionId);
              st.stageMode = msg.mode;
              broadcast(sessionId, { type: "stage-mode", mode: msg.mode, fromPeerId: peerId });
              break;
            }
            case "mushaf-sync": {
              if (!isStaff) {
                sendJson(ws, { type: "error", message: "تعديل المصحف التفاعلي متاح للمعلم فقط" });
                return;
              }
              if (!allowBucket(client.controlBucket, 30, 10_000)) return;
              const incomingMarks = msg.marks ?? {};
              if (Object.keys(incomingMarks).length > MAX_MUSHAF_MARKS) {
                sendJson(ws, { type: "error", message: "تم تجاوز الحد الأقصى للعلامات" });
                return;
              }
              const st = getOrCreateRoomState(sessionId);
              const validated = mushafSyncSchema.parse({
                surahNumber: msg.surahNumber,
                marks: msg.marks ?? st.mushaf.marks,
              });
              st.mushaf = {
                surahNumber: validated.surahNumber,
                marks: validated.marks ?? {},
              };
              broadcast(sessionId, {
                type: "mushaf-sync",
                surahNumber: st.mushaf.surahNumber,
                marks: st.mushaf.marks,
                fromPeerId: peerId,
              });
              break;
            }
            case "whiteboard-stroke": {
              if (!allowBucket(client.strokeBucket, 120, 5_000)) return;
              broadcast(
                sessionId,
                {
                  type: "whiteboard-stroke",
                  fromX: msg.fromX,
                  fromY: msg.fromY,
                  toX: msg.toX,
                  toY: msg.toY,
                  color: msg.color,
                  width: msg.width,
                  fromPeerId: peerId,
                },
                peerId,
              );
              break;
            }
            case "whiteboard-clear": {
              if (!isStaff) {
                sendJson(ws, { type: "error", message: "مسح السبورة متاح للمعلم فقط" });
                return;
              }
              if (!allowBucket(client.controlBucket, 20, 10_000)) return;
              broadcast(sessionId, { type: "whiteboard-clear", fromPeerId: peerId }, peerId);
              break;
            }
            case "resource-share": {
              if (!isStaff) {
                sendJson(ws, { type: "error", message: "مشاركة الكتب والملفات متاحة للمعلم فقط" });
                return;
              }
              if (!allowBucket(client.controlBucket, 20, 10_000)) return;
              const requestedId =
                msg.resourceId !== undefined
                  ? msg.resourceId
                  : msg.resource === null
                    ? null
                    : (msg.resource?.id ?? null);

              const st = getOrCreateRoomState(sessionId);
              if (requestedId === null) {
                st.sharedResource = null;
                broadcast(sessionId, {
                  type: "resource-share",
                  resource: null,
                  fromPeerId: peerId,
                });
                return;
              }

              void (async () => {
                try {
                  const [row] = await db
                    .select({
                      id: teachingResourcesTable.id,
                      title: teachingResourcesTable.title,
                      fileUrl: teachingResourcesTable.fileUrl,
                      fileType: teachingResourcesTable.fileType,
                    })
                    .from(teachingResourcesTable)
                    .where(eq(teachingResourcesTable.id, requestedId))
                    .limit(1);

                  if (!row || !LOCAL_RESOURCE_URL_RE.test(row.fileUrl)) {
                    sendJson(ws, { type: "error", message: "المصدر المطلوب غير متاح أو غير صالح للمشاركة" });
                    return;
                  }

                  st.sharedResource = row;
                  st.stageMode = "resource";
                  broadcast(sessionId, {
                    type: "resource-share",
                    resource: row,
                    fromPeerId: peerId,
                  });
                } catch (err) {
                  logger.error({ err, sessionId, requestedId }, "Failed to resolve shared resource");
                  sendJson(ws, { type: "error", message: "تعذر مشاركة الملف" });
                }
              })();
              break;
            }
            case "game-state": {
              if (!allowBucket(client.controlBucket, 30, 10_000)) return;
              const st = getOrCreateRoomState(sessionId);
              st.gameState = gameStateSchema.parse({
                gameType: msg.gameType,
                questionIndex: msg.questionIndex,
                selectedOption: msg.selectedOption ?? null,
                wordOrder: msg.wordOrder ?? [],
                revealed: Boolean(msg.revealed),
                score: msg.score,
                total: msg.total,
              });
              broadcast(sessionId, {
                type: "game-state",
                ...st.gameState,
                fromPeerId: peerId,
              });
              break;
            }
            case "ping": {
              sendJson(ws, { type: "pong" });
              break;
            }
          }
        });

        const handleDisconnect = () => {
          removeClient(sessionId, peerId);
          logger.info({ sessionId, peerId }, "Classroom WebSocket disconnected");
        };

        ws.on("close", handleDisconnect);
        ws.on("error", (err) => {
          logger.warn({ err, sessionId, peerId }, "Classroom WebSocket error");
          removeClient(sessionId, peerId);
        });
      });
    } catch (err) {
      logger.error({ err, sessionId }, "Error upgrading classroom WebSocket");
      rejectUpgrade(socket, 500, "تعذر تهيئة اتصال القاعة");
    }
  };

  server.on("upgrade", (req, socket, head) => {
    void onUpgrade(req, socket, head);
  });

  return () => {
    clearInterval(heartbeat);
    for (const room of rooms.values()) {
      for (const client of room.values()) {
        try {
          client.ws.close(1001, "Server shutting down");
        } catch {
          client.ws.terminate();
        }
      }
    }
    rooms.clear();
    roomStates.clear();
    wss.close();
  };
}
