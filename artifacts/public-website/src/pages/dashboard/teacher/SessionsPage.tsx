import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle, UserCheck, UserX, Star } from "lucide-react";
import {
  useGetMyTeacherSessions,
  useGetMyTeacherStudents,
  useCreateEvaluation,
  useUpdateSession,
  useRecordSessionAttendance,
  getGetMyTeacherSessionsQueryKey,
  getGetMyTeacherStudentsQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./shared";
import {
  formatArabicDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

export default function TeacherSessionsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useGetMyTeacherSessions();
  const { data: studentsData } = useGetMyTeacherStudents();
  const createEval = useCreateEvaluation();
  const updateSession = useUpdateSession();
  const recordAttendance = useRecordSessionAttendance();

  const [tab, setTab] = useState<"evaluate" | "history">("evaluate");
  const [studentId, setStudentId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [tajweedScore, setTajweedScore] = useState(85);
  const [memorizationScore, setMemorizationScore] = useState(85);
  const [attentionScore, setAttentionScore] = useState(90);
  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [homeworkAssigned, setHomeworkAssigned] = useState("");
  const [markCompleted, setMarkCompleted] = useState(true);

  const sessions = data?.sessions ?? [];
  const students = studentsData?.students ?? [];
  const studentSessions = studentId
    ? sessions.filter((s) => s.studentId === Number(studentId))
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) {
      toast({ variant: "destructive", title: "اختر الطالب أولاً" });
      return;
    }
    try {
      const sid = sessionId ? Number(sessionId) : undefined;
      await createEval.mutateAsync({
        data: {
          studentId: Number(studentId),
          ...(sid ? { sessionId: sid } : {}),
          tajweedScore: Number(tajweedScore),
          memorizationScore: Number(memorizationScore),
          attentionScore: Number(attentionScore),
          ...(strengths.trim() ? { strengths: strengths.trim() } : {}),
          ...(improvements.trim() ? { improvements: improvements.trim() } : {}),
          ...(recommendations.trim()
            ? { recommendations: recommendations.trim() }
            : {}),
          ...(homeworkAssigned.trim()
            ? { homeworkAssigned: homeworkAssigned.trim() }
            : {}),
        },
      });

      if (sid && markCompleted) {
        await updateSession.mutateAsync({
          id: sid,
          data: {
            status: "completed",
            ...(strengths.trim() ? { teacherNotes: strengths.trim() } : {}),
            ...(homeworkAssigned.trim()
              ? { homeworkAssigned: homeworkAssigned.trim() }
              : {}),
          },
        });
      }

      qc.invalidateQueries({ queryKey: getGetMyTeacherSessionsQueryKey() });
      qc.invalidateQueries({ queryKey: getGetMyTeacherStudentsQueryKey() });
      toast({ title: "تم حفظ التقييم بنجاح" });
      setStrengths("");
      setImprovements("");
      setRecommendations("");
      setHomeworkAssigned("");
      setSessionId("");
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر حفظ التقييم",
        description: err?.data?.error ?? err?.message ?? "تحقق من البيانات",
      });
    }
  };

  const handleAttendance = async (id: number, attended: boolean) => {
    try {
      await recordAttendance.mutateAsync({ id, data: { attended } });
      toast({ title: attended ? "تم تسجيل الحضور" : "تم تسجيل الغياب" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تسجيل الحضور",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="الجلسات والتقييمات"
    >
      <div className="space-y-5">
        <TabBar
          tabs={[
            { label: "تقييم جديد", value: "evaluate" },
            { label: "سجل الجلسات", value: "history", count: sessions.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : tab === "evaluate" ? (
          <DashCard className="p-6 max-w-2xl">
            <div className="flex items-center gap-2.5 mb-5">
              <Star className="w-5 h-5 text-[#C9A84C]" />
              <h2 className="text-[#F0E6D3] font-bold">إضافة تقييم جلسة</h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                    الطالب
                  </label>
                  <select
                    required
                    value={studentId}
                    onChange={(e) => {
                      setStudentId(e.target.value);
                      setSessionId("");
                    }}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                  >
                    <option value="">اختر الطالب...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                    الجلسة المرتبطة (اختياري)
                  </label>
                  <select
                    value={sessionId}
                    onChange={(e) => setSessionId(e.target.value)}
                    disabled={!studentId}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] disabled:opacity-50"
                  >
                    <option value="">بدون ربط بجلسة محددة</option>
                    {studentSessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatArabicDate(s.scheduledAt)} — {s.surah ?? "جلسة"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  { label: "التجويد", value: tajweedScore, set: setTajweedScore },
                  { label: "الحفظ", value: memorizationScore, set: setMemorizationScore },
                  { label: "الانتباه", value: attentionScore, set: setAttentionScore },
                ].map((f) => (
                  <div key={f.label} className="bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl p-3">
                    <div className="flex items-center justify-between mb-2 text-xs">
                      <span className="text-[#C8B89A]">{f.label}</span>
                      <span className="text-[#C9A84C] font-black">{f.value}٪</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={f.value}
                      onChange={(e) => f.set(Number(e.target.value))}
                      className="w-full accent-[#C9A84C]"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  نقاط القوة
                </label>
                <textarea
                  rows={2}
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  جوانب التحسين
                </label>
                <textarea
                  rows={2}
                  value={improvements}
                  onChange={(e) => setImprovements(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  التوصيات
                </label>
                <textarea
                  rows={2}
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  الواجب المسند في الجلسة (اختياري)
                </label>
                <input
                  type="text"
                  value={homeworkAssigned}
                  onChange={(e) => setHomeworkAssigned(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>

              {sessionId && (
                <label className="flex items-center gap-2 text-xs text-[#C8B89A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markCompleted}
                    onChange={(e) => setMarkCompleted(e.target.checked)}
                    className="accent-[#C9A84C]"
                  />
                  تحديد الجلسة كمكتملة تلقائياً عند حفظ التقييم
                </label>
              )}

              <button
                type="submit"
                disabled={createEval.isPending || updateSession.isPending}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {createEval.isPending ? "جارٍ الحفظ..." : "حفظ التقييم"}
              </button>
            </form>
          </DashCard>
        ) : isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-[#162F20] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <EmptyState title="لا توجد جلسات مسجلة" />
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <DashCard key={s.id} className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[#F0E6D3] font-bold text-sm">
                        {s.studentName ?? "طالب"} — {s.surah ?? "جلسة قرآن"}
                      </p>
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                          sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
                        }`}
                      >
                        {sessionStatusAr[s.status] ?? s.status}
                      </span>
                    </div>
                    <p className="text-[#C8B89A]/55 text-xs mt-1">
                      {formatArabicDate(s.scheduledAt)} · {formatArabicTime(s.scheduledAt)} ({s.durationMinutes} د)
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleAttendance(s.id, true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-bold hover:bg-emerald-500/20"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> حاضر
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAttendance(s.id, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 text-xs font-bold hover:bg-red-500/20"
                    >
                      <UserX className="w-3.5 h-3.5" /> غائب
                    </button>
                  </div>
                </div>
                {s.teacherNotes && (
                  <p className="text-xs text-[#C8B89A]/75 bg-[#0B1F14]/70 rounded-xl px-3 py-2">
                    <span className="text-[#C9A84C] font-bold">ملاحظات: </span>
                    {s.teacherNotes}
                  </p>
                )}
              </DashCard>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
