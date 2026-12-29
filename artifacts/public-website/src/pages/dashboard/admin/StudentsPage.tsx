import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Plus, X, Link2, Unlink, Save } from "lucide-react";
import {
  useListStudents,
  useListTeachers,
  useListAdminUsers,
  useListParentLinks,
  useCreateAdminUser,
  useUpdateAdminUser,
  useAssignStudentTeacher,
  useLinkParent,
  useUnlinkParent,
  getListStudentsQueryKey,
  getListTeachersQueryKey,
  getListParentLinksQueryKey,
  type StudentSummary,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  AvatarInitials,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { useToast } from "@/hooks/use-toast";

export default function AdminStudentsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useListStudents();
  const { data: teachersData } = useListTeachers();
  const { data: parentsData } = useListAdminUsers({ role: "parent" });
  const { data: linksData } = useListParentLinks();

  const createUser = useCreateAdminUser();
  const updateUser = useUpdateAdminUser();
  const assignTeacher = useAssignStudentTeacher();
  const linkParent = useLinkParent();
  const unlinkParent = useUnlinkParent();

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<StudentSummary | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [linkParentId, setLinkParentId] = useState("");

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newLevel, setNewLevel] = useState("مبتدئ");
  const [newTeacherId, setNewTeacherId] = useState("");

  const students = data?.students ?? [];
  const teachers = teachersData?.teachers ?? [];
  const parents = parentsData?.users ?? [];
  const links = linksData?.links ?? [];

  const teacherNameMap = new Map(teachers.map((t) => [t.id, t.name]));

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q)
    );
  });

  const openStudent = (s: StudentSummary) => {
    setSelected(s);
    setEditName(s.name);
    setEditPhone(s.phone ?? "");
    setAssignTeacherId(s.teacherId ? String(s.teacherId) : "");
    setLinkParentId("");
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createUser.mutateAsync({
        data: {
          name: newName.trim(),
          email: newEmail.trim(),
          ...(newPhone.trim() ? { phone: newPhone.trim() } : {}),
          password: newPassword,
          role: "student",
          level: newLevel,
          ...(newTeacherId ? { teacherId: Number(newTeacherId) } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListStudentsQueryKey() });
      qc.invalidateQueries({ queryKey: getListTeachersQueryKey() });
      toast({ title: "تم إضافة الطالب بنجاح" });
      setShowAdd(false);
      setNewName("");
      setNewEmail("");
      setNewPhone("");
      setNewPassword("");
      setNewTeacherId("");
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إضافة الطالب",
        description: err?.data?.error ?? err?.message ?? "تحقق من البيانات",
      });
    }
  };

  const handleSaveEdit = async () => {
    if (!selected) return;
    try {
      await updateUser.mutateAsync({
        id: selected.id,
        data: { name: editName.trim(), phone: editPhone.trim() },
      });
      qc.invalidateQueries({ queryKey: getListStudentsQueryKey() });
      setSelected({ ...selected, name: editName.trim(), phone: editPhone.trim() });
      toast({ title: "تم تحديث بيانات الطالب" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر التحديث",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleToggleActive = async (s: StudentSummary) => {
    const nextActive = !(s.isActive ?? true);
    try {
      await updateUser.mutateAsync({ id: s.id, data: { isActive: nextActive } });
      qc.invalidateQueries({ queryKey: getListStudentsQueryKey() });
      setSelected({ ...s, isActive: nextActive });
      toast({ title: nextActive ? "تم تفعيل حساب الطالب" : "تم إيقاف حساب الطالب" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تغيير حالة الحساب",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleAssignTeacher = async () => {
    if (!selected || !assignTeacherId) return;
    try {
      await assignTeacher.mutateAsync({
        id: selected.id,
        data: { teacherId: Number(assignTeacherId) },
      });
      qc.invalidateQueries({ queryKey: getListStudentsQueryKey() });
      qc.invalidateQueries({ queryKey: getListTeachersQueryKey() });
      setSelected({ ...selected, teacherId: Number(assignTeacherId) });
      toast({ title: "تم تعيين المعلم بنجاح" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تعيين المعلم",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleLinkParent = async () => {
    if (!selected || !linkParentId) return;
    try {
      await linkParent.mutateAsync({
        data: { studentId: selected.id, parentId: Number(linkParentId) },
      });
      qc.invalidateQueries({ queryKey: getListParentLinksQueryKey() });
      setLinkParentId("");
      toast({ title: "تم ربط ولي الأمر بالطالب" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر الربط",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleUnlinkParent = async (studentId: number, parentId: number) => {
    try {
      await unlinkParent.mutateAsync({ params: { studentId, parentId } });
      qc.invalidateQueries({ queryKey: getListParentLinksQueryKey() });
      toast({ title: "تم فك الربط" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر فك الربط",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const selectedLinks = selected
    ? links.filter((l) => l.studentId === selected.id)
    : [];

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="إدارة الطلاب"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#C8B89A]/40 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم أو البريد..."
              className="w-full bg-[#162F20] border border-[#C9A84C]/15 rounded-xl pr-10 pl-4 py-2.5 text-sm text-[#F0E6D3]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] shrink-0"
          >
            <Plus className="w-4 h-4" /> إضافة طالب
          </button>
        </div>

        {isLoading ? (
          <div className="h-60 bg-[#162F20] rounded-2xl animate-pulse" />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState title="لا يوجد طلاب مطابقون" />
        ) : (
          <DashCard>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-xs text-right">
                <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                  <tr>
                    <th className="px-4 py-3">الطالب</th>
                    <th className="px-4 py-3">المستوى</th>
                    <th className="px-4 py-3">المعلم</th>
                    <th className="px-4 py-3">الحالة</th>
                    <th className="px-4 py-3">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C9A84C]/10">
                  {filtered.map((s) => {
                    const active = s.isActive ?? true;
                    return (
                      <tr key={s.id} className="hover:bg-white/5">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <AvatarInitials name={s.name} size={8} />
                            <div>
                              <p className="font-bold text-[#F0E6D3]">{s.name}</p>
                              <p className="text-[#C8B89A]/50 text-[11px]">{s.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#C8B89A]/80">{s.level ?? "—"}</td>
                        <td className="px-4 py-3 text-[#F0E6D3]">
                          {s.teacherId ? (teacherNameMap.get(s.teacherId) ?? `#${s.teacherId}`) : "غير معيّن"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${
                              active
                                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                                : "bg-red-500/10 border-red-500/25 text-red-400"
                            }`}
                          >
                            {active ? "نشط" : "موقوف"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openStudent(s)}
                            className="text-[#C9A84C] font-bold hover:underline"
                          >
                            إدارة
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </DashCard>
        )}
      </div>

      {/* Add Student Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdd}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إضافة طالب جديد</h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowAdd(false)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="الاسم الكامل"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="email"
              required
              dir="ltr"
              placeholder="student@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="tel"
              dir="ltr"
              placeholder="رقم الجوال (اختياري)"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="password"
              required
              minLength={8}
              dir="ltr"
              placeholder="كلمة المرور (8 أحرف على الأقل)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newLevel}
                onChange={(e) => setNewLevel(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="مبتدئ">مبتدئ</option>
                <option value="مبتدئة">مبتدئة</option>
                <option value="متوسط">متوسط</option>
                <option value="متقدم">متقدم</option>
              </select>
              <select
                value={newTeacherId}
                onChange={(e) => setNewTeacherId(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="">بدون معلم حالياً</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={createUser.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {createUser.isPending ? "جارٍ الإضافة..." : "حفظ الطالب"}
            </button>
          </form>
        </div>
      )}

      {/* Student Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 z-50 flex justify-end">
          <div className="bg-[#0D2318] border-r border-[#C9A84C]/25 w-full max-w-md h-full overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <AvatarInitials name={selected.name} size={11} />
                <div>
                  <h3 className="text-[#F0E6D3] font-bold">{selected.name}</h3>
                  <p className="text-[#C8B89A]/55 text-xs">{selected.email}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSelected(null)}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 border-t border-[#C9A84C]/10 pt-4">
              <h4 className="text-[#F0E6D3] text-xs font-bold">تعديل البيانات الأساسية</h4>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
              />
              <input
                type="tel"
                dir="ltr"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="رقم الجوال"
                className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={updateUser.isPending}
                  onClick={() => void handleSaveEdit()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E]"
                >
                  <Save className="w-3.5 h-3.5" /> حفظ
                </button>
                <button
                  type="button"
                  disabled={updateUser.isPending}
                  onClick={() => void handleToggleActive(selected)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                    (selected.isActive ?? true)
                      ? "bg-red-500/10 border-red-500/30 text-red-400"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  }`}
                >
                  {(selected.isActive ?? true) ? "إيقاف الحساب" : "تفعيل الحساب"}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#C9A84C]/10 pt-4">
              <h4 className="text-[#F0E6D3] text-xs font-bold">تعيين المعلم</h4>
              <div className="flex gap-2">
                <select
                  value={assignTeacherId}
                  onChange={(e) => setAssignTeacherId(e.target.value)}
                  className="flex-1 bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                >
                  <option value="">اختر المعلم...</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!assignTeacherId || assignTeacher.isPending}
                  onClick={() => void handleAssignTeacher()}
                  className="px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25 disabled:opacity-40"
                >
                  تعيين
                </button>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#C9A84C]/10 pt-4">
              <h4 className="text-[#F0E6D3] text-xs font-bold">ربط ولي الأمر</h4>
              {selectedLinks.length > 0 && (
                <div className="space-y-1.5">
                  {selectedLinks.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between bg-[#162F20] rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="text-[#F0E6D3] font-bold">{l.parentName}</span>
                      <button
                        type="button"
                        onClick={() => void handleUnlinkParent(l.studentId, l.parentId)}
                        className="text-red-400 hover:underline inline-flex items-center gap-1"
                      >
                        <Unlink className="w-3 h-3" /> فك الربط
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <select
                  value={linkParentId}
                  onChange={(e) => setLinkParentId(e.target.value)}
                  className="flex-1 bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                >
                  <option value="">اختر ولي أمر...</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!linkParentId || linkParent.isPending}
                  onClick={() => void handleLinkParent()}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold disabled:opacity-40"
                >
                  <Link2 className="w-3.5 h-3.5" /> ربط
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
