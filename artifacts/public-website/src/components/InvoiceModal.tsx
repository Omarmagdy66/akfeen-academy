import { useEffect } from "react";
import { X, Printer, Receipt } from "lucide-react";
import {
  useGetPaymentInvoice,
  getGetPaymentInvoiceQueryKey,
} from "@workspace/api-client-react";
import { formatArabicDate } from "@/lib/apiHelpers";
import AkfeenLogo from "@/components/AkfeenLogo";

const providerLabels: Record<string, string> = {
  bank_transfer: "تحويل بنكي",
  stripe: "بطاقة ائتمانية (Stripe)",
  moyasar: "مدى / بطاقة (Moyasar)",
  manual: "تسجيل يدوي بالإدارة",
};

const statusLabels: Record<string, { label: string; cls: string }> = {
  paid: {
    label: "مدفوعة",
    cls: "bg-emerald-500/15 border-emerald-500/35 text-emerald-400",
  },
  pending: {
    label: "قيد المراجعة",
    cls: "bg-[#C9A84C]/15 border-[#C9A84C]/35 text-[#C9A84C]",
  },
  failed: {
    label: "فشلت",
    cls: "bg-red-500/15 border-red-500/35 text-red-400",
  },
  refunded: {
    label: "مستردة",
    cls: "bg-blue-500/15 border-blue-500/35 text-blue-400",
  },
};

export default function InvoiceModal({
  paymentId,
  onClose,
}: {
  paymentId: number | null;
  onClose: () => void;
}) {
  const { data, isLoading, isError } = useGetPaymentInvoice(paymentId ?? 0, {
    query: {
      queryKey: getGetPaymentInvoiceQueryKey(paymentId ?? 0),
      enabled: paymentId !== null && paymentId > 0,
    },
  });

  useEffect(() => {
    if (paymentId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [paymentId, onClose]);

  if (paymentId === null) return null;

  const inv = data?.invoice;
  const st = inv ? (statusLabels[inv.status] ?? statusLabels.pending) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      className="print-modal-root fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2 sm:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="print-modal-sheet w-full max-w-xl bg-[#0D2318] border border-[#C9A84C]/30 rounded-2xl overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#C9A84C]/15 flex items-center justify-between gap-2 print:hidden">
          <div
            id="invoice-modal-title"
            className="flex items-center gap-2 text-[#F0E6D3] font-bold text-sm"
          >
            <Receipt className="w-4 h-4 text-[#C9A84C]" />
            فاتورة اشتراك
          </div>
          <div className="flex items-center gap-2">
            {inv && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg btn-gold text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" /> طباعة / PDF
              </button>
            )}
            <button
              type="button"
              aria-label="إغلاق"
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center rounded-lg text-[#C8B89A]/80 hover:text-[#F0E6D3] hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-6 overflow-y-auto bg-[#0B1F14] text-[#F0E6D3]">
          {isLoading ? (
            <div className="h-48 bg-[#162F20] rounded-xl animate-pulse" />
          ) : isError || !inv ? (
            <p className="text-center text-red-400 text-sm py-8">
              تعذر تحميل تفاصيل الفاتورة.
            </p>
          ) : (
            <div className="space-y-5 sm:space-y-6 border border-[#C9A84C]/25 rounded-2xl p-4 sm:p-6 bg-[#162F20]">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#C9A84C]/20 pb-4">
                <div className="flex items-start gap-3 min-w-0">
                  <AkfeenLogo variant="mark" size="sm" />
                  <div className="min-w-0">
                    <h2 className="naskh text-xl sm:text-2xl font-bold text-[#C9A84C]">
                      {inv.academyName}
                    </h2>
                    <div
                      className="text-xs text-[#C8B89A]/80 mt-1 flex flex-col sm:flex-row sm:flex-wrap gap-x-2"
                      dir="ltr"
                    >
                      <span className="break-all">{inv.academyEmail}</span>
                      <span className="hidden sm:inline">·</span>
                      <span>{inv.academyPhone}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right sm:text-left shrink-0">
                  <p className="text-xs text-[#C8B89A]/80">رقم الفاتورة</p>
                  <p dir="ltr" className="font-mono font-bold text-sm text-[#F0E6D3] break-all">
                    {inv.invoiceNumber}
                  </p>
                  {st && (
                    <span
                      className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${st.cls}`}
                    >
                      {st.label}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 sm:gap-4 text-xs">
                <div className="bg-[#0B1F14] rounded-xl p-3.5 border border-[#C9A84C]/10 space-y-1 min-w-0">
                  <p className="text-[#C9A84C] font-bold">بيانات الطالب</p>
                  <p className="text-[#F0E6D3] font-bold">{inv.studentName}</p>
                  <p className="text-[#C8B89A]/80 break-all" dir="ltr">
                    {inv.studentEmail}
                  </p>
                  {inv.payerName !== inv.studentName && (
                    <p className="text-[#C8B89A]/80">دافع الفاتورة: {inv.payerName}</p>
                  )}
                </div>
                <div className="bg-[#0B1F14] rounded-xl p-3.5 border border-[#C9A84C]/10 space-y-1 min-w-0">
                  <p className="text-[#C9A84C] font-bold">تفاصيل الدفع</p>
                  <p className="text-[#C8B89A]">
                    تاريخ الإصدار: {formatArabicDate(inv.createdAt)}
                  </p>
                  {inv.paidAt && (
                    <p className="text-emerald-400">
                      تاريخ السداد: {formatArabicDate(inv.paidAt)}
                    </p>
                  )}
                  <p className="text-[#C8B89A]">
                    الطريقة: {providerLabels[inv.provider] ?? inv.provider}
                  </p>
                  {inv.providerRef && (
                    <p className="text-[#C8B89A]/80 break-all" dir="ltr">
                      Ref: {inv.providerRef}
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-[#0B1F14] rounded-xl border border-[#C9A84C]/15 overflow-x-auto">
                <table className="w-full text-xs text-right min-w-[280px]">
                  <thead className="bg-[#0D2317] text-[#C8B89A]/80">
                    <tr>
                      <th className="px-4 py-3">البند</th>
                      <th className="px-4 py-3 text-end whitespace-nowrap">المبلغ</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-[#C9A84C]/10">
                      <td className="px-4 py-3 font-bold text-[#F0E6D3]">
                        {inv.packageName
                          ? `اشتراك شهري — باقة ${inv.packageName}`
                          : "اشتراك في أكاديمية عاكفين"}
                      </td>
                      <td className="px-4 py-3 text-end font-bold text-[#C9A84C] whitespace-nowrap">
                        {Number(inv.amount)} {inv.currency}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#C9A84C]/25 bg-[#0D2317]">
                      <td className="px-4 py-3 font-bold text-[#F0E6D3]">الإجمالي</td>
                      <td className="px-4 py-3 text-end text-base font-black text-[#C9A84C] whitespace-nowrap">
                        {Number(inv.amount)} {inv.currency}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {inv.notes && (
                <p className="text-xs text-[#C8B89A]/85 bg-[#0B1F14] rounded-xl p-3 border border-[#C9A84C]/10 break-words">
                  <strong className="text-[#C9A84C]">ملاحظات: </strong>
                  {inv.notes}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
