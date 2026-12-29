import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, X, Send, Mic, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import {
  useGetMyTeacherHomework,
  useGetMyTeacherStudents,
  useCreateHomework,
  useUpdateHomework,
  useGetHomeworkSubmissions,
  getGetMyTeacherHomeworkQueryKey,
  type Homework,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./shared";
import { formatDueDate, formatArabicDate } from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";
import TimestampedAudioPlayer from "@/components/dashboard/TimestampedAudioPlayer";

function HomeworkSubmissionsList({ homeworkId }: { homeworkId: number }) {
  const { data, isLoading } = useGetHomeworkSubmissions(homeworkId, {
    query: { enabled: Boolean(homeworkId) } as any,
  });
  const subs = data?.submissions ?? [];

  if (isLoading) {
    return <p className="text-xs text-[#C8B89A]/50">جارٍ تحميل التسليمات...</p>;
  }
  if (subs.length === 0) {
    return <p className="text-xs text-[#C8B89A]/50">لم يقم الطالب برفع تسليم بعد.</p>;
  }
  return (
    <div className="space-y-2">
      {subs.map((sub) => (
        <div
          key={sub.id}
          className="bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl p-3 text-xs space-y-1.5"
        >
          <p className="text-[#C8B89A]/55">{formatArabicDate(sub.submittedAt)}</p>
          {sub.notes && <p className="text-[#F0E6D3]">{sub.notes}</p>}
          {sub.audioUrl && (
            <div className="space-y-1.5 pt-1">
              <TimestampedAudioPlayer
                submissionId={sub.id}
                audioUrl={sub.audioUrl}
                canAdd
              />
              <a
                href={sub.audioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#C9A84C] font-bold hover:underline"
              >
                <Mic className="w-3.5 h-3.5" /> فتح التسجيل الصوتي{" "}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function TeacherHomeworkPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useGetMyTeacherHomework();
  const { data: studentsData } = useGetMyTeacherStudents();
  const createHw = useCreateHomework();
  const updateHw = useUpdateHomework();

  const [tab, setTab] = useState<"review" | "pending" | "overdue" | "all">("review");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});
  const [showCreate, setShowCreate] = useState(false);

  const [studentId, setStudentId] = useState("");
  const [title, setTitle] = useState("");
  const [surah, setSurah] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<"عالية" | "متوسطة" | "منخفضة">("متوسطة");
  const [audioRequired, setAudioRequired] = useState(false);

  const homework = data?.homework ?? [];
  const students = studentsData?.students ?? [];
  const now = Date.now();

  const isOverdue = (h: Homework) =>
    h.status !== "مكتمل" &&
    (h.status === "متأخر" ||
      (h.dueDate ? new Date(h.dueDate).getTime() < now : false));

  const reviewList = homework.filter((h) => h.status === "مكتمل" && !h.teacherFeedback);
  const pendingList = homework.filter((h) => h.status !== "مكتمل" && !isOverdue(h));
  const overdueList = homework.filter(isOverdue);

  const list =
    tab === "review"
      ? reviewList
      : tab === "pending"
        ? pendingList
        : tab === "overdue"
          ? overdueList
          : homework;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !title.trim()) return;
    try {
      await createHw.mutateAsync({
        data: {
          studentId: Number(studentId),
          title: title.trim(),
          ...(surah.trim() ? { surah: surah.trim() } : {}),
          ...(instructions.trim() ? { instructions: instructions.trim() } : {}),
          ...(dueDate ? { dueDate: new Date(dueDate).toISOString() } : {}),
          priority,
          audioRequired,
        },
      });
      qc.invalidateQueries({ queryKey: getGetMyTeacherHomeworkQueryKey() });
      toast({ title: "تم إرسال الواجب للطالب بنجاح" });
      setShowCreate(false);
      setStudentId("");
      setTitle("");
      setSurah("");
      setInstructions("");
      setDueDate("");
      setPriority("متوسطة");
      setAudioRequired(false);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إنشاء الواجب",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleSendFeedback = async (hw: Homework) => {
    const fb = (feedbackMap[hw.id] ?? hw.teacherFeedback ?? "").trim();
    if (!fb) {
      toast({ variant: "destructive", title: "اكتب الملاحظة أولاً" });
      return;
    }
    try {
      await updateHw.mutateAsync({
        id: hw.id,
        data: { teacherFeedback: fb, status: "مكتمل" },
      });
      qc.invalidateQueries({ queryKey: getGetMyTeacherHomeworkQueryKey() });
      toast({ title: "تم حفظ ملاحظتك على الواجب" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر حفظ الملاحظة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="الواجبات"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabBar
            tabs={[
              { label: "للمراجعة", value: "review", count: reviewList.length },
              { label: "معلقة", value: "pending", count: pendingList.length },
              { label: "متأخرة", value: "overdue", count: overdueList.length },
              { label: "الكل", value: "all", count: homework.length },
            ]}
            active={tab}
            onChange={setTab}
          />
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] shrink-0"
          >
            <Plus className="w-4 h-4" /> واجب جديد
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 bg-[#162F20] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="لا توجد واجبات في هذا القسم" />
        ) : (
          <div className="space-y-3">
            {list.map((hw) => {
              const expanded = expandedId === hw.id;
              return (
                <DashCard key={hw.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[#F0E6D3] font-bold text-sm">{hw.title}</h3>
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-[#C9A84C]/25 bg-[#C9A84C]/10 text-[#C9A84C] font-bold">
                          {hw.status}
                        </span>
                        {isOverdue(hw) && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full border border-red-500/30 bg-red-500/10 text-red-400 font-bold">
                            متأخر
                          </span>
                        )}
                      </div>
                      <p className="text-[#C8B89A]/55 text-xs mt-1">
                        الطالب: {hw.studentName ?? "—"} · {hw.surah ?? "—"} · الموعد:{" "}
                        {formatDueDate(hw.dueDate)} · الأولوية: {hw.priority}
                      </p>
                      {hw.instructions && (
                        <p className="text-[#C8B89A]/80 text-xs mt-1.5">{hw.instructions}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : hw.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C9A84C] text-xs font-bold shrink-0"
                    >
                      {expanded ? (
                        <>
                          إخفاء <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          مراجعة / التسليمات <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>

                  {hw.teacherFeedback && !expanded && (
                    <div className="bg-emerald-500/8 border border-emerald-500/20 rounded-xl px-4 py-2.5 text-xs text-emerald-300">
                      <span className="font-bold">ملاحظتك المحفوظة: </span>
                      {hw.teacherFeedback}
                    </div>
                  )}

                  {expanded && (
                    <div className="pt-3 border-t border-[#C9A84C]/10 space-y-4">
                      <div>
                        <p className="text-[#F0E6D3] text-xs font-bold mb-2">تسليمات الطالب</p>
                        <HomeworkSubmissionsList homeworkId={hw.id} />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-[#C8B89A] text-xs font-medium">
                          ملاحظة وتقييم المعلم
                        </label>
                        <textarea
                          rows={2}
                          value={feedbackMap[hw.id] ?? hw.teacherFeedback ?? ""}
                          onChange={(e) =>
                            setFeedbackMap((prev) => ({
                              ...prev,
                              [hw.id]: e.target.value,
                            }))
                          }
                          placeholder="اكتب ملاحظتك للطالب..."
                          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-xs text-[#F0E6D3]"
                        />
                        <button
                          type="button"
                          disabled={updateHw.isPending}
                          onClick={() => void handleSendFeedback(hw)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" /> حفظ الملاحظة
                        </button>
                      </div>
                    </div>
                  )}
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إنشاء واجب جديد</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowCreate(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">الطالب</label>
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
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
                عنوان الواجب
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">السورة</label>
                <input
                  type="text"
                  value={surah}
                  onChange={(e) => setSurah(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
              </div>
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  الأولوية
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as "عالية" | "متوسطة" | "منخفضة")
                  }
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                >
                  <option value="عالية">عالية</option>
                  <option value="متوسطة">متوسطة</option>
                  <option value="منخفضة">منخفضة</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                موعد التسليم
              </label>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                التعليمات
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#C8B89A] cursor-pointer">
              <input
                type="checkbox"
                checked={audioRequired}
                onChange={(e) => setAudioRequired(e.target.checked)}
                className="accent-[#C9A84C]"
              />
              يتطلب تسجيلاً صوتياً
            </label>

            <button
              type="submit"
              disabled={createHw.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {createHw.isPending ? "جارٍ الإنشاء..." : "إرسال الواجب"}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
