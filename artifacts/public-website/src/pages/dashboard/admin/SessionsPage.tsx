import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Plus, X, Video } from "lucide-react";
import {
  useListSessions,
  useListStudents,
  useListTeachers,
  useCreateAdminSession,
  useUpdateSession,
  useGetTeacherAvailability,
  getListSessionsQueryKey,
  getGetTeacherAvailabilityQueryKey,
  type Session,
  type UpdateSessionRequestStatus,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import {
  formatArabicDate,
  formatArabicTime,
  sessionStatusAr,
  sessionStatusStyle,
} from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

export default function AdminSessionsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useListSessions();
  const { data: studentsData } = useListStudents();
  const { data: teachersData } = useListTeachers();
  const createSession = useCreateAdminSession();
  const updateSession = useUpdateSession();

  const [tab, setTab] = useState<"all" | "scheduled" | "live" | "completed" | "cancelled">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Session | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState("");
  const [editMeetingUrl, setEditMeetingUrl] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [surah, setSurah] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");

  const selectedTeacherNum = teacherId ? Number(teacherId) : 0;
  const { data: teacherAvailData } = useGetTeacherAvailability(
    selectedTeacherNum,
    undefined,
    {
      query: {
        queryKey: getGetTeacherAvailabilityQueryKey(selectedTeacherNum),
        enabled: selectedTeacherNum > 0,
      },
    },
  );
  const teacherAvailSlots = teacherAvailData?.slots ?? [];
  const dayNames = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

  const sessions = data?.sessions ?? [];
  const students = studentsData?.students ?? [];
  const teachers = teachersData?.teachers ?? [];

  const studentNameMap = new Map(students.map((s) => [s.id, s.name]));
  const teacherNameMap = new Map(teachers.map((t) => [t.id, t.name]));

  const filtered = sessions.filter((s) => {
    const matchTab = tab === "all" || s.status === tab;
    const q = search.trim().toLowerCase();
    const sName = (s.studentId ? studentNameMap.get(s.studentId) : "") ?? "";
    const tName = (s.teacherId ? teacherNameMap.get(s.teacherId) : "") ?? "";
    const matchSearch =
      !q ||
      sName.toLowerCase().includes(q) ||
      tName.toLowerCase().includes(q) ||
      (s.surah ?? "").toLowerCase().includes(q);
    return matchTab && matchSearch;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !teacherId || !scheduledAt) return;
    try {
      await createSession.mutateAsync({
        data: {
          studentId: Number(studentId),
          teacherId: Number(teacherId),
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes: Number(durationMinutes),
          ...(surah.trim() ? { surah: surah.trim() } : {}),
          ...(meetingUrl.trim() ? { meetingUrl: meetingUrl.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
      toast({ title: "تم إنشاء الجلسة بنجاح" });
      setShowCreate(false);
      setStudentId("");
      setTeacherId("");
      setScheduledAt("");
      setSurah("");
      setMeetingUrl("");
      setDurationMinutes(45);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إنشاء الجلسة",
        description: err?.data?.error ?? err?.message ?? "تحقق من البيانات",
      });
    }
  };

  const handleUpdateStatus = async (status: UpdateSessionRequestStatus) => {
    if (!selected) return;
    try {
      const res = await updateSession.mutateAsync({
        id: selected.id,
        data: { status },
      });
      qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
      setSelected(res.session);
      toast({ title: `تم تحديث الحالة إلى ${sessionStatusAr[status]}` });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر التحديث",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleReschedule = async () => {
    if (!selected || !rescheduleAt) return;
    try {
      const res = await updateSession.mutateAsync({
        id: selected.id,
        data: { scheduledAt: new Date(rescheduleAt).toISOString() },
      });
      qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
      setSelected(res.session);
      setRescheduleAt("");
      toast({ title: "تم إعادة جدولة الجلسة" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إعادة الجدولة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleSaveMeetingUrl = async () => {
    if (!selected) return;
    try {
      const res = await updateSession.mutateAsync({
        id: selected.id,
        data: { meetingUrl: editMeetingUrl.trim() || null },
      });
      qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
      setSelected(res.session);
      toast({ title: "تم تحديث رابط القاعة بنجاح" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تحديث الرابط",
        description: err?.data?.error ?? err?.message ?? "تأكد أن الرابط يبدأ بـ https://",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="إدارة الجلسات"
    >
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <TabBar
            tabs={[
              { label: "الكل", value: "all", count: sessions.length },
              {
                label: "قادمة",
                value: "scheduled",
                count: sessions.filter((s) => s.status === "scheduled").length,
              },
              {
                label: "جارية",
                value: "live",
                count: sessions.filter((s) => s.status === "live").length,
              },
              {
                label: "مكتملة",
                value: "completed",
                count: sessions.filter((s) => s.status === "completed").length,
              },
              {
                label: "ملغاة",
                value: "cancelled",
                count: sessions.filter((s) => s.status === "cancelled").length,
              },
            ]}
            active={tab}
            onChange={setTab}
          />
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] shrink-0"
          >
            <Plus className="w-4 h-4" /> إنشاء جلسة
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#C8B89A]/40 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الطالب أو المعلم أو السورة..."
            className="w-full bg-[#162F20] border border-[#C9A84C]/15 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#F0E6D3]"
          />
        </div>

        {isLoading ? (
          <div className="h-56 bg-[#162F20] rounded-2xl animate-pulse" />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState title="لا توجد جلسات مطابقة" />
        ) : (
          <DashCard>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] text-xs text-right">
                <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                  <tr>
                    <th className="px-4 py-3">الطالب</th>
                    <th className="px-4 py-3">المعلم</th>
                    <th className="px-4 py-3">السورة</th>
                    <th className="px-4 py-3">الموعد</th>
                    <th className="px-4 py-3">الحالة</th>
                    <th className="px-4 py-3">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C9A84C]/10">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-white/5">
                      <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                        {s.studentId ? (studentNameMap.get(s.studentId) ?? `#${s.studentId}`) : "—"}
                      </td>
                      <td className="px-4 py-3 text-[#C8B89A]/80">
                        {s.teacherId ? (teacherNameMap.get(s.teacherId) ?? `#${s.teacherId}`) : "—"}
                      </td>
                      <td className="px-4 py-3 text-[#C8B89A]/80">{s.surah ?? "—"}</td>
                      <td className="px-4 py-3 text-[#C8B89A]/80">
                        {formatArabicDate(s.scheduledAt)} · {formatArabicTime(s.scheduledAt)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                            sessionStatusStyle[s.status] ?? sessionStatusStyle.scheduled
                          }`}
                        >
                          {sessionStatusAr[s.status] ?? s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(s);
                            setRescheduleAt("");
                            setEditMeetingUrl(s.meetingUrl ?? "");
                          }}
                          className="text-[#C9A84C] font-bold hover:underline"
                        >
                          إدارة
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DashCard>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إنشاء جلسة جديدة</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowCreate(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
            <select
              required
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="">اختر المعلم...</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {selectedTeacherNum > 0 && (
              <div className="bg-[#162F20] border border-[#C9A84C]/15 rounded-xl p-3 text-[11px] space-y-1">
                <p className="text-[#C9A84C] font-bold">أوقات توفر المعلم:</p>
                {teacherAvailSlots.length === 0 ? (
                  <p className="text-[#C8B89A]/50">لم يحدد المعلم أوقات توفر بعد.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {teacherAvailSlots.map((slot) => (
                      <span
                        key={slot.id}
                        className="px-2 py-0.5 rounded-full bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C8B89A]"
                      >
                        {dayNames[slot.dayOfWeek]} {slot.startTime}–{slot.endTime}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
            <input
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={15}
                max={120}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              />
              <input
                type="text"
                placeholder="السورة"
                value={surah}
                onChange={(e) => setSurah(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>
            <input
              type="url"
              dir="ltr"
              placeholder="رابط اجتماع مخصص https://... (اختياري)"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-xs text-[#F0E6D3]"
            />
            <button
              type="submit"
              disabled={createSession.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {createSession.isPending ? "جارٍ الإنشاء..." : "حفظ الجلسة"}
            </button>
          </form>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/70 z-50 flex justify-end">
          <div className="bg-[#0D2318] border-r border-[#C9A84C]/25 w-full max-w-md h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between">
              <h3 className="text-[#F0E6D3] font-bold">
                تفاصيل الجلسة #{selected.id}
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSelected(null)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-2 text-[#C8B89A]">
              <p><strong className="text-[#F0E6D3]">السورة:</strong> {selected.surah ?? "—"}</p>
              <p><strong className="text-[#F0E6D3]">الموعد:</strong> {formatArabicDate(selected.scheduledAt)} · {formatArabicTime(selected.scheduledAt)}</p>
              <p><strong className="text-[#F0E6D3]">المدة:</strong> {selected.durationMinutes} دقيقة</p>
              <p><strong className="text-[#F0E6D3]">الحالة:</strong> {sessionStatusAr[selected.status] ?? selected.status}</p>
              {selected.teacherNotes && (
                <div className="bg-[#162F20] rounded-xl p-3 border border-[#C9A84C]/10">
                  <p className="text-[#C9A84C] font-bold mb-1">ملاحظات المعلم</p>
                  <p>{selected.teacherNotes}</p>
                </div>
              )}
              {selected.homeworkAssigned && (
                <div className="bg-[#162F20] rounded-xl p-3 border border-[#C9A84C]/10">
                  <p className="text-[#C9A84C] font-bold mb-1">الواجب المسند</p>
                  <p>{selected.homeworkAssigned}</p>
                </div>
              )}
            </div>

            <div className="border-t border-[#C9A84C]/10 pt-4 space-y-2">
              <p className="text-xs font-bold text-[#F0E6D3]">تغيير الحالة</p>
              <div className="grid grid-cols-2 gap-2">
                {(["scheduled", "live", "completed", "cancelled"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={updateSession.isPending || selected.status === st}
                    onClick={() => void handleUpdateStatus(st)}
                    className={`py-2 rounded-xl border text-xs font-bold disabled:opacity-40 ${
                      sessionStatusStyle[st]
                    }`}
                  >
                    {sessionStatusAr[st]}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#C9A84C]/10 pt-4 space-y-2">
              <p className="text-xs font-bold text-[#F0E6D3]">إعادة الجدولة</p>
              <input
                type="datetime-local"
                value={rescheduleAt}
                onChange={(e) => setRescheduleAt(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
              />
              <button
                type="button"
                disabled={!rescheduleAt || updateSession.isPending}
                onClick={() => void handleReschedule()}
                className="w-full py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold disabled:opacity-40"
              >
                حفظ الموعد الجديد
              </button>
            </div>

            <div className="border-t border-[#C9A84C]/10 pt-4 space-y-2">
              <p className="text-xs font-bold text-[#F0E6D3]">القاعة المباشرة ورابط الاجتماع</p>
              <input
                type="url"
                dir="ltr"
                value={editMeetingUrl}
                onChange={(e) => setEditMeetingUrl(e.target.value)}
                placeholder="https://zoom.us/j/... (فارغ = قاعة الفيديو المباشرة المدمجة)"
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={updateSession.isPending}
                  onClick={() => void handleSaveMeetingUrl()}
                  className="flex-1 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25 disabled:opacity-40"
                >
                  حفظ الرابط
                </button>
                {selected.status !== "cancelled" && (
                  <Link href={`/dashboard/classroom/${selected.id}`}>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#0B1F14] text-xs font-bold hover:bg-emerald-400 cursor-pointer">
                      <Video className="w-3.5 h-3.5" /> دخول القاعة
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
