import { useState, useEffect } from "react";
import { User, Lock, Save, CheckCircle, Globe } from "lucide-react";
import { COMMON_TIMEZONES, getUserTimeZone, setUserTimeZone } from "@/lib/timezone";
import {
  useUpdateMe,
  useChangePassword,
  useGetMyStudentProfile,
  useGetMyTeacherProfile,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { DashCard, TabBar } from "@/components/dashboard/shared";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { studentNavItems } from "@/pages/dashboard/student/shared";
import { teacherNavItems } from "@/pages/dashboard/teacher/shared";
import { parentNavItems } from "@/pages/dashboard/parent/shared";
import { adminNavItems } from "@/pages/dashboard/admin/shared";

const roleConfig = {
  student: {
    navItems: studentNavItems,
    label: "طالب",
    badge: "text-[#C9A84C]",
  },
  teacher: {
    navItems: teacherNavItems,
    label: "معلم",
    badge: "text-blue-400",
  },
  parent: {
    navItems: parentNavItems,
    label: "ولي أمر",
    badge: "text-emerald-400",
  },
  admin: {
    navItems: adminNavItems,
    label: "مدير النظام",
    badge: "text-amber-400",
  },
};

export default function AccountSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const role = user?.role ?? "student";
  const cfg = roleConfig[role];

  const [tab, setTab] = useState<"profile" | "password">("profile");
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [level, setLevel] = useState("مبتدئ");
  const [specialization, setSpecialization] = useState("");
  const [bio, setBio] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const { data: studentData } = useGetMyStudentProfile({
    query: { enabled: role === "student" } as any,
  });
  const { data: teacherData } = useGetMyTeacherProfile({
    query: { enabled: role === "teacher" } as any,
  });

  const updateMe = useUpdateMe();
  const changePassword = useChangePassword();

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setPhone(user.phone ?? "");
    }
  }, [user]);

  useEffect(() => {
    if (studentData?.student?.level) {
      setLevel(studentData.student.level);
    }
  }, [studentData]);

  useEffect(() => {
    if (teacherData?.teacher) {
      setSpecialization(teacherData.teacher.specialization ?? "");
      setBio(teacherData.teacher.bio ?? "");
    }
  }, [teacherData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast({ variant: "destructive", title: "الاسم قصير جداً" });
      return;
    }
    try {
      await updateMe.mutateAsync({
        data: {
          name: name.trim(),
          phone: phone.trim(),
          ...(role === "student" ? { level } : {}),
          ...(role === "teacher"
            ? { specialization: specialization.trim(), bio: bio.trim() }
            : {}),
        },
      });
      await refreshUser();
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
      toast({ title: "تم تحديث الملف الشخصي بنجاح" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر حفظ التغييرات",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast({
        variant: "destructive",
        title: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "كلمتا المرور غير متطابقتين" });
      return;
    }
    try {
      await changePassword.mutateAsync({
        data: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({ title: "تم تغيير كلمة المرور بنجاح" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تغيير كلمة المرور",
        description: err?.data?.error ?? err?.message ?? "تأكد من كلمة المرور الحالية",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={cfg.navItems}
      roleLabel={cfg.label}
      roleBadgeClass={cfg.badge}
      pageTitle="حسابي وإعداداتي"
    >
      <div className="max-w-2xl space-y-5">
        <TabBar
          tabs={[
            { label: "الملف الشخصي", value: "profile" },
            { label: "تغيير كلمة المرور", value: "password" },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === "profile" && (
          <DashCard className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/25 flex items-center justify-center">
                <User className="w-5 h-5 text-[#C9A84C]" />
              </div>
              <div>
                <h2 className="text-[#F0E6D3] font-bold text-base">البيانات الشخصية</h2>
                <p className="text-[#C8B89A]/50 text-xs">{user?.email}</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                />
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  رقم الجوال
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+966 5x xxx xxxx"
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50 text-right"
                />
              </div>

              {role === "student" && (
                <div>
                  <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                    المستوى الحالي
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                  >
                    <option value="مبتدئ">مبتدئ</option>
                    <option value="مبتدئة">مبتدئة</option>
                    <option value="متوسط">متوسط</option>
                    <option value="متقدم">متقدم</option>
                  </select>
                </div>
              )}

              {role === "teacher" && (
                <>
                  <div>
                    <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                      التخصص
                    </label>
                    <input
                      type="text"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                      النبذة التعريفية
                    </label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={updateMe.isPending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {updateMe.isPending ? "جارٍ الحفظ..." : "حفظ التغييرات"}
                </button>
                {savedBanner && (
                  <span className="flex items-center gap-1 text-emerald-400 text-xs font-bold">
                    <CheckCircle className="w-4 h-4" /> تم الحفظ
                  </span>
                )}
              </div>
            </form>
          </DashCard>
        )}

        {tab === "password" && (
          <DashCard className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/25 flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#C9A84C]" />
              </div>
              <div>
                <h2 className="text-[#F0E6D3] font-bold text-base">تغيير كلمة المرور</h2>
                <p className="text-[#C8B89A]/50 text-xs">اختر كلمة مرور قوية لا تقل عن 8 أحرف</p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  كلمة المرور الحالية
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                />
              </div>
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                />
              </div>
              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                  تأكيد كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/50"
                />
              </div>
              <button
                type="submit"
                disabled={changePassword.isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] transition-colors disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                {changePassword.isPending ? "جارٍ التحديث..." : "تحديث كلمة المرور"}
              </button>
            </form>
          </DashCard>
        )}

        <DashCard className="p-6 mt-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center">
              <Globe className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-[#F0E6D3] font-bold text-base">المنطقة الزمنية لعرض المواعيد</h2>
              <p className="text-[#C8B89A]/55 text-xs">
                يتم تحويل مواعيد الحصص تلقائياً حسب منطقتك الزمنية المختارة
              </p>
            </div>
          </div>
          <select
            defaultValue={getUserTimeZone()}
            onChange={(e) => {
              setUserTimeZone(e.target.value);
              toast({ title: "تم تحديث المنطقة الزمنية بنجاح" });
            }}
            className="w-full sm:w-80 bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60"
          >
            {COMMON_TIMEZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label} ({z.id})
              </option>
            ))}
            {!COMMON_TIMEZONES.some((z) => z.id === getUserTimeZone()) && (
              <option value={getUserTimeZone()}>{getUserTimeZone()}</option>
            )}
          </select>
        </DashCard>
      </div>
    </DashboardLayout>
  );
}
