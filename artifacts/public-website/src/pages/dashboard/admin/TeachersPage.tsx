import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, X, Star } from "lucide-react";
import {
  useListTeachers,
  useCreateAdminUser,
  useUpdateAdminUser,
  useGetTeacherStudents,
  getListTeachersQueryKey,
  type TeacherSummary,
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

function RatingStars({ rating }: { rating: number | null | undefined }) {
  const pct = rating ?? 0;
  const outOfFive = pct / 20;
  const rounded = Math.round(outOfFive);
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${
            i < rounded ? "text-[#C9A84C] fill-[#C9A84C]" : "text-[#C8B89A]/25"
          }`}
        />
      ))}
      <span className="text-[11px] text-[#C8B89A]/70 mr-1">
        {outOfFive.toFixed(1)} ({pct}٪)
      </span>
    </div>
  );
}

function TeacherDrawer({
  teacher,
  onClose,
  onToggleActive,
}: {
  teacher: TeacherSummary;
  onClose: () => void;
  onToggleActive: (t: TeacherSummary) => Promise<void>;
}) {
  const { data, isLoading } = useGetTeacherStudents(teacher.id, {
    query: { enabled: Boolean(teacher.id) } as any,
  });
  const students = data?.students ?? [];
  const active = teacher.isActive ?? true;

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex justify-end">
      <div className="bg-[#0D2318] border-r border-[#C9A84C]/25 w-full max-w-md h-full overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <AvatarInitials name={teacher.name} size={11} />
            <div>
              <h3 className="text-[#F0E6D3] font-bold">{teacher.name}</h3>
              <p className="text-[#C8B89A]/55 text-xs">{teacher.email}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <RatingStars rating={teacher.rating} />
        {teacher.bio && <p className="text-xs text-[#C8B89A]/80 leading-relaxed">{teacher.bio}</p>}

        <button
          type="button"
          onClick={() => void onToggleActive(teacher)}
          className={`w-full py-2 rounded-xl border text-xs font-bold ${
            active
              ? "bg-red-500/10 border-red-500/30 text-red-400"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
          }`}
        >
          {active ? "إيقاف حساب المعلم" : "تفعيل حساب المعلم"}
        </button>

        <div className="border-t border-[#C9A84C]/10 pt-4">
          <h4 className="text-[#F0E6D3] text-xs font-bold mb-3">
            الطلاب المسندون ({students.length})
          </h4>
          {isLoading ? (
            <p className="text-xs text-[#C8B89A]/50">جارٍ التحميل...</p>
          ) : students.length === 0 ? (
            <p className="text-xs text-[#C8B89A]/50">لا يوجد طلاب مسندون لهذا المعلم حالياً.</p>
          ) : (
            <div className="space-y-2">
              {students.map((st) => (
                <div
                  key={st.id}
                  className="bg-[#162F20] rounded-xl px-3.5 py-2.5 border border-[#C9A84C]/10 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-[#F0E6D3]">{st.name}</span>
                  <span className="text-[#C8B89A]/60">{st.level ?? "—"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminTeachersPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useListTeachers();
  const createUser = useCreateAdminUser();
  const updateUser = useUpdateAdminUser();

  const [selected, setSelected] = useState<TeacherSummary | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [bio, setBio] = useState("");

  const teachers = data?.teachers ?? [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createUser.mutateAsync({
        data: {
          name: name.trim(),
          email: email.trim(),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          password,
          role: "teacher",
          ...(specialization.trim() ? { specialization: specialization.trim() } : {}),
          ...(bio.trim() ? { bio: bio.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListTeachersQueryKey() });
      toast({ title: "تم إضافة المعلم بنجاح" });
      setShowAdd(false);
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setSpecialization("");
      setBio("");
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إضافة المعلم",
        description: err?.data?.error ?? err?.message ?? "تحقق من البيانات",
      });
    }
  };

  const handleToggleActive = async (t: TeacherSummary) => {
    const nextActive = !(t.isActive ?? true);
    try {
      await updateUser.mutateAsync({ id: t.id, data: { isActive: nextActive } });
      qc.invalidateQueries({ queryKey: getListTeachersQueryKey() });
      setSelected({ ...t, isActive: nextActive });
      toast({ title: nextActive ? "تم تفعيل المعلم" : "تم إيقاف المعلم" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تغيير حالة الحساب",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="إدارة المعلمين"
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E]"
          >
            <Plus className="w-4 h-4" /> إضافة معلم
          </button>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : teachers.length === 0 ? (
          <EmptyState title="لا يوجد معلمون مسجلون بعد" />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {teachers.map((t) => {
              const active = t.isActive ?? true;
              return (
                <DashCard key={t.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarInitials name={t.name} size={10} />
                      <div className="min-w-0">
                        <h3 className="text-[#F0E6D3] font-bold text-sm truncate">{t.name}</h3>
                        <p className="text-[#C8B89A]/55 text-xs truncate">
                          {t.specialization ?? "تجويد وحفظ"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border font-bold shrink-0 ${
                        active
                          ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                          : "bg-red-500/10 border-red-500/25 text-red-400"
                      }`}
                    >
                      {active ? "نشط" : "موقوف"}
                    </span>
                  </div>

                  <RatingStars rating={t.rating} />

                  <div className="grid grid-cols-2 gap-2 text-center text-xs">
                    <div className="bg-[#0B1F14] rounded-xl py-2">
                      <p className="text-[#C9A84C] font-black">{t.totalStudents ?? 0}</p>
                      <p className="text-[#C8B89A]/50 text-[10px]">طالب</p>
                    </div>
                    <div className="bg-[#0B1F14] rounded-xl py-2">
                      <p className="text-blue-400 font-black">{t.sessionCount ?? 0}</p>
                      <p className="text-[#C8B89A]/50 text-[10px]">جلسة</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelected(t)}
                    className="w-full py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25"
                  >
                    عرض الملف والطلاب
                  </button>
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdd}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إضافة معلم جديد</h3>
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="email"
              required
              dir="ltr"
              placeholder="teacher@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="tel"
              dir="ltr"
              placeholder="رقم الجوال (اختياري)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="password"
              required
              minLength={8}
              dir="ltr"
              placeholder="كلمة المرور (8 أحرف على الأقل)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="text"
              placeholder="التخصص (مثال: تجويد وحفظ)"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={2}
              placeholder="نبذة عن المعلم"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <button
              type="submit"
              disabled={createUser.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {createUser.isPending ? "جارٍ الإضافة..." : "حفظ المعلم"}
            </button>
          </form>
        </div>
      )}

      {selected && (
        <TeacherDrawer
          teacher={selected}
          onClose={() => setSelected(null)}
          onToggleActive={handleToggleActive}
        />
      )}
    </DashboardLayout>
  );
}
