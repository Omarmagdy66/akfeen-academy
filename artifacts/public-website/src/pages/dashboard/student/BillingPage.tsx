import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, Receipt, CheckCircle, X, Package, Tag } from "lucide-react";
import {
  useGetMyBilling,
  useGetPublicPackages,
  getGetMyBillingQueryKey,
  type Package as PackageType,
} from "@workspace/api-client-react";
import {
  createCheckoutWithCoupon,
  validateBillingCoupon,
  type ValidateCouponResponse,
} from "@/lib/campaignsApi";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import InvoiceModal from "@/components/InvoiceModal";
import {
  DashCard,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { studentNavItems } from "./shared";
import { formatArabicShortDate } from "@/lib/apiHelpers";
import { useToast } from "@/hooks/use-toast";

const subStatusAr: Record<string, { label: string; cls: string }> = {
  active: { label: "نشط", cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400" },
  pending_payment: { label: "بانتظار السداد", cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]" },
  cancelled: { label: "ملغي", cls: "bg-red-500/15 border-red-500/30 text-red-400" },
};

const payStatusAr: Record<string, { label: string; cls: string }> = {
  paid: { label: "مدفوعة", cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-400" },
  pending: { label: "قيد المراجعة", cls: "bg-[#C9A84C]/15 border-[#C9A84C]/30 text-[#C9A84C]" },
  failed: { label: "فشلت", cls: "bg-red-500/15 border-red-500/30 text-red-400" },
  refunded: { label: "مستردة", cls: "bg-blue-500/15 border-blue-500/30 text-blue-400" },
};

export default function StudentBillingPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useGetMyBilling();
  const { data: pkgData } = useGetPublicPackages();

  const [selectedPkg, setSelectedPkg] = useState<PackageType | null>(null);
  const [provider, setProvider] = useState<"bank_transfer" | "stripe" | "moyasar">("bank_transfer");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [invoiceId, setInvoiceId] = useState<number | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<ValidateCouponResponse | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [urlCouponBanner, setUrlCouponBanner] = useState<string | null>(null);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("coupon");
    if (code && code.trim()) {
      const normalized = code.trim().toUpperCase();
      setCouponInput(normalized);
      setUrlCouponBanner(normalized);
    }
  }, []);

  const subscriptions = data?.subscriptions ?? [];
  const payments = data?.payments ?? [];
  const gateways = data?.gateways;
  const packages = pkgData?.packages ?? [];
  const activeSub =
    subscriptions.find((s) => s.status === "active") ?? subscriptions[0] ?? null;

  const handleApplyCoupon = async (pkgId: number, codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await validateBillingCoupon(code, pkgId);
      setAppliedCoupon(res);
      toast({ title: `تم تطبيق الخصم: ${res.coupon.code}` });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : "كود الخصم غير صالح");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setSubmitting(true);
    try {
      const res = await createCheckoutWithCoupon({
        packageId: selectedPkg.id,
        provider,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(appliedCoupon ? { couponCode: appliedCoupon.coupon.code } : {}),
      });
      qc.invalidateQueries({ queryKey: getGetMyBillingQueryKey() });
      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }
      toast({
        title: "تم تسجيل طلب الاشتراك",
        description: `رقم الفاتورة: ${res.payment.invoiceNumber} — الإجمالي: ${Number(res.payment.amount)} ر.س`,
      });
      setSelectedPkg(null);
      setReference("");
      setNotes("");
      setAppliedCoupon(null);
      setCouponError(null);
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        title: err instanceof Error ? err.message : "تعذر إتمام الطلب",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      navItems={studentNavItems}
      roleLabel="طالب"
      roleBadgeClass="text-[#C9A84C]"
      pageTitle="الاشتراك والفواتير"
    >
      {isLoading ? (
        <div className="h-56 bg-[#162F20] rounded-2xl animate-pulse" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-6">
          {urlCouponBanner && (
            <DashCard className="p-4 border-[#C9A84C]/45 bg-[#C9A84C]/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#F0E6D3]">
                <Tag className="w-4 h-4 text-[#C9A84C]" />
                <span>
                  كود الخصم{" "}
                  <strong dir="ltr" className="font-mono text-[#E2C06E]">
                    {urlCouponBanner}
                  </strong>{" "}
                  جاهز للاستخدام! اختر باقة أدناه لتطبيقه.
                </span>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setUrlCouponBanner(null)}
                className="text-[#C8B89A]/60 hover:text-[#F0E6D3]"
              >
                <X className="w-4 h-4" />
              </button>
            </DashCard>
          )}
          {/* Active Subscription */}
          <DashCard className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5 text-[#C9A84C]" />
                </div>
                <div>
                  <p className="text-xs text-[#C8B89A]/60">حالة الاشتراك الحالي</p>
                  {activeSub ? (
                    <>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <h2 className="text-lg font-bold text-[#F0E6D3]">
                          باقة {activeSub.packageName}
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            (subStatusAr[activeSub.status] ?? subStatusAr.pending_payment).cls
                          }`}
                        >
                          {(subStatusAr[activeSub.status] ?? subStatusAr.pending_payment).label}
                        </span>
                      </div>
                      <p className="text-xs text-[#C8B89A]/70 mt-1">
                        {activeSub.sessionsPerWeek} جلسات أسبوعياً · {activeSub.sessionDurationMinutes} دقيقة ·{" "}
                        {Number(activeSub.priceMonthly)} ر.س/شهر
                        {activeSub.endDate && ` · ينتهي في ${formatArabicShortDate(activeSub.endDate)}`}
                      </p>
                    </>
                  ) : (
                    <h2 className="text-base font-bold text-[#F0E6D3] mt-1">
                      لا يوجد اشتراك نشط حالياً
                    </h2>
                  )}
                </div>
              </div>
            </div>
          </DashCard>

          {/* Packages */}
          <div className="space-y-3">
            <h2 className="text-[#F0E6D3] font-bold text-sm">الاشتراك أو التجديد</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {packages.map((pkg) => (
                <DashCard key={pkg.id} className="p-5 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="text-[#F0E6D3] font-bold text-base">{pkg.name}</h3>
                    <p className="text-[#C8B89A]/70 text-xs mt-1">
                      {pkg.description || `${pkg.sessionsPerWeek} جلسات أسبوعياً (${pkg.sessionDurationMinutes} د)`}
                    </p>
                    <p className="text-2xl font-black text-[#C9A84C] mt-3">
                      {Number(pkg.priceMonthly)}{" "}
                      <span className="text-xs font-normal text-[#C8B89A]">ر.س/شهر</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPkg(pkg);
                      setProvider("bank_transfer");
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-xs font-bold hover:bg-[#E2C06E] inline-flex items-center justify-center gap-1.5"
                  >
                    <CreditCard className="w-3.5 h-3.5" /> اختيار الباقة والدفع
                  </button>
                </DashCard>
              ))}
            </div>
          </div>

          {/* Payment History */}
          <DashCard>
            <div className="px-5 py-4 border-b border-[#C9A84C]/10 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#C9A84C]" />
              <h2 className="text-[#F0E6D3] font-bold text-sm">سجل المدفوعات والفواتير</h2>
            </div>
            {payments.length === 0 ? (
              <EmptyState title="لا توجد فواتير بعد" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs text-right">
                  <thead className="bg-[#0B1F14]/70 text-[#C8B89A]/60">
                    <tr>
                      <th className="px-4 py-3">رقم الفاتورة</th>
                      <th className="px-4 py-3">الباقة</th>
                      <th className="px-4 py-3">المبلغ</th>
                      <th className="px-4 py-3">الحالة</th>
                      <th className="px-4 py-3">التاريخ</th>
                      <th className="px-4 py-3">الفاتورة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C9A84C]/10">
                    {payments.map((p) => {
                      const st = payStatusAr[p.status] ?? payStatusAr.pending;
                      return (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-mono text-[#C9A84C]" dir="ltr">
                            {p.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 text-[#F0E6D3]">{p.packageName ?? "—"}</td>
                          <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                            {Number(p.amount)} {p.currency}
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
                            <button
                              type="button"
                              onClick={() => setInvoiceId(p.id)}
                              className="px-3 py-1 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] font-bold"
                            >
                              عرض / PDF
                            </button>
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
      )}

      {/* Checkout Modal */}
      {selectedPkg && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCheckout}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">
                الاشتراك في باقة {selectedPkg.name}
              </h3>
              <button type="button" onClick={() => setSelectedPkg(null)} className="text-[#C8B89A]/60">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Discount Coupon Box */}
            <div className="p-3 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 space-y-2">
              <label className="text-[11px] font-bold text-[#C9A84C] flex items-center gap-1">
                <Tag className="w-3.5 h-3.5" /> كود الخصم (اختياري)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    setAppliedCoupon(null);
                    setCouponError(null);
                  }}
                  placeholder="مثال: RAMADAN20"
                  className="flex-1 bg-[#0D2318] border border-[#C9A84C]/20 rounded-lg px-3 py-1.5 text-xs font-mono text-[#E2C06E]"
                />
                <button
                  type="button"
                  disabled={validatingCoupon || !couponInput.trim()}
                  onClick={() => void handleApplyCoupon(selectedPkg.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#C9A84C]/20 border border-[#C9A84C]/40 text-[#E2C06E] text-xs font-bold hover:bg-[#C9A84C]/30 disabled:opacity-50"
                >
                  {validatingCoupon ? "..." : "تطبيق"}
                </button>
              </div>
              {couponError && (
                <p className="text-[11px] text-red-400">{couponError}</p>
              )}
              {appliedCoupon ? (
                <div className="pt-1.5 border-t border-[#C9A84C]/10 flex items-center justify-between text-xs">
                  <span className="text-emerald-300 font-bold">
                    تم خصم {appliedCoupon.discountAmount} ر.س ({appliedCoupon.coupon.code})
                  </span>
                  <span>
                    <span className="line-through text-[#C8B89A]/50 ml-1.5">
                      {appliedCoupon.originalAmount}
                    </span>
                    <strong className="text-[#E2C06E]">
                      {appliedCoupon.finalAmount} ر.س
                    </strong>
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-[#C8B89A]/60">
                  الإجمالي: {Number(selectedPkg.priceMonthly)} ر.س/شهر
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-[#C9A84C]/25 bg-[#0B1F14] cursor-pointer">
                <input
                  type="radio"
                  checked={provider === "bank_transfer"}
                  onChange={() => setProvider("bank_transfer")}
                  className="accent-[#C9A84C]"
                />
                <div className="text-xs">
                  <p className="text-[#F0E6D3] font-bold">تحويل بنكي (متاح الآن)</p>
                  <p className="text-[#C8B89A]/60">تأكيد سريع وتفعيل من الإدارة</p>
                </div>
              </label>

              <label
                className={`flex items-center gap-3 p-3 rounded-xl border border-[#C9A84C]/15 bg-[#0B1F14] ${
                  gateways?.stripeEnabled ? "cursor-pointer" : "opacity-55 cursor-not-allowed"
                }`}
              >
                <input
                  type="radio"
                  disabled={!gateways?.stripeEnabled}
                  checked={provider === "stripe"}
                  onChange={() => setProvider("stripe")}
                  className="accent-[#C9A84C]"
                />
                <div className="text-xs">
                  <p className="text-[#F0E6D3] font-bold">
                    بطاقة ائتمانية (Stripe){" "}
                    {!gateways?.stripeEnabled && "— غير مفعّلة بالبيئة الحالية"}
                  </p>
                </div>
              </label>

              <label
                className={`flex items-center gap-3 p-3 rounded-xl border border-[#C9A84C]/15 bg-[#0B1F14] ${
                  gateways?.moyasarEnabled ? "cursor-pointer" : "opacity-55 cursor-not-allowed"
                }`}
              >
                <input
                  type="radio"
                  disabled={!gateways?.moyasarEnabled}
                  checked={provider === "moyasar"}
                  onChange={() => setProvider("moyasar")}
                  className="accent-[#C9A84C]"
                />
                <div className="text-xs">
                  <p className="text-[#F0E6D3] font-bold">
                    مدى / Apple Pay (Moyasar){" "}
                    {!gateways?.moyasarEnabled && "— غير مفعّلة بالبيئة الحالية"}
                  </p>
                </div>
              </label>
            </div>

            {provider === "bank_transfer" && (
              <div className="space-y-2.5">
                <div className="bg-[#162F20] border border-[#C9A84C]/15 rounded-xl p-3 text-xs text-[#C8B89A]">
                  <p className="text-[#C9A84C] font-bold mb-1">بيانات التحويل البنكي:</p>
                  <p>يرجى التحويل لحساب أكاديمية عاكفين وإدخال رقم المرجع أدناه لتسريع التفعيل.</p>
                </div>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="رقم مرجع الحوالة (اختياري)"
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
                />
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات إضافية (اختياري)"
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2 text-sm text-[#F0E6D3]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <CheckCircle className="w-4 h-4" />
              {submitting ? "جارٍ التنفيذ..." : "تأكيد طلب الاشتراك"}
            </button>
          </form>
        </div>
      )}

      <InvoiceModal paymentId={invoiceId} onClose={() => setInvoiceId(null)} />
    </DashboardLayout>
  );
}
