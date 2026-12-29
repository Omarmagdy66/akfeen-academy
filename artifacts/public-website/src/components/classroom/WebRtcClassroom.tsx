import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  Hand,
  MessageSquare,
  PhoneOff,
  PhoneCall,
  Send,
  Users,
  Wifi,
  WifiOff,
  AlertCircle,
  X,
  BookOpen,
  PenTool,
  Library,
  Gamepad2,
} from "lucide-react";
import type { SessionRoomIceServer } from "@workspace/api-client-react";
import InteractiveMushaf, { type MushafMarks } from "./InteractiveMushaf";
import LiveWhiteboard, { type WhiteboardStroke } from "./LiveWhiteboard";
import ClassroomGames, { type ClassroomGameState } from "./ClassroomGames";

type StageMode = "video" | "mushaf" | "whiteboard" | "resource" | "game";

interface SharedResource {
  id: number;
  title: string;
  fileUrl: string;
  fileType: string;
}

interface PeerInfo {
  peerId: string;
  userId: number;
  name: string;
  role: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

interface ChatMessage {
  id: string;
  fromPeerId: string;
  userId: number;
  name: string;
  role: string;
  text: string;
  timestamp: string;
}

interface WebRtcClassroomProps {
  sessionId: number;
  wsPath: string;
  iceServers: SessionRoomIceServer[];
  displayName: string;
  role: string;
  surah?: string | null;
  teacherName?: string | null;
  studentName?: string | null;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      "stun:stun.l.google.com:19302",
      "stun:stun1.l.google.com:19302",
    ],
  },
];

const roleLabelAr: Record<string, string> = {
  teacher: "المعلم",
  student: "الطالب",
  admin: "الإدارة",
  parent: "ولي الأمر",
};

const LOCAL_RESOURCE_URL_RE =
  /^\/api\/resources\/file\/res-\d+-\d+-[a-f0-9]{12}\.(pdf|png|jpg|webp)$/;
const MAX_WB_STROKES = 2000;

function RemoteVideoTile({
  peer,
  stream,
  compact = false,
}: {
  peer: PeerInfo;
  stream?: MediaStream;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream ?? null;
    if (stream) {
      void el.play().catch(() => {
        /* browser autoplay fallback handled by user interaction */
      });
    }
  }, [stream]);

  const hasLiveVideo =
    stream &&
    stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled);
  const showVideo = Boolean(hasLiveVideo && (peer.videoEnabled || peer.screenSharing));

  return (
    <div
      className={`relative overflow-hidden bg-[#0D2317] border border-[#C9A84C]/25 shadow-xl flex items-center justify-center ${
        compact ? "h-full min-h-0 rounded-xl" : "min-h-[200px] sm:min-h-[240px] rounded-2xl"
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`w-full h-full object-cover ${
          peer.screenSharing ? "object-contain bg-black" : ""
        } ${showVideo ? "opacity-100" : "opacity-0 absolute inset-0 pointer-events-none"}`}
      />

      {!showVideo && (
        <div className={`flex flex-col items-center justify-center text-center ${compact ? "gap-1 p-2" : "gap-3 p-6"}`}>
          <div
            className={`rounded-full bg-gradient-to-br from-[#C9A84C]/30 to-[#162F20] border-2 border-[#C9A84C]/40 flex items-center justify-center font-bold text-[#E2C06E] ${
              compact ? "w-10 h-10 text-sm" : "w-16 h-16 sm:w-20 sm:h-20 text-2xl"
            }`}
          >
            {peer.name.trim().charAt(0) || "م"}
          </div>
          {!compact && (
            <div>
              <p className="text-sm font-bold text-[#F0E6D3]">{peer.name}</p>
              <p className="text-[11px] text-[#C8B89A]/70 mt-0.5">
                {peer.videoEnabled ? "جارٍ توصيل الفيديو..." : "الكاميرا مغلقة"}
              </p>
            </div>
          )}
        </div>
      )}

      {peer.handRaised && (
        <div
          className={`absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#C9A84C] text-[#0B1F14] font-bold shadow-lg animate-bounce ${
            compact ? "px-1.5 py-0.5 text-[9px]" : "px-3 py-1 text-xs"
          }`}
        >
          <Hand className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} /> {!compact && "يرفع يده"}
        </div>
      )}

      {peer.screenSharing && !compact && (
        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-[11px] font-bold backdrop-blur-sm">
          <MonitorUp className="w-3.5 h-3.5" /> مشاركة شاشة
        </div>
      )}

      <div
        className={`absolute right-1.5 left-1.5 flex items-center justify-between gap-1.5 pointer-events-none ${
          compact ? "bottom-1.5" : "bottom-3 right-3 left-3"
        }`}
      >
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg bg-[#070F0A]/75 backdrop-blur-md border border-[#C9A84C]/20 min-w-0 ${
            compact ? "px-1.5 py-0.5 text-[10px]" : "px-3 py-1.5 rounded-xl"
          }`}
        >
          <span className={`font-bold text-[#F0E6D3] truncate ${compact ? "text-[10px]" : "text-xs"}`}>
            {peer.name}
          </span>
          {!compact && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C9A84C]/20 text-[#E2C06E] font-bold shrink-0">
              {roleLabelAr[peer.role] ?? peer.role}
            </span>
          )}
        </div>
        <div
          className={`rounded-lg backdrop-blur-md border shrink-0 ${
            compact ? "p-1" : "p-1.5"
          } ${
            peer.audioEnabled
              ? "bg-emerald-500/20 border-emerald-400/30 text-emerald-300"
              : "bg-red-500/25 border-red-400/40 text-red-300"
          }`}
        >
          {peer.audioEnabled ? (
            <Mic className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
          ) : (
            <MicOff className={compact ? "w-2.5 h-2.5" : "w-3.5 h-3.5"} />
          )}
        </div>
      </div>
    </div>
  );
}

export default function WebRtcClassroom({
  sessionId,
  wsPath,
  iceServers,
  displayName,
  role,
  surah,
  teacherName,
  studentName,
}: WebRtcClassroomProps) {
  const [joined, setJoined] = useState(false);
  const [wsStatus, setWsStatus] = useState<
    "idle" | "connecting" | "connected" | "reconnecting" | "disconnected"
  >("idle");
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [hasVideoTrack, setHasVideoTrack] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  const [selfPeerId, setSelfPeerId] = useState<string | null>(null);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatInput, setChatInput] = useState("");

  // Interactive classroom tools synced over WebSocket
  const isStaff = role === "teacher" || role === "admin";
  const [stageMode, setStageMode] = useState<StageMode>("video");
  const [mushafSurah, setMushafSurah] = useState(1);
  const [mushafMarks, setMushafMarks] = useState<MushafMarks>({});
  const [wbStrokes, setWbStrokes] = useState<WhiteboardStroke[]>([]);
  const [resourcesList, setResourcesList] = useState<SharedResource[]>([]);
  const [sharedResource, setSharedResource] = useState<SharedResource | null>(null);
  const [gameState, setGameState] = useState<ClassroomGameState>({
    gameType: "complete_ayah",
    questionIndex: 0,
    selectedOption: null,
    wordOrder: [],
    revealed: false,
    score: 0,
    total: 0,
  });

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const selfPeerIdRef = useRef<string | null>(null);
  const manualLeaveRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const chatOpenRef = useRef(chatOpen);
  const mediaStateRef = useRef({
    audioEnabled: true,
    videoEnabled: true,
    screenSharing: false,
    handRaised: false,
  });

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (chatOpen) {
      setUnreadCount(0);
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatOpen]);

  useEffect(() => {
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, chatOpen]);

  useEffect(() => {
    mediaStateRef.current = {
      audioEnabled,
      videoEnabled,
      screenSharing,
      handRaised,
    };
  }, [audioEnabled, videoEnabled, screenSharing, handRaised]);

  const attachLocalPreview = useCallback(() => {
    const stream = localStreamRef.current;
    const screenTrack = screenTrackRef.current;
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = stream;
    }
    if (pipVideoRef.current) {
      if (screenTrack && screenTrack.readyState === "live") {
        pipVideoRef.current.srcObject = new MediaStream([screenTrack]);
      } else {
        pipVideoRef.current.srcObject = stream;
      }
    }
  }, []);

  useEffect(() => {
    attachLocalPreview();
  }, [joined, screenSharing, videoEnabled, hasVideoTrack, stageMode, attachLocalPreview]);

  const loadResources = useCallback(() => {
    if (!isStaff) return;
    fetch("/api/resources", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { resources: [] }))
      .then((d: { resources?: SharedResource[] }) => {
        if (Array.isArray(d.resources)) setResourcesList(d.resources);
      })
      .catch(() => undefined);
  }, [isStaff]);

  useEffect(() => {
    if (!joined || !isStaff) return;
    loadResources();
  }, [joined, isStaff, loadResources]);

  const initLocalMedia = useCallback(async () => {
    if (localStreamRef.current) return localStreamRef.current;
    setMediaNotice(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setHasAudioTrack(false);
      setHasVideoTrack(false);
      setAudioEnabled(false);
      setVideoEnabled(false);
      setMediaNotice(
        "المتصفح لا يدعم الوصول المباشر للكاميرا والميكروفون على هذا الرابط — ستنضم في وضع الاستماع والدردشة.",
      );
      return null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      localStreamRef.current = stream;
      const a = stream.getAudioTracks().length > 0;
      const v = stream.getVideoTracks().length > 0;
      setHasAudioTrack(a);
      setHasVideoTrack(v);
      setAudioEnabled(a);
      setVideoEnabled(v);
      attachLocalPreview();
      return stream;
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        localStreamRef.current = audioOnly;
        setHasAudioTrack(true);
        setHasVideoTrack(false);
        setAudioEnabled(true);
        setVideoEnabled(false);
        setMediaNotice(
          "تم تفعيل الميكروفون فقط (لم يُعثر على كاميرا أو تم رفض إذن الكاميرا).",
        );
        attachLocalPreview();
        return audioOnly;
      } catch {
        setHasAudioTrack(false);
        setHasVideoTrack(false);
        setAudioEnabled(false);
        setVideoEnabled(false);
        setMediaNotice(
          "لم يتم منح إذن الكاميرا/الميكروفون — يمكنك الدخول في وضع الاستماع والمحادثة المباشرة.",
        );
        return null;
      }
    }
  }, [attachLocalPreview]);

  useEffect(() => {
    void initLocalMedia();
    return () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
      for (const pc of pcsRef.current.values()) {
        pc.close();
      }
      pcsRef.current.clear();
      screenTrackRef.current?.stop();
      screenTrackRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, [initLocalMedia]);

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const closePeer = useCallback((peerId: string) => {
    const pc = pcsRef.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pcsRef.current.delete(peerId);
    }
    pendingCandidatesRef.current.delete(peerId);
    setRemoteStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const flushCandidates = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingCandidatesRef.current.get(peerId);
    if (!queued || queued.length === 0) return;
    pendingCandidatesRef.current.delete(peerId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        /* ignore stale candidate */
      }
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(remotePeerId);
      if (existing) return existing;

      const resolvedIce: RTCIceServer[] =
        iceServers && iceServers.length > 0
          ? (iceServers as RTCIceServer[])
          : DEFAULT_ICE_SERVERS;

      const pc = new RTCPeerConnection({ iceServers: resolvedIce });
      pcsRef.current.set(remotePeerId, pc);

      const stream = localStreamRef.current;
      const activeScreen = screenTrackRef.current;

      if (stream) {
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          pc.addTrack(audioTrack, stream);
        }
        const videoTrack =
          activeScreen && activeScreen.readyState === "live"
            ? activeScreen
            : stream.getVideoTracks()[0];
        if (videoTrack) {
          pc.addTrack(videoTrack, stream);
        }
      } else if (activeScreen && activeScreen.readyState === "live") {
        pc.addTrack(activeScreen, new MediaStream([activeScreen]));
      } else {
        // Receive-only fallback when joining without local media devices
        pc.addTransceiver("audio", { direction: "recvonly" });
        pc.addTransceiver("video", { direction: "recvonly" });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: "ice-candidate",
            targetPeerId: remotePeerId,
            candidate: {
              candidate: event.candidate.candidate,
              sdpMid: event.candidate.sdpMid,
              sdpMLineIndex: event.candidate.sdpMLineIndex,
              usernameFragment: event.candidate.usernameFragment,
            },
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        if (remoteStream) {
          setRemoteStreams((prev) => ({
            ...prev,
            [remotePeerId]: remoteStream,
          }));
        } else {
          setRemoteStreams((prev) => {
            const current = prev[remotePeerId] ?? new MediaStream();
            if (!current.getTracks().some((t) => t.id === event.track.id)) {
              current.addTrack(event.track);
            }
            return { ...prev, [remotePeerId]: current };
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          const myId = selfPeerIdRef.current;
          if (myId && myId > remotePeerId) {
            void (async () => {
              try {
                const offer = await pc.createOffer({ iceRestart: true });
                await pc.setLocalDescription(offer);
                if (offer.sdp) {
                  sendWs({
                    type: "offer",
                    targetPeerId: remotePeerId,
                    sdp: { type: "offer", sdp: offer.sdp },
                  });
                }
              } catch {
                /* ignore restart error */
              }
            })();
          }
        }
      };

      return pc;
    },
    [iceServers, sendWs],
  );

  const createAndSendOffer = useCallback(
    async (remotePeerId: string) => {
      try {
        const pc = getOrCreatePeerConnection(remotePeerId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (offer.sdp) {
          sendWs({
            type: "offer",
            targetPeerId: remotePeerId,
            sdp: { type: "offer", sdp: offer.sdp },
          });
        }
      } catch {
        setErrorBanner("تعذر إنشاء اتصال الفيديو مع الطرف الآخر.");
      }
    },
    [getOrCreatePeerConnection, sendWs],
  );

  const closeAllPeers = useCallback(() => {
    for (const peerId of Array.from(pcsRef.current.keys())) {
      closePeer(peerId);
    }
    setPeers([]);
  }, [closePeer]);

  const connectWebSocket = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${window.location.host}${wsPath}`;

    setErrorBanner(null);
    setWsStatus(reconnectAttemptRef.current > 0 ? "reconnecting" : "connecting");

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttemptRef.current = 0;
      setWsStatus("connected");
      sendWs({
        type: "media-state",
        ...mediaStateRef.current,
      });
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      switch (msg.type) {
        case "room-state": {
          const self = msg.self as PeerInfo;
          const existingPeers = (msg.peers as PeerInfo[]) ?? [];
          selfPeerIdRef.current = self.peerId;
          setSelfPeerId(self.peerId);
          setPeers(existingPeers);

          const rs = msg.roomState as
            | {
                stageMode?: StageMode;
                mushaf?: { surahNumber?: number; marks?: MushafMarks };
                sharedResource?: SharedResource | null;
                gameState?: ClassroomGameState;
              }
            | undefined;
          if (rs) {
            if (rs.stageMode) setStageMode(rs.stageMode);
            if (rs.mushaf?.surahNumber) setMushafSurah(rs.mushaf.surahNumber);
            if (rs.mushaf?.marks) setMushafMarks(rs.mushaf.marks);
            if (rs.sharedResource !== undefined) setSharedResource(rs.sharedResource);
            if (rs.gameState) setGameState(rs.gameState);
          }

          for (const peer of existingPeers) {
            if (self.peerId > peer.peerId) {
              void createAndSendOffer(peer.peerId);
            } else {
              getOrCreatePeerConnection(peer.peerId);
            }
          }
          break;
        }
        case "peer-joined": {
          const peer = msg.peer as PeerInfo;
          setPeers((prev) =>
            prev.some((p) => p.peerId === peer.peerId)
              ? prev.map((p) => (p.peerId === peer.peerId ? peer : p))
              : [...prev, peer],
          );
          const myId = selfPeerIdRef.current;
          if (myId && myId > peer.peerId) {
            void createAndSendOffer(peer.peerId);
          } else {
            getOrCreatePeerConnection(peer.peerId);
          }
          break;
        }
        case "peer-left": {
          const peerId = String(msg.peerId ?? "");
          if (!peerId) return;
          closePeer(peerId);
          setPeers((prev) => prev.filter((p) => p.peerId !== peerId));
          break;
        }
        case "offer": {
          const fromPeerId = String(msg.fromPeerId ?? "");
          const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
          if (!fromPeerId || !sdp) return;
          void (async () => {
            try {
              const pc = getOrCreatePeerConnection(fromPeerId);
              await pc.setRemoteDescription(new RTCSessionDescription(sdp));
              await flushCandidates(fromPeerId, pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              if (answer.sdp) {
                sendWs({
                  type: "answer",
                  targetPeerId: fromPeerId,
                  sdp: { type: "answer", sdp: answer.sdp },
                });
              }
            } catch {
              setErrorBanner("تعذر قبول اتصال الفيديو الوارد.");
            }
          })();
          break;
        }
        case "answer": {
          const fromPeerId = String(msg.fromPeerId ?? "");
          const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
          if (!fromPeerId || !sdp) return;
          const pc = pcsRef.current.get(fromPeerId);
          if (!pc) return;
          void (async () => {
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(sdp));
              await flushCandidates(fromPeerId, pc);
            } catch {
              /* ignore invalid state */
            }
          })();
          break;
        }
        case "ice-candidate": {
          const fromPeerId = String(msg.fromPeerId ?? "");
          const candidate = msg.candidate as RTCIceCandidateInit | undefined;
          if (!fromPeerId || !candidate) return;
          const pc = pcsRef.current.get(fromPeerId);
          if (pc && pc.remoteDescription) {
            void pc
              .addIceCandidate(new RTCIceCandidate(candidate))
              .catch(() => undefined);
          } else {
            const list = pendingCandidatesRef.current.get(fromPeerId) ?? [];
            list.push(candidate);
            pendingCandidatesRef.current.set(fromPeerId, list);
          }
          break;
        }
        case "peer-media-state": {
          const peerId = String(msg.peerId ?? "");
          setPeers((prev) =>
            prev.map((p) =>
              p.peerId === peerId
                ? {
                    ...p,
                    audioEnabled: Boolean(msg.audioEnabled),
                    videoEnabled: Boolean(msg.videoEnabled),
                    screenSharing: Boolean(msg.screenSharing),
                    handRaised: Boolean(msg.handRaised),
                  }
                : p,
            ),
          );
          break;
        }
        case "chat": {
          const chatMsg: ChatMessage = {
            id: String(msg.id ?? Date.now()),
            fromPeerId: String(msg.fromPeerId ?? ""),
            userId: Number(msg.userId ?? 0),
            name: String(msg.name ?? "مشارك"),
            role: String(msg.role ?? ""),
            text: String(msg.text ?? ""),
            timestamp: String(msg.timestamp ?? new Date().toISOString()),
          };
          setMessages((prev) => [...prev, chatMsg]);
          if (!chatOpenRef.current && chatMsg.fromPeerId !== selfPeerIdRef.current) {
            setUnreadCount((c) => c + 1);
          }
          break;
        }
        case "stage-mode": {
          const mode = msg.mode as StageMode | undefined;
          if (mode) setStageMode(mode);
          break;
        }
        case "mushaf-sync": {
          if (typeof msg.surahNumber === "number") {
            setMushafSurah(msg.surahNumber);
          }
          if (msg.marks && typeof msg.marks === "object") {
            setMushafMarks(msg.marks as MushafMarks);
          }
          break;
        }
        case "whiteboard-stroke": {
          const stroke: WhiteboardStroke = {
            fromX: Number(msg.fromX ?? 0),
            fromY: Number(msg.fromY ?? 0),
            toX: Number(msg.toX ?? 0),
            toY: Number(msg.toY ?? 0),
            color: String(msg.color ?? "#E2C06E"),
            width: Number(msg.width ?? 4),
          };
          setWbStrokes((prev) => [...prev.slice(-(MAX_WB_STROKES - 1)), stroke]);
          break;
        }
        case "whiteboard-clear": {
          setWbStrokes([]);
          break;
        }
        case "resource-share": {
          const incoming = msg.resource as SharedResource | null | undefined;
          if (incoming && LOCAL_RESOURCE_URL_RE.test(incoming.fileUrl)) {
            setSharedResource(incoming);
            setStageMode("resource");
          } else if (incoming === null) {
            setSharedResource(null);
          }
          break;
        }
        case "game-state": {
          setGameState({
            gameType: (msg.gameType as ClassroomGameState["gameType"]) ?? "complete_ayah",
            questionIndex: Number(msg.questionIndex ?? 0),
            selectedOption:
              typeof msg.selectedOption === "number" ? msg.selectedOption : null,
            wordOrder: Array.isArray(msg.wordOrder)
              ? msg.wordOrder.map(String)
              : [],
            revealed: Boolean(msg.revealed),
            score: Number(msg.score ?? 0),
            total: Number(msg.total ?? 0),
          });
          break;
        }
        case "error": {
          if (typeof msg.message === "string") {
            setErrorBanner(msg.message);
          }
          break;
        }
        default:
          break;
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      if (manualLeaveRef.current) {
        setWsStatus("idle");
        return;
      }
      closeAllPeers();
      if (reconnectAttemptRef.current < 5) {
        const delay = Math.min(1000 * 2 ** reconnectAttemptRef.current, 10_000);
        reconnectAttemptRef.current += 1;
        setWsStatus("reconnecting");
        reconnectTimerRef.current = window.setTimeout(() => {
          connectWebSocket();
        }, delay);
      } else {
        setWsStatus("disconnected");
        setErrorBanner(
          "انقطع الاتصال بخادم القاعة. يرجى إعادة المحاولة أو تحديث الصفحة.",
        );
      }
    };

    ws.onerror = () => {
      /* onclose handles reconnect/state */
    };
  }, [
    wsPath,
    sendWs,
    createAndSendOffer,
    getOrCreatePeerConnection,
    closePeer,
    closeAllPeers,
    flushCandidates,
  ]);

  const handleJoin = async () => {
    manualLeaveRef.current = false;
    reconnectAttemptRef.current = 0;
    await initLocalMedia();
    setJoined(true);
    connectWebSocket();
  };

  const stopScreenShare = useCallback(async () => {
    const track = screenTrackRef.current;
    if (track) {
      track.onended = null;
      track.stop();
      screenTrackRef.current = null;
    }

    const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
    for (const pc of pcsRef.current.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) {
        try {
          await sender.replaceTrack(camTrack);
        } catch {
          /* ignore */
        }
      }
    }

    setScreenSharing(false);
    sendWs({ type: "media-state", screenSharing: false });
    attachLocalPreview();
  }, [sendWs, attachLocalPreview]);

  const handleLeave = useCallback(() => {
    manualLeaveRef.current = true;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (screenTrackRef.current) {
      screenTrackRef.current.onended = null;
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    setScreenSharing(false);
    setHandRaised(false);
    wsRef.current?.close();
    wsRef.current = null;
    closeAllPeers();
    setSelfPeerId(null);
    selfPeerIdRef.current = null;
    setWsStatus("idle");
    setJoined(false);
  }, [closeAllPeers]);

  const toggleAudio = () => {
    const stream = localStreamRef.current;
    if (!stream || stream.getAudioTracks().length === 0) return;
    const next = !audioEnabled;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setAudioEnabled(next);
    if (joined) {
      sendWs({ type: "media-state", audioEnabled: next });
    }
  };

  const toggleVideo = () => {
    const stream = localStreamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) return;
    const next = !videoEnabled;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setVideoEnabled(next);
    if (joined) {
      sendWs({ type: "media-state", videoEnabled: next });
    }
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorBanner("مشاركة الشاشة غير مدعومة في هذا المتصفح.");
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;

      screenTrack.onended = () => {
        void stopScreenShare();
      };

      for (const [remotePeerId, pc] of pcsRef.current.entries()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pc.addTrack(screenTrack, displayStream);
          void createAndSendOffer(remotePeerId);
        }
      }

      setScreenSharing(true);
      sendWs({ type: "media-state", screenSharing: true });
      attachLocalPreview();
    } catch {
      /* user cancelled screen share picker */
    }
  };

  const toggleHandRaise = () => {
    const next = !handRaised;
    setHandRaised(next);
    sendWs({ type: "media-state", handRaised: next });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    sendWs({ type: "chat", text });
    setChatInput("");
  };

  const handleStageChange = (mode: StageMode) => {
    setStageMode(mode);
    sendWs({ type: "stage-mode", mode });
  };

  const handleMushafSync = (surahNumber: number, marks: MushafMarks) => {
    setMushafSurah(surahNumber);
    setMushafMarks(marks);
    sendWs({ type: "mushaf-sync", surahNumber, marks });
  };

  const handleWbStroke = (stroke: WhiteboardStroke) => {
    setWbStrokes((prev) => [...prev.slice(-(MAX_WB_STROKES - 1)), stroke]);
    sendWs({ type: "whiteboard-stroke", ...stroke });
  };

  const handleWbClear = () => {
    setWbStrokes([]);
    sendWs({ type: "whiteboard-clear" });
  };

  const handleShareResource = (resource: SharedResource | null) => {
    setSharedResource(resource);
    sendWs({ type: "resource-share", resourceId: resource ? resource.id : null });
    if (resource) setStageMode("resource");
  };

  const handleGameUpdate = (next: ClassroomGameState) => {
    setGameState(next);
    sendWs({ type: "game-state", ...next });
  };

  if (!joined) {
    return (
      <div className="flex-1 flex justify-center p-4 sm:p-5 geometric-pattern overflow-y-auto">
        <div className="max-w-2xl w-full my-auto bg-[#0D2317]/95 border border-[#C9A84C]/25 rounded-3xl p-4 sm:p-8 shadow-2xl space-y-5 sm:space-y-6">
          <div className="text-center space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
              <Wifi className="w-3.5 h-3.5" /> قاعة فيديو داخلية مباشرة (WebSocket + WebRTC)
            </span>
            <h2 className="text-xl font-bold text-[#F0E6D3]">
              {surah ?? "حلقة القرآن الكريم المباشرة"}
            </h2>
            <p className="text-xs text-[#C8B89A]/75">
              المعلم: {teacherName ?? "—"} · الطالب: {studentName ?? "—"}
            </p>
          </div>

          <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#070F0A] border border-[#C9A84C]/20 flex items-center justify-center">
            <video
              ref={previewVideoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover scale-x-[-1] ${
                hasVideoTrack && videoEnabled ? "opacity-100" : "opacity-0 absolute inset-0"
              }`}
            />
            {(!hasVideoTrack || !videoEnabled) && (
              <div className="flex flex-col items-center gap-3 text-center p-4">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#C9A84C]/30 to-[#162F20] border border-[#C9A84C]/40 flex items-center justify-center text-2xl font-bold text-[#E2C06E]">
                  {displayName.trim().charAt(0) || "م"}
                </div>
                <p className="text-xs text-[#C8B89A]">
                  {hasVideoTrack ? "الكاميرا مغلقة حالياً" : "وضع الصوت / الاستماع"}
                </p>
              </div>
            )}

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3">
              <button
                type="button"
                disabled={!hasAudioTrack}
                onClick={toggleAudio}
                aria-label={audioEnabled ? "كتم الميكروفون" : "تشغيل الميكروفون"}
                className={`p-3 rounded-full border transition ${
                  !hasAudioTrack
                    ? "bg-zinc-800/70 border-zinc-700 text-zinc-500 cursor-not-allowed"
                    : audioEnabled
                      ? "bg-[#162F20]/90 border-[#C9A84C]/30 text-[#F0E6D3] hover:bg-[#1E402C]"
                      : "bg-red-500/80 border-red-400 text-white"
                }`}
              >
                {audioEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>
              <button
                type="button"
                disabled={!hasVideoTrack}
                onClick={toggleVideo}
                aria-label={videoEnabled ? "إيقاف الكاميرا" : "تشغيل الكاميرا"}
                className={`p-3 rounded-full border transition ${
                  !hasVideoTrack
                    ? "bg-zinc-800/70 border-zinc-700 text-zinc-500 cursor-not-allowed"
                    : videoEnabled
                      ? "bg-[#162F20]/90 border-[#C9A84C]/30 text-[#F0E6D3] hover:bg-[#1E402C]"
                      : "bg-red-500/80 border-red-400 text-white"
                }`}
              >
                {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mediaNotice && (
            <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{mediaNotice}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleJoin()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl btn-gold text-sm font-bold shadow-lg"
            >
              <PhoneCall className="w-4 h-4" /> انضمام إلى الحلقة المباشرة
            </button>
          </div>

          <p className="text-center text-[11px] text-[#C8B89A]/55">
            تعمل المكالمة بالكامل داخل خادم أكاديمية عاكفين عبر WebSocket وWebRTC بدون أي منصات خارجية (الجلسة #{sessionId}).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#070F0A] overflow-hidden relative">
      {/* Status Bar + Interactive Tools Switcher */}
      <div className="shrink-0 px-4 py-2 bg-[#0D2317]/95 border-b border-[#C9A84C]/15 flex items-center justify-between gap-2 flex-wrap text-[11px]">
        <div className="flex items-center gap-3 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              wsStatus === "connected"
                ? "text-emerald-300"
                : wsStatus === "reconnecting" || wsStatus === "connecting"
                  ? "text-amber-300"
                  : "text-red-300"
            }`}
          >
            {wsStatus === "connected" ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            {wsStatus === "connected"
              ? "متصل بالقاعة"
              : wsStatus === "reconnecting"
                ? "إعادة اتصال..."
                : wsStatus === "connecting"
                  ? "جارٍ الاتصال..."
                  : "غير متصل"}
          </span>
          <span className="inline-flex items-center gap-1 text-[#C8B89A]">
            <Users className="w-3.5 h-3.5 text-[#C9A84C]" />
            {peers.length + 1} مشارك
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full shrink-0 pb-0.5">
          {(
            [
              ["video", "الفيديو", Video],
              ["mushaf", "المصحف", BookOpen],
              ["whiteboard", "السبورة", PenTool],
              ["resource", "الكتب", Library],
              ["game", "الألعاب", Gamepad2],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleStageChange(key)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold whitespace-nowrap shrink-0 transition ${
                stageMode === key
                  ? "bg-[#C9A84C] text-[#0B1F14] border-[#E2C06E]"
                  : "bg-[#162F20] text-[#C8B89A] border-[#C9A84C]/20 hover:border-[#C9A84C]/50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {wsStatus === "disconnected" && (
          <button
            type="button"
            onClick={() => {
              reconnectAttemptRef.current = 0;
              connectWebSocket();
            }}
            className="text-[#C9A84C] font-bold hover:underline"
          >
            إعادة الاتصال
          </button>
        )}
      </div>

      {errorBanner && (
        <div className="shrink-0 mx-4 mt-3 flex items-center justify-between gap-2 bg-red-500/15 border border-red-500/30 rounded-xl px-4 py-2 text-xs text-red-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="إغلاق التنبيه"
            className="text-red-300 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stage + Optional Live Chat */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 p-2.5 sm:p-4 overflow-hidden flex flex-col gap-2.5 sm:gap-3 relative">
          {stageMode !== "video" && (
            <div className="flex-1 min-h-0 overflow-hidden">
              {stageMode === "mushaf" && (
                <InteractiveMushaf
                  surahNumber={mushafSurah}
                  marks={mushafMarks}
                  isStaff={isStaff}
                  onSync={handleMushafSync}
                />
              )}
              {stageMode === "whiteboard" && (
                <LiveWhiteboard
                  strokes={wbStrokes}
                  onStroke={handleWbStroke}
                  onClear={handleWbClear}
                />
              )}
              {stageMode === "game" && (
                <ClassroomGames state={gameState} onUpdate={handleGameUpdate} />
              )}
              {stageMode === "resource" && (
                <div className="h-full flex flex-col bg-[#0D2317] border border-[#C9A84C]/25 rounded-2xl overflow-hidden">
                  <div className="shrink-0 px-4 py-2.5 bg-[#102A1B] border-b border-[#C9A84C]/20 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F0E6D3] flex items-center gap-2">
                      <Library className="w-4 h-4 text-[#C9A84C]" />
                      {sharedResource
                        ? `يعرض الآن: ${sharedResource.title}`
                        : "مكتبة الكتب المصوّرة والملفات التعليمية"}
                    </span>
                    <div className="flex items-center gap-2">
                      {isStaff && sharedResource && (
                        <button
                          type="button"
                          onClick={() => handleShareResource(null)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/25 text-[11px] text-[#C8B89A] hover:text-[#C9A84C]"
                        >
                          اختيار ملف آخر
                        </button>
                      )}
                      {isStaff && !sharedResource && (
                        <button
                          type="button"
                          onClick={loadResources}
                          className="px-2.5 py-1 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/25 text-[11px] text-[#C8B89A] hover:text-[#C9A84C]"
                        >
                          تحديث القائمة
                        </button>
                      )}
                      {isStaff && (
                        <a
                          href={role === "admin" ? "/dashboard/admin/resources" : "/dashboard/teacher/resources"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[11px] text-[#E2C06E] font-bold hover:bg-[#C9A84C]/25"
                        >
                          رفع ملف جديد
                        </a>
                      )}
                      {sharedResource && LOCAL_RESOURCE_URL_RE.test(sharedResource.fileUrl) && (
                        <a
                          href={sharedResource.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/25 text-[11px] text-[#E2C06E] font-bold hover:bg-[#C9A84C]/15"
                        >
                          فتح / تحميل
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 overflow-auto bg-[#070F0A] p-3">
                    {sharedResource && LOCAL_RESOURCE_URL_RE.test(sharedResource.fileUrl) ? (
                      sharedResource.fileType === "image" ? (
                        <div className="h-full flex items-center justify-center">
                          <img
                            src={sharedResource.fileUrl}
                            alt={sharedResource.title}
                            referrerPolicy="no-referrer"
                            className="max-w-full max-h-full object-contain rounded-xl"
                          />
                        </div>
                      ) : (
                        <iframe
                          title={sharedResource.title}
                          src={sharedResource.fileUrl}
                          referrerPolicy="no-referrer"
                          className="w-full h-full min-h-[300px] border-0 rounded-xl bg-white"
                        />
                      )
                    ) : isStaff ? (
                      resourcesList.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-2">
                          <Library className="w-10 h-10 text-[#C9A84C]/40" />
                          <p className="text-sm font-bold text-[#F0E6D3]">
                            المكتبة فارغة حالياً
                          </p>
                          <p className="text-xs text-[#C8B89A]/70">
                            اضغط على «رفع ملف جديد» لإضافة كتب تجويد مصوّرة أو أوراق عمل ومشاركتها هنا.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {resourcesList.map((r) => (
                            <div
                              key={r.id}
                              className="bg-[#162F20] border border-[#C9A84C]/20 rounded-xl p-4 flex flex-col justify-between gap-3"
                            >
                              <p className="text-xs font-bold text-[#F0E6D3] line-clamp-2">
                                {r.title}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleShareResource(r)}
                                className="w-full py-2 rounded-lg btn-gold text-[11px] font-bold"
                              >
                                عرض للجميع داخل القاعة
                              </button>
                            </div>
                          ))}
                        </div>
                      )
                    ) : (
                      <div className="h-full flex items-center justify-center text-center p-8">
                        <p className="text-sm text-[#C8B89A]/70">
                          في انتظار أن يشارك المعلم كتاباً أو ملف شرح...
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Video Area: full when video mode, compact strip when interactive tool is open */}
          <div
            className={
              stageMode === "video"
                ? "flex-1 flex flex-col min-h-0 overflow-y-auto"
                : "shrink-0 h-28 sm:h-32 flex items-center gap-3 overflow-x-auto pb-1"
            }
          >
            {stageMode === "video" && peers.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="max-w-md text-center space-y-3 bg-[#0D2317]/80 border border-[#C9A84C]/20 rounded-3xl p-8">
                  <div className="w-16 h-16 rounded-full bg-[#C9A84C]/15 border border-[#C9A84C]/30 flex items-center justify-center mx-auto animate-pulse">
                    <Users className="w-8 h-8 text-[#C9A84C]" />
                  </div>
                  <h3 className="text-base font-bold text-[#F0E6D3]">
                    في انتظار انضمام الطرف الآخر
                  </h3>
                  <p className="text-xs text-[#C8B89A]/75 leading-relaxed">
                    أنت الآن داخل القاعة المباشرة. سيظهر الفيديو والصوت تلقائياً فور دخول{" "}
                    {role === "teacher" ? "الطالب" : "المعلم"}، ويمكنك فتح المصحف أو السبورة أو الألعاب من الشريط العلوي.
                  </p>
                </div>
              </div>
            ) : stageMode === "video" ? (
              <div
                className={`flex-1 grid gap-4 ${
                  peers.length === 1
                    ? "grid-cols-1"
                    : peers.length === 2
                      ? "grid-cols-1 md:grid-cols-2"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                }`}
              >
                {peers.map((peer) => (
                  <RemoteVideoTile
                    key={peer.peerId}
                    peer={peer}
                    stream={remoteStreams[peer.peerId]}
                  />
                ))}
              </div>
            ) : (
              peers.map((peer) => (
                <div key={peer.peerId} className="w-36 sm:w-44 h-full shrink-0">
                  <RemoteVideoTile
                    peer={peer}
                    stream={remoteStreams[peer.peerId]}
                    compact
                  />
                </div>
              ))
            )}

            {/* Local PiP / Compact Preview */}
            <div
              className={
                stageMode === "video"
                  ? "absolute top-3 left-3 sm:top-auto sm:bottom-4 sm:left-4 w-28 sm:w-44 aspect-video rounded-xl overflow-hidden bg-[#0D2317] border-2 border-[#C9A84C]/40 shadow-2xl z-10"
                  : "relative w-36 sm:w-44 h-full shrink-0 rounded-xl overflow-hidden bg-[#0D2317] border-2 border-[#C9A84C]/40 shadow-lg"
              }
            >
              <video
                ref={pipVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${
                  screenSharing ? "" : "scale-x-[-1]"
                } ${
                  screenSharing || (hasVideoTrack && videoEnabled)
                    ? "opacity-100"
                    : "opacity-0 absolute inset-0"
                }`}
              />
              {!screenSharing && (!hasVideoTrack || !videoEnabled) && (
                <div className="w-full h-full flex items-center justify-center bg-[#162F20]">
                  <span className="text-sm font-bold text-[#E2C06E]">
                    {displayName.trim().charAt(0) || "م"}
                  </span>
                </div>
              )}
              <div className="absolute bottom-1 right-1 left-1 flex items-center justify-between px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] text-[#F0E6D3]">
                <span className="truncate">أنت ({displayName})</span>
                {handRaised && <Hand className="w-3 h-3 text-[#C9A84C] shrink-0" />}
              </div>
            </div>
          </div>
        </div>

        {/* Live WebSocket Chat Panel */}
        {chatOpen && (
          <div className="w-full sm:w-72 md:w-80 shrink-0 bg-[#0D2317] border-r border-[#C9A84C]/20 flex flex-col z-20 absolute sm:static inset-0 sm:inset-auto">
            <div className="px-4 py-3 border-b border-[#C9A84C]/15 flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#F0E6D3] flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[#C9A84C]" />
                دردشة القاعة المباشرة
              </h3>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="إغلاق الدردشة"
                className="text-[#C8B89A] hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {messages.length === 0 ? (
                <p className="text-center text-[11px] text-[#C8B89A]/50 py-8">
                  لا توجد رسائل بعد. ابدأ المحادثة هنا.
                </p>
              ) : (
                messages.map((m) => {
                  const isMine = m.fromPeerId === selfPeerId;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl px-3 py-2 text-xs space-y-1 max-w-[90%] ${
                        isMine
                          ? "bg-[#C9A84C]/20 border border-[#C9A84C]/30 ml-auto"
                          : "bg-[#162F20] border border-[#C9A84C]/15 mr-auto"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#C9A84C]">
                        <span className="font-bold">{isMine ? "أنت" : m.name}</span>
                        <span className="text-[#C8B89A]/50">
                          {new Date(m.timestamp).toLocaleTimeString("ar-EG", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-[#F0E6D3] whitespace-pre-wrap break-words leading-relaxed">
                        {m.text}
                      </p>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>
            <form
              onSubmit={handleSendChat}
              className="p-3 border-t border-[#C9A84C]/15 flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={1000}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اكتب رسالة..."
                className="flex-1 min-w-0 bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-base sm:text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || wsStatus !== "connected"}
                aria-label="إرسال"
                className="p-2 shrink-0 rounded-xl bg-[#C9A84C] text-[#0B1F14] disabled:opacity-40 hover:bg-[#E2C06E]"
              >
                <Send className="w-4 h-4 -scale-x-100" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="shrink-0 bg-[#0D2317] border-t border-[#C9A84C]/20 px-2.5 sm:px-4 py-2 sm:py-3 flex items-center justify-center gap-1.5 sm:gap-3">
        <button
          type="button"
          disabled={!hasAudioTrack}
          onClick={toggleAudio}
          title={audioEnabled ? "كتم الميكروفون" : "تشغيل الميكروفون"}
          className={`p-3 rounded-2xl border transition ${
            !hasAudioTrack
              ? "bg-zinc-800/70 border-zinc-700 text-zinc-500 cursor-not-allowed"
              : audioEnabled
                ? "bg-[#162F20] border-[#C9A84C]/25 text-[#F0E6D3] hover:border-[#C9A84C]/60"
                : "bg-red-500/85 border-red-400 text-white hover:bg-red-600"
          }`}
        >
          {audioEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          disabled={!hasVideoTrack}
          onClick={toggleVideo}
          title={videoEnabled ? "إيقاف الكاميرا" : "تشغيل الكاميرا"}
          className={`p-3 rounded-2xl border transition ${
            !hasVideoTrack
              ? "bg-zinc-800/70 border-zinc-700 text-zinc-500 cursor-not-allowed"
              : videoEnabled
                ? "bg-[#162F20] border-[#C9A84C]/25 text-[#F0E6D3] hover:border-[#C9A84C]/60"
                : "bg-red-500/85 border-red-400 text-white hover:bg-red-600"
          }`}
        >
          {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={() => void toggleScreenShare()}
          title={screenSharing ? "إيقاف مشاركة الشاشة" : "مشاركة الشاشة"}
          className={`p-3 rounded-2xl border transition ${
            screenSharing
              ? "bg-blue-500/80 border-blue-400 text-white"
              : "bg-[#162F20] border-[#C9A84C]/25 text-[#F0E6D3] hover:border-[#C9A84C]/60"
          }`}
        >
          {screenSharing ? (
            <MonitorOff className="w-5 h-5" />
          ) : (
            <MonitorUp className="w-5 h-5" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleHandRaise}
          title={handRaised ? "خفض اليد" : "رفع اليد"}
          className={`p-3 rounded-2xl border transition ${
            handRaised
              ? "bg-[#C9A84C] border-[#E2C06E] text-[#0B1F14]"
              : "bg-[#162F20] border-[#C9A84C]/25 text-[#F0E6D3] hover:border-[#C9A84C]/60"
          }`}
        >
          <Hand className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          title="دردشة القاعة"
          className={`relative p-3 rounded-2xl border transition ${
            chatOpen
              ? "bg-[#C9A84C]/25 border-[#C9A84C] text-[#E2C06E]"
              : "bg-[#162F20] border-[#C9A84C]/25 text-[#F0E6D3] hover:border-[#C9A84C]/60"
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          {unreadCount > 0 && !chatOpen && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A84C] text-[#0B1F14] text-[10px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={handleLeave}
          aria-label="مغادرة"
          className="inline-flex items-center gap-1.5 px-3 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold border border-red-400/50 transition shrink-0"
        >
          <PhoneOff className="w-4 h-4" />
          <span className="hidden sm:inline">مغادرة</span>
        </button>
      </div>
    </div>
  );
}
