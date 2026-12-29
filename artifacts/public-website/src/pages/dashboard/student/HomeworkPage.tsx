import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ClipboardList,
  CheckCircle,
  AlertTriangle,
  Mic,
  X,
  Send,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  useGetMyStudentHomework,
  useSubmitHomework,
  useGetHomeworkSubmissions,
  getGetMyStudentHomeworkQueryKey,
  getGetHomeworkSubmissionsQueryKey,
  type Homework,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AudioRecorder from "@/components/dashboard/AudioRecorder";
import TimestampedAudioPlayer from "@/components/dashboard/TimestampedAudioPlayer";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./shared";
import { formatDueDate, formatArabicDate } from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

const priorityStyle: Record<string, string> = {
  عالية: "bg-red-500/10 border-red-500/25 text-red-400",
  متوسطة: "bg-[#C9A84C]/10 border-[#C9A84C]/25 text-[#C9A84C]",
  منخفضة: "bg-blue-500/10 border-blue-500/25 text-blue-400",
};

function MySubmissionsList({ homeworkId }: { homeworkId: number }) {
  const { data, isLoading } = useGetHomeworkSubmissions(homeworkId, {
    query: {
      queryKey: getGetHomeworkSubmissionsQueryKey(homeworkId),
      enabled: Boolean(homeworkId),
    },
  });
  const subs = data?.submissions ?? [];

  if (isLoading) {
    return <p className="text-xs text-[#C8B89A]/50">جارٍ تحميل تسليمك...</p>;
  }
  if (subs.length === 0) {
    return <p className="text-xs text-[#C8B89A]/50">لا توجد تفاصيل تسليم محفوظة.</p>;
  }
  return (
    <div className="space-y-2">
      {subs.map((sub) => (
        <div
          key={sub.id}
          className="bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl p-3 text-xs space-y-2"
        >
          <p className="text-[#C8B89A]/55">{formatArabicDate(sub.submittedAt)}</p>
          {sub.notes && <p className="text-[#F0E6D3]">{sub.notes}</p>}
          {sub.audioUrl && (
            <TimestampedAudioPlayer
              submissionId={sub.id}
              audioUrl={sub.audioUrl}
              canAdd={false}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export default function StudentHomeworkPage() {
  const { data, isLoading, isError, refetch } = useGetMyStudentHomework();
  const submitHw = useSubmitHomework();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<"active" | "done">("active");
  const [submitting, setSubmitting] = useState<Homework | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [audioUrl, setAudioUrl] = useState("");

  const homework = data?.homework ?? [];
  const now = Date.now();
  const active = homework.filter((h) => h.status !== "مكتمل");
  const done = homework.filter((h) => h.status === "مكتمل");
  const overdueCount = active.filter(
    (h) =>
      h.status === "متأخر" ||
      (h.dueDate ? new Date(h.dueDate).getTime() < now : false),
  ).length;

  const list = tab === "active" ? active : done;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitting) return;
    if (submitting.audioRequired && !audioUrl.trim()) {
      toast({
        variant: "destructive",
        title: "التسجيل الصوتي مطلوب",
        description: "هذا الواجب يتطلب إرفاق تسجيل صوتي للتلاوة",
      });
      return;
    }
    try {
      await submitHw.mutateAsync({
        id: submitting.id,
        data: {
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...(audioUrl.trim() ? { audioUrl: audioUrl.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getGetMyStudentHomeworkQueryKey() });
      qc.invalidateQueries({
        queryKey: getGetHomeworkSubmissionsQueryKey(submitting.id),
      });
      toast({ title: "تم تسليم الواجب بنجاح" });
      setSubmitting(null);
      setNotes("");
      setAudioUrl("");
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تأكد من صحة البيانات";
      toast({
        variant: "destructive",
        title: "تعذر تسليم الواجب",
        description: msg,
      });
    }
  };

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="الواجبات"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <StatCard icon={ClipboardList} value={active.length} label="واجبات نشطة" />
          <StatCard
            icon={AlertTriangle}
            value={overdueCount}
            label="متأخرة"
            color="text-red-400"
            borderColor="border-red-500/20"
          />
          <StatCard
            icon={CheckCircle}
            value={done.length}
            label="مكتملة"
            color="text-emerald-400"
            borderColor="border-emerald-500/20"
          />
        </div>

        <TabBar
          tabs={[
            { label: "النشطة", value: "active", count: active.length },
            { label: "المكتملة", value: "done", count: done.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 bg-[#162F20] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            title={
              tab === "active"
                ? "لا توجد واجبات نشطة"
                : "لا توجد واجبات مكتملة بعد"
            }
          />
        ) : (
          <div className="space-y-3">
            {list.map((hw) => {
              const isOverdue =
                hw.status !== "مكتمل" &&
                (hw.status === "متأخر" ||
                  (hw.dueDate ? new Date(hw.dueDate).getTime() < now : false));
              const expanded = expandedId === hw.id;
              return (
                <DashCard key={hw.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[#F0E6D3] font-bold text-sm">{hw.title}</h3>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${
                            priorityStyle[hw.priority] ?? priorityStyle["متوسطة"]
                          }`}
                        >
                          {hw.priority}
                        </span>
                        {isOverdue && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full border bg-red-500/15 border-red-500/30 text-red-400 font-bold">
                            متأخر
                          </span>
                        )}
                      </div>
                      <p className="text-[#C8B89A]/55 text-xs">
                        {hw.surah ?? "—"} · المعلم: {hw.teacherName ?? "—"} · الموعد:{" "}
                        {formatDueDate(hw.dueDate)}
                      </p>
                      {hw.instructions && (
                        <p className="text-[#C8B89A]/80 text-xs mt-1 leading-relaxed">
                          {hw.instructions}
                        </p>
                      )}
                      {hw.audioRequired && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#C9A84C] mt-1">
                          <Mic className="w-3.5 h-3.5" /> يتطلب تسجيلاً صوتياً
                        </span>
                      )}
                    </div>

                    {tab === "active" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitting(hw);
                          setNotes("");
                          setAudioUrl("");
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] transition-colors shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" /> تسليم الواجب
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : hw.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C9A84C] text-xs font-bold shrink-0"
                      >
                        {expanded ? (
                          <>
                            إخفاء التسليم <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            عرض تسليمي <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {tab === "done" && expanded && (
                    <div className="pt-3 border-t border-[#C9A84C]/10">
                      <MySubmissionsList homeworkId={hw.id} />
                    </div>
                  )}

                  {hw.teacherFeedback && (
                    <div className="bg-emerald-500/8 border border-emerald-500/20 rounded-xl px-4 py-3 text-xs text-emerald-300">
                      <span className="font-bold">ملاحظة المعلم: </span>
                      {hw.teacherFeedback}
                    </div>
                  )}
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {submitting && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">
                تسليم الواجب: {submitting.title}
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSubmitting(null)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                ملاحظات التسليم
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="اكتب أي ملاحظات لمعلمك حول الحفظ أو المراجعة..."
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>

            <AudioRecorder
              value={audioUrl}
              onChange={setAudioUrl}
              required={Boolean(submitting.audioRequired)}
            />

            <button
              type="submit"
              disabled={submitHw.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {submitHw.isPending ? "جارٍ التسليم..." : "تأكيد التسليم"}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
