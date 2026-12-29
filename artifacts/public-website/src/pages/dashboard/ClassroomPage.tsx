import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ExternalLink,
  Video,
  Copy,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  CheckCircle,
  UserCheck,
  Save,
  BookOpen,
  AlertTriangle,
  Clock,
} from "lucide-react";
import {
  useGetSessionRoom,
  useUpdateSession,
  useRecordSessionAttendance,
  getGetSessionRoomQueryKey,
  getGetMyTeacherSessionsQueryKey,
  getGetMyStudentSessionsQueryKey,
  getListSessionsQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import WebRtcClassroom from "@/components/classroom/WebRtcClassroom";
import {
  formatArabicDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";

export default function ClassroomPage() {
  const [, params] = useRoute("/dashboard/classroom/:sessionId");
  const sessionId = params?.sessionId ? Number(params.sessionId) : 0;
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, error, refetch } = useGetSessionRoom(
    sessionId,
    {
      query: {
        queryKey: getGetSessionRoomQueryKey(sessionId),
        enabled: Number.isInteger(sessionId) && sessionId > 0,
      },
    },
  );

  const updateSession = useUpdateSession();
  const recordAttendance = useRecordSessionAttendance();

  const [panelOpen, setPanelOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );
  const [copied, setCopied] = useState(false);
  const [teacherNotes, setTeacherNotes] = useState("");
  const [homeworkAssigned, setHomeworkAssigned] = useState("");
  const [hydratedId, setHydratedId] = useState<number | null>(null);

  const room = data?.room;
  const isStaff = user?.role === "teacher" || user?.role === "admin";

  useEffect(() => {
    if (room && hydratedId !== room.sessionId) {
      setTeacherNotes(room.teacherNotes ?? "");
      setHomeworkAssigned(room.homeworkAssigned ?? "");
      setHydratedId(room.sessionId);
    }
  }, [room, hydratedId]);

  const backPath =
    user?.role === "teacher"
      ? "/dashboard/teacher/schedule"
      : user?.role === "admin"
        ? "/dashboard/admin/sessions"
        : "/dashboard/student/sessions";

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: getGetSessionRoomQueryKey(sessionId) });
    qc.invalidateQueries({ queryKey: getGetMyTeacherSessionsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetMyStudentSessionsQueryKey() });
    qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
  };

  const handleStatusChange = async (status: "live" | "completed") => {
    if (!room) return;
    try {
      await updateSession.mutateAsync({
        id: room.sessionId,
        data: { status },
      });
      invalidateAll();
      toast({
        title:
          status === "live"
            ? "تم بدء الجلسة — القاعة مباشرة الآن"
            : "تم إنهاء الجلسة وتسجيلها كمكتملة",
      });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تعذر تحديث حالة الجلسة";
      toast({ variant: "destructive", title: msg });
    }
  };

  const handleMarkAttendance = async () => {
    if (!room) return;
    try {
      await recordAttendance.mutateAsync({
        id: room.sessionId,
        data: { attended: true },
      });
      toast({ title: "تم تسجيل حضور الطالب بنجاح" });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تعذر تسجيل الحضور";
      toast({ variant: "destructive", title: msg });
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    try {
      await updateSession.mutateAsync({
        id: room.sessionId,
        data: {
          teacherNotes: teacherNotes.trim(),
          homeworkAssigned: homeworkAssigned.trim(),
        },
      });
      invalidateAll();
      toast({ title: "تم حفظ ملاحظات الجلسة والواجب" });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تعذر حفظ الملاحظات";
      toast({ variant: "destructive", title: msg });
    }
  };

  const handleCopy = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.meetingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ variant: "destructive", title: "تعذر نسخ الرابط" });
    }
  };

  if (isLoading) {
    return (
      <div
        className="min-h-screen bg-[#0B1F14] flex items-center justify-center"
        dir="rtl"
      >
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] flex items-center justify-center mx-auto animate-pulse">
            <Video className="w-8 h-8 text-[#0B1F14]" />
          </div>
          <p className="text-[#C8B89A] text-sm">جارٍ تجهيز القاعة المباشرة...</p>
        </div>
      </div>
    );
  }

  if (isError || !room) {
    const errMsg =
      (error as { data?: { error?: string }; message?: string } | null)?.data
        ?.error ?? "تعذر تحميل بيانات القاعة المباشرة أو أنك غير مصرح بدخولها.";
    return (
      <div
        className="min-h-screen bg-[#0B1F14] flex items-center justify-center p-4"
        dir="rtl"
      >
        <div className="max-w-md w-full bg-[#162F20] border border-red-500/25 rounded-2xl p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-[#F0E6D3] font-bold text-lg">
            تعذر الدخول إلى القاعة
          </h1>
          <p className="text-[#C8B89A] text-sm">{errMsg}</p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void refetch()}
              className="px-4 py-2 rounded-xl btn-outline-gold text-xs font-bold"
            >
              إعادة المحاولة
            </button>
            <Link href={backPath}>
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-gold text-xs font-bold cursor-pointer">
                <ArrowRight className="w-3.5 h-3.5" /> العودة للجلسات
              </span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-[100dvh] bg-[#070F0A] text-[#F0E6D3] flex flex-col overflow-hidden"
      dir="rtl"
    >
      {/* Classroom Header */}
      <header className="shrink-0 bg-[#0D2317] border-b border-[#C9A84C]/20 px-3 sm:px-4 py-2 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href={backPath}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C] text-[11px] sm:text-xs font-bold shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" /> خروج
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#C9A84C] shrink-0" />
              <h1 className="text-xs sm:text-base font-bold truncate">
                {room.surah ?? "حلقة قرآن كريم"}
              </h1>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full border font-bold shrink-0 ${
                  sessionStatusStyle[room.status] ?? sessionStatusStyle.scheduled
                }`}
              >
                {sessionStatusAr[room.status] ?? room.status}
              </span>
            </div>
            <p className="hidden sm:flex text-[11px] text-[#C8B89A]/70 items-center gap-2 flex-wrap mt-0.5">
              <span>المعلم: {room.teacherName ?? "—"}</span>
              <span>·</span>
              <span>الطالب: {room.studentName ?? "—"}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {room.durationMinutes} د
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isStaff && room.status === "scheduled" && (
            <button
              type="button"
              disabled={updateSession.isPending}
              onClick={() => void handleStatusChange("live")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E]"
            >
              <Play className="w-3.5 h-3.5" /> بدء الجلسة
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              disabled={recordAttendance.isPending}
              onClick={() => void handleMarkAttendance()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-bold hover:bg-blue-500/25"
            >
              <UserCheck className="w-3.5 h-3.5" /> تسجيل حضور
            </button>
          )}
          {isStaff && (room.status === "scheduled" || room.status === "live") && (
            <button
              type="button"
              disabled={updateSession.isPending}
              onClick={() => void handleStatusChange("completed")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25"
            >
              <CheckCircle className="w-3.5 h-3.5" /> إنهاء الجلسة
            </button>
          )}
          {room.provider === "external" && (
            <a
              href={room.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/15"
            >
              <ExternalLink className="w-3.5 h-3.5" /> فتح في نافذة مستقلة
            </a>
          )}
          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            aria-label={panelOpen ? "إخفاء الملاحظات" : "إظهار الملاحظات"}
            className="p-2 rounded-xl bg-[#162F20] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C]"
          >
            {panelOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Video Stage */}
        <main className="flex-1 flex flex-col bg-[#0B1F14] min-h-0 overflow-hidden relative">
          {room.provider === "webrtc" || room.provider === "jitsi" ? (
            <WebRtcClassroom
              sessionId={room.sessionId}
              wsPath={
                room.wsPath ?? `/api/ws/classroom?sessionId=${room.sessionId}`
              }
              iceServers={room.iceServers ?? []}
              displayName={room.displayName}
              role={room.role}
              surah={room.surah}
              teacherName={room.teacherName}
              studentName={room.studentName}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-6 geometric-pattern">
              <div className="max-w-lg w-full bg-[#162F20] border border-[#C9A84C]/25 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 flex items-center justify-center mx-auto">
                  <Video className="w-8 h-8 text-[#C9A84C]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#F0E6D3] mb-2">
                    رابط الاجتماع الخارجي للحلقة
                  </h2>
                  <p className="text-xs text-[#C8B89A] leading-relaxed">
                    تم إعداد هذه الجلسة عبر رابط اجتماع خارجي ({formatArabicDate(room.scheduledAt)} — {formatArabicTime(room.scheduledAt)}).
                  </p>
                </div>

                <div
                  dir="ltr"
                  className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-3 text-xs text-[#C9A84C] truncate"
                >
                  {room.meetingUrl}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a
                    href={room.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl btn-gold text-sm font-bold"
                  >
                    <ExternalLink className="w-4 h-4" /> الدخول للاجتماع الخارجي
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl btn-outline-gold text-sm font-bold"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" /> تم النسخ
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> نسخ الرابط
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Collapsible Notes & Homework Side Panel (bottom sheet on mobile/tablet) */}
        {panelOpen && (
          <>
            <div
              className="fixed inset-0 bg-black/60 z-30 lg:hidden"
              onClick={() => setPanelOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-x-0 bottom-0 max-h-[75dvh] rounded-t-3xl z-40 lg:static lg:max-h-none lg:rounded-none w-full lg:w-80 xl:w-96 shrink-0 bg-[#0D2317] border-t lg:border-t-0 lg:border-r border-[#C9A84C]/25 overflow-y-auto p-4 sm:p-5 space-y-5 shadow-2xl lg:shadow-none">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#F0E6D3]">
                    ملاحظات الجلسة والواجب
                  </h2>
                  <p className="text-[11px] text-[#C8B89A]/65 mt-1">
                    {formatArabicDate(room.scheduledAt)} · {formatArabicTime(room.scheduledAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label="إغلاق الملاحظات"
                  className="lg:hidden p-1.5 rounded-lg text-[#C8B89A] hover:text-[#C9A84C]"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>

            {isStaff ? (
              <form onSubmit={handleSaveNotes} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#C8B89A] font-medium mb-1.5">
                    ملاحظات المعلم
                  </label>
                  <textarea
                    rows={5}
                    value={teacherNotes}
                    onChange={(e) => setTeacherNotes(e.target.value)}
                    placeholder="سجّل ملاحظات التلاوة والتجويد ومواضع التصحيح..."
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2.5 text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B89A] font-medium mb-1.5">
                    الواجب المطلوب للجلسة القادمة
                  </label>
                  <textarea
                    rows={3}
                    value={homeworkAssigned}
                    onChange={(e) => setHomeworkAssigned(e.target.value)}
                    placeholder="مثال: حفظ الآيات 1–10 من سورة الملك مع المراجعة..."
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3.5 py-2.5 text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60 resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={updateSession.isPending}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl btn-gold text-xs font-bold disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {updateSession.isPending ? "جارٍ الحفظ..." : "حفظ الملاحظات"}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="bg-[#162F20] rounded-xl p-4 border border-[#C9A84C]/15">
                  <p className="text-[#C9A84C] text-xs font-bold mb-2">
                    ملاحظات المعلم
                  </p>
                  <p className="text-xs text-[#C8B89A] leading-relaxed whitespace-pre-wrap">
                    {room.teacherNotes || "لم تُضف ملاحظات بعد خلال هذه الجلسة."}
                  </p>
                </div>
                <div className="bg-[#162F20] rounded-xl p-4 border border-[#C9A84C]/15">
                  <p className="text-[#C9A84C] text-xs font-bold mb-2">
                    الواجب المسند
                  </p>
                  <p className="text-xs text-[#C8B89A] leading-relaxed whitespace-pre-wrap">
                    {room.homeworkAssigned || "لا يوجد واجب مسند حالياً."}
                  </p>
                </div>
              </div>
            )}
          </aside>
          </>
        )}
      </div>
    </div>
  );
}
