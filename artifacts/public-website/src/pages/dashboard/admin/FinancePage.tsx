import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  Wallet,
  Receipt,
  Award,
  Plus,
  X,
  CheckCircle,
  ExternalLink,
  Trash2,
  Eye,
  Save,
} from "lucide-react";
import {
  useListAdminPayments,
  useCreateAdminPayment,
  useUpdateAdminPayment,
  useListAdminPayouts,
  useCreateAdminPayout,
  useUpdateAdminPayout,
  useUpdateTeacherRate,
  useListCertificates,
  useIssueCertificate,
  useDeleteCertificate,
  useListStudents,
  useListPackages,
  getListAdminPaymentsQueryKey,
  getListAdminPayoutsQueryKey,
  getListCertificatesQueryKey,
  type Certificate,
  type TeacherPayout,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import InvoiceModal from "@/components/InvoiceModal";
import CertificateCard from "@/components/CertificateCard";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { formatArabicShortDate } from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

const paymentStatusAr: Record<string, { label: string; cls: string }> = {
  paid: { label: "مدفوعة", cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400" },
  pending: { label: "معلقة", cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]" },
  failed: { label: "فشلت", cls: "bg-red-500/15 border-red-500/30 text-red-400" },
  refunded: { label: "مستردة", cls: "bg-blue-500/15 border-blue-500/30 text-blue-400" },
};

const payoutStatusAr: Record<string, { label: string; cls: string }> = {
  paid: { label: "مصروف", cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400" },
  pending: { label: "قيد الصرف", cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]" },
  cancelled: { label: "ملغي", cls: "bg-red-500/15 border-red-500/30 text-red-400" },
};

const providerAr: Record<string, string> = {
  bank_transfer: "تحويل بنكي",
  stripe: "Stripe",
  moyasar: "Moyasar",
  manual: "يدوي",
};

const categoryAr: Record<string, string> = {
  hifz: "حفظ القرآن",
  tajweed: "أحكام التجويد",
  khatmah: "ختمة وإجازة",
  juz: "إتمام جزء",
  reading: "تعلم القراءة",
  islamic: "دراسات إسلامية",
};

function errMsg(err: unknown): string {
  const e = err as { data?: { error?: string }; message?: string } | null;
  return e?.data?.error ?? e?.message ?? "حدث خطأ، حاول مرة أخرى";
}

export default function AdminFinancePage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<"payments" | "payouts" | "certificates">("payments");
  const [payFilter, setPayFilter] = useState<"all" | "pending" | "paid" | "failed" | "refunded">("all");
  const [invoicePaymentId, setInvoicePaymentId] = useState<number | null>(null);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  const {
    data: payData,
    isLoading: payLoading,
    isError: payError,
    refetch: payRefetch,
  } = useListAdminPayments(
    payFilter === "all" ? undefined : { status: payFilter },
  );
  const {
    data: payoutData,
    isLoading: payoutLoading,
    isError: payoutError,
    refetch: payoutRefetch,
  } = useListAdminPayouts();
  const {
    data: certData,
    isLoading: certLoading,
    isError: certError,
    refetch: certRefetch,
  } = useListCertificates();
  const { data: studentsData } = useListStudents();
  const { data: packagesData } = useListPackages();

  const createPayment = useCreateAdminPayment();
  const updatePayment = useUpdateAdminPayment();
  const createPayout = useCreateAdminPayout();
  const updatePayout = useUpdateAdminPayout();
  const updateRate = useUpdateTeacherRate();
  const issueCert = useIssueCertificate();
  const deleteCert = useDeleteCertificate();

  const students = studentsData?.students ?? [];
  const packages = packagesData?.packages ?? [];
  const payments = payData?.payments ?? [];
  const paySummary = payData?.summary;
  const payouts = payoutData?.payouts ?? [];
  const teachersPayroll = payoutData?.teachers ?? [];
  const certificates = certData?.certificates ?? [];

  // Modals state
  const [showNewPayment, setShowNewPayment] = useState(false);
  const [pStudentId, setPStudentId] = useState("");
  const [pPackageId, setPPackageId] = useState("");
  const [pAmount, setPAmount] = useState("");
  const [pProvider, setPProvider] = useState<"manual" | "bank_transfer">("manual");
  const [pStatus, setPStatus] = useState<"paid" | "pending">("paid");
  const [pRef, setPRef] = useState("");
  const [pNotes, setPNotes] = useState("");

  const [rateDrafts, setRateDrafts] = useState<Record<number, string>>({});
  const [showNewPayout, setShowNewPayout] = useState(false);
  const [poTeacherId, setPoTeacherId] = useState("");
  const [poStart, setPoStart] = useState("");
  const [poEnd, setPoEnd] = useState("");
  const [poBonus, setPoBonus] = useState("0");
  const [poRef, setPoRef] = useState("");
  const [poNotes, setPoNotes] = useState("");
  const [poMarkPaid, setPoMarkPaid] = useState(false);

  const [payingPayout, setPayingPayout] = useState<TeacherPayout | null>(null);
  const [payRefInput, setPayRefInput] = useState("");
  const [payNoteInput, setPayNoteInput] = useState("");

  const [showNewCert, setShowNewCert] = useState(false);
  const [cStudentId, setCStudentId] = useState("");
  const [cCategory, setCCategory] = useState<"hifz" | "tajweed" | "khatmah" | "juz" | "reading" | "islamic">("hifz");
  const [cTitle, setCTitle] = useState("");
  const [cGrade, setCGrade] = useState("ممتاز");
  const [cDesc, setCDesc] = useState("");

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createPayment.mutateAsync({
        data: {
          studentId: Number(pStudentId),
          packageId: Number(pPackageId),
          ...(pAmount.trim() !== "" ? { amount: Number(pAmount) } : {}),
          provider: pProvider,
          status: pStatus,
          ...(pRef.trim() ? { providerRef: pRef.trim() } : {}),
          ...(pNotes.trim() ? { notes: pNotes.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListAdminPaymentsQueryKey() });
      toast({ title: "تم تسجيل الدفعة بنجاح" });
      setShowNewPayment(false);
      setPStudentId("");
      setPPackageId("");
      setPAmount("");
      setPRef("");
      setPNotes("");
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر تسجيل الدفعة", description: errMsg(err) });
    }
  };

  const handlePaymentStatus = async (id: number, status: "paid" | "refunded") => {
    try {
      await updatePayment.mutateAsync({ id, data: { status } });
      qc.invalidateQueries({ queryKey: getListAdminPaymentsQueryKey() });
      toast({
        title:
          status === "paid"
            ? "تم تأكيد السداد وتفعيل الاشتراك وإرسال الإيصال"
            : "تم تحديد الدفعة كمستردة",
      });
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر تحديث الدفعة", description: errMsg(err) });
    }
  };

  const handleSaveRate = async (teacherId: number, currentRate: number) => {
    const raw = rateDrafts[teacherId] ?? String(currentRate);
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    try {
      await updateRate.mutateAsync({ id: teacherId, data: { sessionRate: val } });
      qc.invalidateQueries({ queryKey: getListAdminPayoutsQueryKey() });
      toast({ title: "تم تحديث سعر الجلسة للمعلم" });
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر تحديث السعر", description: errMsg(err) });
    }
  };

  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createPayout.mutateAsync({
        data: {
          teacherId: Number(poTeacherId),
          periodStart: new Date(`${poStart}T00:00:00.000Z`).toISOString(),
          periodEnd: new Date(`${poEnd}T23:59:59.999Z`).toISOString(),
          bonusAmount: Number(poBonus) || 0,
          ...(poRef.trim() ? { reference: poRef.trim() } : {}),
          ...(poNotes.trim() ? { notes: poNotes.trim() } : {}),
          markPaid: poMarkPaid,
        },
      });
      qc.invalidateQueries({ queryKey: getListAdminPayoutsQueryKey() });
      toast({ title: "تم إنشاء كشف المستحقات بنجاح" });
      setShowNewPayout(false);
      setPoTeacherId("");
      setPoStart("");
      setPoEnd("");
      setPoBonus("0");
      setPoRef("");
      setPoNotes("");
      setPoMarkPaid(false);
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر إنشاء الكشف", description: errMsg(err) });
    }
  };

  const handleConfirmPayoutPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingPayout) return;
    try {
      await updatePayout.mutateAsync({
        id: payingPayout.id,
        data: {
          status: "paid",
          reference: payRefInput.trim() || null,
          notes: payNoteInput.trim() || null,
        },
      });
      qc.invalidateQueries({ queryKey: getListAdminPayoutsQueryKey() });
      toast({ title: "تم صرف المستحقات وإشعار المعلم" });
      setPayingPayout(null);
      setPayRefInput("");
      setPayNoteInput("");
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر التحديث", description: errMsg(err) });
    }
  };

  const handleIssueCert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await issueCert.mutateAsync({
        data: {
          studentId: Number(cStudentId),
          category: cCategory,
          title: cTitle.trim(),
          grade: cGrade.trim() || "ممتاز",
          ...(cDesc.trim() ? { description: cDesc.trim() } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: getListCertificatesQueryKey() });
      toast({ title: "تم إصدار الشهادة وإرسال رابطها للطالب" });
      setShowNewCert(false);
      setCStudentId("");
      setCTitle("");
      setCDesc("");
      setPreviewCert(res.certificate);
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر إصدار الشهادة", description: errMsg(err) });
    }
  };

  const handleDeleteCert = async (id: number) => {
    try {
      await deleteCert.mutateAsync({ id });
      qc.invalidateQueries({ queryKey: getListCertificatesQueryKey() });
      toast({ title: "تم إلغاء الشهادة" });
    } catch (err) {
      toast({ variant: "destructive", title: "تعذر الإلغاء", description: errMsg(err) });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="المالية والرواتب والشهادات"
    >
      <div className="space-y-6">
        <TabBar
          tabs={[
            { label: "المدفوعات والفواتير", value: "payments", count: payments.length },
            { label: "مستحقات المعلمين", value: "payouts", count: payouts.length },
            { label: "الشهادات المعتمدة", value: "certificates", count: certificates.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {/* PAYMENTS TAB */}
        {tab === "payments" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={Wallet}
                value={`${paySummary?.totalRevenue ?? 0} ر.س`}
                label="إجمالي الإيرادات"
                color="text-emerald-400"
                borderColor="border-emerald-500/20"
              />
              <StatCard
                icon={CheckCircle}
                value={paySummary?.paidCount ?? 0}
                label="مدفوعات مكتملة"
              />
              <StatCard
                icon={Receipt}
                value={paySummary?.pendingCount ?? 0}
                label="مدفوعات معلقة"
                color="text-amber-400"
                borderColor="border-amber-500/20"
              />
              <StatCard
                icon={Wallet}
                value={`${paySummary?.pendingAmount ?? 0} ر.س`}
                label="قيمة المعلقات"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <select
                value={payFilter}
                onChange={(e) => setPayFilter(e.target.value as any)}
                className="bg-[#162F20] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3] w-fit"
              >
                <option value="all">جميع الحالات</option>
                <option value="pending">معلقة</option>
                <option value="paid">مدفوعة</option>
                <option value="refunded">مستردة</option>
                <option value="failed">فشلت</option>
              </select>

              <button
                type="button"
                onClick={() => setShowNewPayment(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] w-fit"
              >
                <Plus className="w-4 h-4" /> تسجيل دفعة جديدة
              </button>
            </div>

            {payLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : payError ? (
              <ErrorState onRetry={() => payRefetch()} />
            ) : payments.length === 0 ? (
              <EmptyState title="لا توجد مدفوعات مسجلة" />
            ) : (
              <DashCard>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-xs text-right">
                    <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                      <tr>
                        <th className="px-4 py-3">الفاتورة</th>
                        <th className="px-4 py-3">الطالب</th>
                        <th className="px-4 py-3">الباقة</th>
                        <th className="px-4 py-3">المبلغ</th>
                        <th className="px-4 py-3">الطريقة</th>
                        <th className="px-4 py-3">الحالة</th>
                        <th className="px-4 py-3">التاريخ</th>
                        <th className="px-4 py-3">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C9A84C]/10">
                      {payments.map((p) => {
                        const st = paymentStatusAr[p.status] ?? paymentStatusAr.pending;
                        return (
                          <tr key={p.id} className="hover:bg-white/5">
                            <td className="px-4 py-3 font-mono text-[#C9A84C]" dir="ltr">
                              {p.invoiceNumber}
                            </td>
                            <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                              {p.studentName ?? `#${p.studentId}`}
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]">
                              {p.packageName ?? "—"}
                            </td>
                            <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                              {Number(p.amount)} {p.currency}
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]">
                              {providerAr[p.provider] ?? p.provider}
                              {p.providerRef && (
                                <span className="block text-[10px] opacity-60" dir="ltr">
                                  {p.providerRef}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                                {st.label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]/70">
                              {formatArabicShortDate(p.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                {p.status === "pending" && (
                                  <button
                                    type="button"
                                    onClick={() => void handlePaymentStatus(p.id, "paid")}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold"
                                  >
                                    تأكيد وتفعيل
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setInvoicePaymentId(p.id)}
                                  className="px-2.5 py-1 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] font-bold"
                                >
                                  فاتورة PDF
                                </button>
                                {p.status === "paid" && (
                                  <button
                                    type="button"
                                    onClick={() => void handlePaymentStatus(p.id, "refunded")}
                                    className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/25 text-blue-400 font-bold"
                                  >
                                    استرداد
                                  </button>
                                )}
                              </div>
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
        )}

        {/* PAYOUTS TAB */}
        {tab === "payouts" && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowNewPayout(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E]"
              >
                <Plus className="w-4 h-4" /> إنشاء كشف مستحقات
              </button>
            </div>

            {payoutLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : payoutError ? (
              <ErrorState onRetry={() => payoutRefetch()} />
            ) : (
              <>
                <DashCard>
                  <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                    <h2 className="text-[#F0E6D3] font-bold text-sm">
                      أسعار الجلسات وملخص المعلمين
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-xs text-right">
                      <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                        <tr>
                          <th className="px-4 py-3">المعلم</th>
                          <th className="px-4 py-3">الجلسات المكتملة</th>
                          <th className="px-4 py-3">إجمالي المصروف</th>
                          <th className="px-4 py-3">سعر الجلسة (ر.س)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C9A84C]/10">
                        {teachersPayroll.map((t) => (
                          <tr key={t.id}>
                            <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                              {t.name}
                              <span className="block text-[10px] font-normal text-[#C8B89A]/55" dir="ltr">
                                {t.email}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[#C8B89A]">
                              {t.completedSessions}
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-400">
                              {t.totalPaid} ر.س
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  step="1"
                                  value={rateDrafts[t.id] ?? String(t.sessionRate)}
                                  onChange={(e) =>
                                    setRateDrafts((prev) => ({
                                      ...prev,
                                      [t.id]: e.target.value,
                                    }))
                                  }
                                  className="w-24 bg-[#0B1F14] border border-[#C9A84C]/25 rounded-lg px-2.5 py-1 text-xs text-[#F0E6D3]"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleSaveRate(t.id, t.sessionRate)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] font-bold"
                                >
                                  <Save className="w-3 h-3" /> حفظ
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </DashCard>

                <DashCard>
                  <div className="px-5 py-4 border-b border-[#C9A84C]/10">
                    <h2 className="text-[#F0E6D3] font-bold text-sm">سجل كشوف المستحقات</h2>
                  </div>
                  {payouts.length === 0 ? (
                    <EmptyState title="لا توجد كشوف مستحقات بعد" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-xs text-right">
                        <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                          <tr>
                            <th className="px-4 py-3">المعلم</th>
                            <th className="px-4 py-3">الفترة</th>
                            <th className="px-4 py-3">الجلسات</th>
                            <th className="px-4 py-3">المكافأة</th>
                            <th className="px-4 py-3">الإجمالي</th>
                            <th className="px-4 py-3">الحالة</th>
                            <th className="px-4 py-3">إجراء</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#C9A84C]/10">
                          {payouts.map((po) => {
                            const st = payoutStatusAr[po.status] ?? payoutStatusAr.pending;
                            return (
                              <tr key={po.id}>
                                <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                                  {po.teacherName ?? `#${po.teacherId}`}
                                </td>
                                <td className="px-4 py-3 text-[#C8B89A]">
                                  {formatArabicShortDate(po.periodStart)} – {formatArabicShortDate(po.periodEnd)}
                                </td>
                                <td className="px-4 py-3 text-[#C8B89A]">
                                  {po.sessionsCount} × {Number(po.ratePerSession)}
                                </td>
                                <td className="px-4 py-3 text-[#C8B89A]">
                                  {Number(po.bonusAmount)} ر.س
                                </td>
                                <td className="px-4 py-3 font-black text-[#C9A84C]">
                                  {Number(po.totalAmount)} {po.currency}
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                                    {st.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  {po.status === "pending" && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPayingPayout(po);
                                        setPayRefInput(po.reference ?? "");
                                        setPayNoteInput(po.notes ?? "");
                                      }}
                                      className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold"
                                    >
                                      تحديد كمدفوع
                                    </button>
                                  )}
                                  {po.status === "paid" && po.reference && (
                                    <span className="text-[10px] text-[#C8B89A]/60" dir="ltr">
                                      {po.reference}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </DashCard>
              </>
            )}
          </div>
        )}

        {/* CERTIFICATES TAB */}
        {tab === "certificates" && (
          <div className="space-y-5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowNewCert(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E]"
              >
                <Plus className="w-4 h-4" /> إصدار شهادة جديدة
              </button>
            </div>

            {certLoading ? (
              <div className="h-44 bg-[#162F20] rounded-2xl animate-pulse" />
            ) : certError ? (
              <ErrorState onRetry={() => certRefetch()} />
            ) : certificates.length === 0 ? (
              <EmptyState title="لم تُصدر شهادات بعد" />
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {certificates.map((c) => (
                  <DashCard key={c.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[#C9A84C] text-[11px] font-bold">
                          {categoryAr[c.category] ?? c.category}
                        </p>
                        <h3 className="text-[#F0E6D3] font-bold text-sm mt-0.5">
                          {c.title}
                        </h3>
                        <p className="text-[#C8B89A] text-xs mt-1">
                          الطالب: {c.studentName}
                        </p>
                      </div>
                      <Award className="w-5 h-5 text-[#C9A84C] shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#C8B89A]/60 font-mono" dir="ltr">
                      {c.verificationCode}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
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
                      <button
                        type="button"
                        aria-label="إلغاء الشهادة"
                        onClick={() => void handleDeleteCert(c.id)}
                        className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 mr-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </DashCard>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Invoice Modal */}
      <InvoiceModal
        paymentId={invoicePaymentId}
        onClose={() => setInvoicePaymentId(null)}
      />

      {/* Preview Certificate Modal */}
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

      {/* New Payment Modal */}
      {showNewPayment && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePayment}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">تسجيل دفعة جديدة</h3>
              <button type="button" onClick={() => setShowNewPayment(false)} className="text-[#C8B89A]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              required
              value={pStudentId}
              onChange={(e) => setPStudentId(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="">اختر الطالب...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              required
              value={pPackageId}
              onChange={(e) => setPPackageId(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="">اختر الباقة...</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({Number(p.priceMonthly)} ر.س)
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                placeholder="المبلغ (تلقائي)"
                value={pAmount}
                onChange={(e) => setPAmount(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              />
              <select
                value={pProvider}
                onChange={(e) => setPProvider(e.target.value as any)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              >
                <option value="manual">يدوي</option>
                <option value="bank_transfer">تحويل بنكي</option>
              </select>
            </div>
            <select
              value={pStatus}
              onChange={(e) => setPStatus(e.target.value as any)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="paid">مدفوعة (تفعيل فوري للاشتراك)</option>
              <option value="pending">معلقة</option>
            </select>
            <input
              type="text"
              placeholder="رقم المرجع (اختياري)"
              value={pRef}
              onChange={(e) => setPRef(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={2}
              placeholder="ملاحظات (اختياري)"
              value={pNotes}
              onChange={(e) => setPNotes(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
            />
            <button
              type="submit"
              disabled={createPayment.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold"
            >
              {createPayment.isPending ? "جارٍ الحفظ..." : "حفظ الدفعة"}
            </button>
          </form>
        </div>
      )}

      {/* New Payout Modal */}
      {showNewPayout && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePayout}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إنشاء كشف مستحقات معلم</h3>
              <button type="button" onClick={() => setShowNewPayout(false)} className="text-[#C8B89A]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              required
              value={poTeacherId}
              onChange={(e) => setPoTeacherId(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="">اختر المعلم...</option>
              {teachersPayroll.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.sessionRate} ر.س/جلسة)
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#C8B89A] mb-1">من تاريخ</label>
                <input
                  type="date"
                  required
                  value={poStart}
                  onChange={(e) => setPoStart(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#C8B89A] mb-1">إلى تاريخ</label>
                <input
                  type="date"
                  required
                  value={poEnd}
                  onChange={(e) => setPoEnd(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-xs text-[#F0E6D3]"
                />
              </div>
            </div>
            <input
              type="number"
              min={0}
              placeholder="مكافأة إضافية (ر.س)"
              value={poBonus}
              onChange={(e) => setPoBonus(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <input
              type="text"
              placeholder="مرجع التحويل (اختياري)"
              value={poRef}
              onChange={(e) => setPoRef(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <label className="flex items-center gap-2 text-xs text-[#C8B89A]">
              <input
                type="checkbox"
                checked={poMarkPaid}
                onChange={(e) => setPoMarkPaid(e.target.checked)}
                className="accent-[#C9A84C]"
              />
              تحديد الكشف كمدفوع وإشعار المعلم فوراً
            </label>
            <button
              type="submit"
              disabled={createPayout.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold"
            >
              {createPayout.isPending ? "جارٍ الإنشاء..." : "حساب وإنشاء الكشف"}
            </button>
          </form>
        </div>
      )}

      {/* Mark Payout Paid Modal */}
      {payingPayout && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPayoutPaid}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-sm p-6 space-y-3.5"
          >
            <h3 className="text-[#F0E6D3] font-bold text-sm">
              تأكيد صرف مبلغ {Number(payingPayout.totalAmount)} ر.س
            </h3>
            <input
              type="text"
              placeholder="رقم مرجع الحوالة البنكية"
              value={payRefInput}
              onChange={(e) => setPayRefInput(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={2}
              placeholder="ملاحظات"
              value={payNoteInput}
              onChange={(e) => setPayNoteInput(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPayingPayout(null)}
                className="flex-1 py-2 rounded-xl btn-outline-gold text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={updatePayout.isPending}
                className="flex-1 py-2 rounded-xl bg-emerald-500 text-[#0B1F14] text-xs font-bold"
              >
                تأكيد الصرف
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Certificate Modal */}
      {showNewCert && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleIssueCert}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">إصدار شهادة رسمية</h3>
              <button type="button" onClick={() => setShowNewCert(false)} className="text-[#C8B89A]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              required
              value={cStudentId}
              onChange={(e) => setCStudentId(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            >
              <option value="">اختر الطالب...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value as any)}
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
                value={cGrade}
                onChange={(e) => setCGrade(e.target.value)}
                className="bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2.5 text-sm text-[#F0E6D3]"
              />
            </div>
            <input
              type="text"
              required
              placeholder="عنوان الشهادة (مثال: إتمام حفظ جزء عم)"
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={2}
              placeholder="وصف إضافي (اختياري)"
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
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
    </DashboardLayout>
  );
}
