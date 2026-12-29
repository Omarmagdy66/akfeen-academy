import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save, Lock, ShieldCheck } from "lucide-react";
import {
  useGetAdminSettings,
  useUpdateAdminSettings,
  useChangePassword,
  getGetAdminSettingsQueryKey,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  TabBar,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useGetAdminSettings();
  const updateSettings = useUpdateAdminSettings();
  const changePassword = useChangePassword();

  const [tab, setTab] = useState<"academy" | "sessions" | "notifications" | "security">("academy");

  const [academyName, setAcademyName] = useState("");
  const [academyEmail, setAcademyEmail] = useState("");
  const [academyPhone, setAcademyPhone] = useState("");
  const [academyDescription, setAcademyDescription] = useState("");
  const [defaultSessionDuration, setDefaultSessionDuration] = useState(45);
  const [maxStudentsPerTeacher, setMaxStudentsPerTeacher] = useState(20);
  const [allowTrialBooking, setAllowTrialBooking] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifySessionReminder, setNotifySessionReminder] = useState(true);
  const [notifyHomework, setNotifyHomework] = useState(true);
  const [notifyEvaluation, setNotifyEvaluation] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    const s = data?.settings;
    if (!s) return;
    setAcademyName(s.academyName);
    setAcademyEmail(s.academyEmail);
    setAcademyPhone(s.academyPhone);
    setAcademyDescription(s.academyDescription);
    setDefaultSessionDuration(s.defaultSessionDuration);
    setMaxStudentsPerTeacher(s.maxStudentsPerTeacher);
    setAllowTrialBooking(s.allowTrialBooking);
    setNotifyEmail(s.notifyEmail);
    setNotifySessionReminder(s.notifySessionReminder);
    setNotifyHomework(s.notifyHomework);
    setNotifyEvaluation(s.notifyEvaluation);
  }, [data]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSettings.mutateAsync({
        data: {
          academyName: academyName.trim(),
          academyEmail: academyEmail.trim(),
          academyPhone: academyPhone.trim(),
          academyDescription: academyDescription.trim(),
          defaultSessionDuration: Number(defaultSessionDuration),
          maxStudentsPerTeacher: Number(maxStudentsPerTeacher),
          allowTrialBooking,
          notifyEmail,
          notifySessionReminder,
          notifyHomework,
          notifyEvaluation,
        },
      });
      qc.invalidateQueries({ queryKey: getGetAdminSettingsQueryKey() });
      toast({ title: "تم حفظ إعدادات الأكاديمية في قاعدة البيانات" });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر حفظ الإعدادات",
        description: err?.data?.error ?? err?.message ?? "تحقق من البيانات",
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast({ variant: "destructive", title: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" });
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
        description: err?.data?.error ?? err?.message ?? "تحقق من كلمة المرور الحالية",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="إعدادات الأكاديمية"
    >
      {isLoading ? (
        <div className="h-60 bg-[#162F20] rounded-2xl animate-pulse" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-5 max-w-3xl">
          <TabBar
            tabs={[
              { label: "الأكاديمية", value: "academy" },
              { label: "الجلسات", value: "sessions" },
              { label: "الإشعارات", value: "notifications" },
              { label: "الأمان", value: "security" },
            ]}
            active={tab}
            onChange={setTab}
          />

          {tab !== "security" ? (
            <DashCard className="p-6">
              <form onSubmit={handleSaveSettings} className="space-y-4">
                {tab === "academy" && (
                  <>
                    <div>
                      <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                        اسم الأكاديمية
                      </label>
                      <input
                        type="text"
                        required
                        value={academyName}
                        onChange={(e) => setAcademyName(e.target.value)}
                        className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                          البريد الرسمي
                        </label>
                        <input
                          type="email"
                          dir="ltr"
                          required
                          value={academyEmail}
                          onChange={(e) => setAcademyEmail(e.target.value)}
                          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                          رقم التواصل
                        </label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={academyPhone}
                          onChange={(e) => setAcademyPhone(e.target.value)}
                          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                        وصف الأكاديمية
                      </label>
                      <textarea
                        rows={3}
                        value={academyDescription}
                        onChange={(e) => setAcademyDescription(e.target.value)}
                        className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                      />
                    </div>
                  </>
                )}

                {tab === "sessions" && (
                  <>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                          المدة الافتراضية للجلسة (دقيقة)
                        </label>
                        <input
                          type="number"
                          min={15}
                          max={180}
                          value={defaultSessionDuration}
                          onChange={(e) => setDefaultSessionDuration(Number(e.target.value))}
                          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[#C8B89A] text-xs font-medium mb-1.5">
                          الحد الأقصى للطلاب لكل معلم
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={maxStudentsPerTeacher}
                          onChange={(e) => setMaxStudentsPerTeacher(Number(e.target.value))}
                          className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                        />
                      </div>
                    </div>
                    <label className="flex items-center justify-between bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl px-4 py-3 cursor-pointer">
                      <span className="text-sm text-[#F0E6D3]">السماح بحجز جلسة تجريبية</span>
                      <input
                        type="checkbox"
                        checked={allowTrialBooking}
                        onChange={(e) => setAllowTrialBooking(e.target.checked)}
                        className="accent-[#C9A84C] w-4 h-4"
                      />
                    </label>
                  </>
                )}

                {tab === "notifications" && (
                  <div className="space-y-3">
                    {[
                      { label: "تفعيل إشعارات البريد الإلكتروني", val: notifyEmail, set: setNotifyEmail },
                      { label: "تذكير تلقائي قبل الجلسات", val: notifySessionReminder, set: setNotifySessionReminder },
                      { label: "إشعارات الواجبات الجديدة", val: notifyHomework, set: setNotifyHomework },
                      { label: "إشعارات التقييمات الجديدة", val: notifyEvaluation, set: setNotifyEvaluation },
                    ].map((item) => (
                      <label
                        key={item.label}
                        className="flex items-center justify-between bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl px-4 py-3 cursor-pointer"
                      >
                        <span className="text-sm text-[#F0E6D3]">{item.label}</span>
                        <input
                          type="checkbox"
                          checked={item.val}
                          onChange={(e) => item.set(e.target.checked)}
                          className="accent-[#C9A84C] w-4 h-4"
                        />
                      </label>
                    ))}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={updateSettings.isPending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {updateSettings.isPending ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
                </button>
              </form>
            </DashCard>
          ) : (
            <div className="space-y-4">
              <DashCard className="p-5 flex items-center gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-[#F0E6D3] text-sm font-bold">الجلسة النشطة الحالية</p>
                  <p className="text-[#C8B89A]/60 text-xs mt-0.5">
                    {user?.name} · {user?.email} (محمية بكوكي HttpOnly مشفّر ومخزن في PostgreSQL)
                  </p>
                </div>
              </DashCard>

              <DashCard className="p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Lock className="w-4 h-4 text-[#C9A84C]" />
                  <h3 className="text-[#F0E6D3] font-bold text-sm">تغيير كلمة مرور المدير</h3>
                </div>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <input
                    type="password"
                    dir="ltr"
                    required
                    placeholder="كلمة المرور الحالية"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                  />
                  <input
                    type="password"
                    dir="ltr"
                    required
                    minLength={8}
                    placeholder="كلمة المرور الجديدة"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                  />
                  <input
                    type="password"
                    dir="ltr"
                    required
                    minLength={8}
                    placeholder="تأكيد كلمة المرور الجديدة"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                  />
                  <button
                    type="submit"
                    disabled={changePassword.isPending}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" /> تحديث كلمة المرور
                  </button>
                </form>
              </DashCard>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
