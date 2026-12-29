import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Wallet, Award, Plus, X, Eye, ExternalLink } from "lucide-react";
import {
  useGetMyTeacherPayouts,
  useGetMyTeacherStudents,
  useListCertificates,
  useIssueCertificate,
  getListCertificatesQueryKey,
  type Certificate,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CertificateCard from "@/components/CertificateCard";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { teacherNavItems } from "./shared";
import { formatArabicShortDate } from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

const payoutStatusAr: Record<string, { label: string; cls: string }> = {
  paid: { label: "مصروف", cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400" },
  pending: { label: "قيد الصرف", cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]" },
  cancelled: { label: "ملغي", cls: "bg-red-500/15 border-red-500/30 text-red-400" },
};

export default function TeacherEarningsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<"payouts" | "certificates">("payouts");
  const { data, isLoading, isError, refetch } = useGetMyTeacherPayouts();
  const { data: studentsData } = useGetMyTeacherStudents();
  const { data: certData } = useListCertificates();
  const issueCert = useIssueCertificate();

  const [showIssue, setShowIssue] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [category, setCategory] = useState<"hifz" | "tajweed" | "khatmah" | "juz" | "reading" | "islamic">("hifz");
  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState("ممتاز");
  const [description, setDescription] = useState("");
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  const summary = data?.summary;
  const payouts = data?.payouts ?? [];
  const students = studentsData?.students ?? [];
  const certificates = certData?.certificates ?? [];

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await issueCert.mutateAsync({
        data: {
          studentId: Number(studentId),
          category,
          title: title.trim(),
          grade: grade.trim() || "ممتاز",
          ...(description.trim() ? { description: description.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListCertificatesQueryKey() });
      toast({ title: "تم إصدار الشهادة للطالب بنجاح" });
      setShowIssue(false);
      setStudentId("");
      setTitle("");
      setDescription("");
      setPreviewCert(res.certificate);
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "تعذر إصدار الشهادة";
      toast({ variant: "destructive", title: msg });
    }
  };

  return (
    <DashboardLayout
      navItems={teacherNavItems}
      roleLabel="معلم"
      roleBadgeClass="text-blue-400"
      pageTitle="المستحقات والشهادات"
    >
      <div className="space-y-6">
        <TabBar
          tabs={[
            { label: "مستحقاتي المالية", value: "payouts" },
            { label: "شهادات طلابي", value: "certificates", count: certificates.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === "payouts" ? (
          isLoading ? (
            <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  icon={Wallet}
                  value={`${summary?.sessionRate ?? 50} ر.س`}
                  label="سعر الجلسة"
                />
                <StatCard
                  value={summary?.completedSessions ?? 0}
                  label="الجلسات المكتملة"
                  sub={`مدفوعة: ${summary?.paidSessions ?? 0}`}
                  color="text-blue-400"
                  borderColor="border-blue-500/20"
                />
                <StatCard
                  value={`${summary?.totalEarnedPaid ?? 0} ر.س`}
                  label="إجمالي المستلم"
                  color="text-emerald-400"
                  borderColor="border-emerald-500/20"
                />
                <StatCard
                  value={`${summary?.estimatedUnpaidAmount ?? 0} ر.س`}
                  label="الرصيد التقديري"
                  sub={`${summary?.unpaidSessions ?? 0} جلسات غير مصروفة`}
                />
              </div>

              <DashCard>
                <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                  <h2 className="text-[#F0E6D3] font-bold text-sm">سجل الدفعات والكشوف</h2>
                </div>
                {payouts.length === 0 ? (
                  <EmptyState title="لا توجد كشوف مستحقات بعد" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-xs text-right">
                      <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                        <tr>
                          <th className="px-4 py-3">الفترة</th>
                          <th className="px-4 py-3">الجلسات</th>
                          <th className="px-4 py-3">المكافأة</th>
                          <th className="px-4 py-3">الإجمالي</th>
                          <th className="px-4 py-3">الحالة</th>
                          <th className="px-4 py-3">المرجع</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C9A84C]/10">
                        {payouts.map((po) => {
                          const st = payoutStatusAr[po.status] ?? payoutStatusAr.pending;
                          return (
                            <tr key={po.id}>
                              <td className="px-4 py-3 text-[#C8B89A]">
                                {formatArabicShortDate(po.periodStart)} – {formatArabicShortDate(po.periodEnd)}
                              </td>
                              <td className="px-4 py-3 text-[#F0E6D3]">
                                {po.sessionsCount} × {Number(po.ratePerSession)}
                              </td>
                              <td className="px-4 py-3 text-[#C8B89A]">{Number(po.bonusAmount)} ر.س</td>
                              <td className="px-4 py-3 font-black text-[#C9A84C]">
                                {Number(po.totalAmount)} {po.currency}
                              </td>
                              <td className="px-4 py-3">
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                                  {st.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#C8B89A]/70 font-mono" dir="ltr">
                                {po.reference ?? "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </DashCard>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowIssue(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E]"
              >
                <Plus className="w-4 h-4" /> إصدار شهادة لطالب
              </button>
            </div>

            {certificates.length === 0 ? (
              <EmptyState title="لم تُصدر شهادات لطلابك بعد" />
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {certificates.map((c) => (
                  <DashCard key={c.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-[#F0E6D3] font-bold text-sm">{c.title}</h3>
                        <p className="text-xs text-[#C8B89A] mt-1">الطالب: {c.studentName}</p>
                        <p className="text-[11px] text-[#C9A84C] mt-0.5">التقدير: {c.grade}</p>
                      </div>
                      <Award className="w-5 h-5 text-[#C9A84C] shrink-0" />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewCert(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#0B1F14] text-xs font-bold"
                      >
                        <Eye className="w-3.5 h-3.5" /> عرض / PDF
                      </button>
                      <Link href={`/verify/${c.verificationCode}`}>
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold cursor-pointer">
                          <ExternalLink className="w-3 h-3" /> تحقق
                        </span>
                      </Link>
                    </div>
                  </DashCard>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {showIssue && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleIssue}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إصدار شهادة لطالب</h3>
              <button type="button" onClick={() => setShowIssue(false)} className="text-[#C8B89A]/60">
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
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="hifz">حفظ القرآن</option>
                <option value="tajweed">أحكام التجويد</option>
                <option value="khatmah">ختمة وإجازة</option>
                <option value="juz">إتمام جزء</option>
                <option value="reading">تعلم القراءة</option>
                <option value="islamic">دراسات إسلامية</option>
              </select>
              <input
                type="text"
                required
                placeholder="التقدير"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>
            <input
              type="text"
              required
              placeholder="عنوان الشهادة"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={2}
              placeholder="وصف إضافي (اختياري)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
            />
            <button
              type="submit"
              disabled={issueCert.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold"
            >
              {issueCert.isPending ? "جارٍ الإصدار..." : "إصدار الشهادة"}
            </button>
          </form>
        </div>
      )}

      {previewCert && (
        <div
          role="dialog"
          aria-modal="true"
          className="print-modal-root fixed inset-0 z-50 bg-black/80 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="print-modal-sheet my-auto w-full max-w-3xl bg-[#0D2318] border border-[#C9A84C]/30 rounded-2xl p-3 sm:p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end print:hidden">
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPreviewCert(null)}
                className="text-[#C8B89A]/70 hover:text-[#F0E6D3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <CertificateCard cert={previewCert} />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
