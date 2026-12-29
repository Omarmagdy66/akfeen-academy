import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Inbox,
  Mail,
  Phone,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  Trash2,
  X,
  Eye,
  Save,
} from "lucide-react";
import {
  useListAdminInquiries,
  useUpdateAdminInquiry,
  useDeleteAdminInquiry,
  getListAdminInquiriesQueryKey,
  type ContactInquiry,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  TabBar,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { useToast } from "@/hooks/use-toast";
import { formatArabicShortDate, formatArabicTime } from "@/lib/apiHelpers";

type InquiryTab = "all" | "new" | "in_progress" | "resolved";
type InquiryStatus = "new" | "in_progress" | "resolved";

const subjectLabels: Record<string, string> = {
  enrollment: "الاستفسار عن التسجيل",
  programs: "الاستفسار عن البرامج",
  packages: "الاستفسار عن الباقات",
  teacher: "طلب انضمام كمعلم",
  technical: "مشكلة تقنية",
  other: "موضوع آخر",
};

const statusLabels: Record<InquiryStatus, string> = {
  new: "جديد",
  in_progress: "قيد المتابعة",
  resolved: "تم الرد",
};

const statusStyles: Record<InquiryStatus, string> = {
  new: "bg-[#C9A84C]/15 border-[#C9A84C]/35 text-[#C9A84C]",
  in_progress: "bg-blue-500/15 border-blue-500/35 text-blue-400",
  resolved: "bg-emerald-500/15 border-emerald-500/35 text-emerald-400",
};

export default function AdminInquiriesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useListAdminInquiries();
  const updateInquiry = useUpdateAdminInquiry();
  const deleteInquiry = useDeleteAdminInquiry();

  const [tab, setTab] = useState<InquiryTab>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ContactInquiry | null>(null);
  const [editStatus, setEditStatus] = useState<InquiryStatus>("new");
  const [editNotes, setEditNotes] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const inquiries = data?.inquiries ?? [];

  const counts = useMemo(() => {
    const c = { all: inquiries.length, new: 0, in_progress: 0, resolved: 0 };
    for (const item of inquiries) {
      if (item.status === "new") c.new++;
      else if (item.status === "in_progress") c.in_progress++;
      else if (item.status === "resolved") c.resolved++;
    }
    return c;
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (tab !== "all" && item.status !== tab) return false;
      if (!q) return true;
      const subjectLabel = subjectLabels[item.subject] ?? item.subject;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        (item.phone ?? "").toLowerCase().includes(q) ||
        subjectLabel.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, tab, search]);

  const openDetail = (item: ContactInquiry) => {
    setSelected(item);
    setEditStatus(item.status as InquiryStatus);
    setEditNotes(item.adminNotes ?? "");
    setConfirmDelete(false);
  };

  const closeDetail = () => {
    setSelected(null);
    setConfirmDelete(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      const res = await updateInquiry.mutateAsync({
        id: selected.id,
        data: {
          status: editStatus,
          adminNotes: editNotes.trim() ? editNotes.trim() : null,
        },
      });
      qc.invalidateQueries({ queryKey: getListAdminInquiriesQueryKey() });
      setSelected(res.inquiry);
      toast({ title: "تم حفظ تحديثات الاستفسار بنجاح" });
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "حدث خطأ أثناء الحفظ";
      toast({
        variant: "destructive",
        title: "تعذر تحديث الاستفسار",
        description: msg,
      });
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await deleteInquiry.mutateAsync({ id: selected.id });
      qc.invalidateQueries({ queryKey: getListAdminInquiriesQueryKey() });
      toast({ title: "تم حذف الاستفسار" });
      closeDetail();
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string }; message?: string })?.data?.error ??
        (err as Error)?.message ??
        "حاول مرة أخرى";
      toast({
        variant: "destructive",
        title: "تعذر حذف الاستفسار",
        description: msg,
      });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="الاستفسارات وطلبات التواصل"
    >
      <div className="space-y-6" dir="rtl">
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Inbox}
            value={counts.all}
            label="إجمالي الاستفسارات"
          />
          <StatCard
            icon={AlertCircle}
            value={counts.new}
            label="جديد"
            color="text-[#C9A84C]"
            borderColor="border-[#C9A84C]/30"
          />
          <StatCard
            icon={Clock}
            value={counts.in_progress}
            label="قيد المتابعة"
            color="text-blue-400"
            borderColor="border-blue-500/25"
          />
          <StatCard
            icon={CheckCircle2}
            value={counts.resolved}
            label="تم الرد"
            color="text-emerald-400"
            borderColor="border-emerald-500/25"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <TabBar<InquiryTab>
            active={tab}
            onChange={setTab}
            tabs={[
              { label: "الكل", value: "all", count: counts.all },
              { label: "جديد", value: "new", count: counts.new },
              { label: "قيد المتابعة", value: "in_progress", count: counts.in_progress },
              { label: "تم الرد", value: "resolved", count: counts.resolved },
            ]}
          />
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#C9A84C]/60 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو البريد أو الموضوع..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#162F20] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 text-sm focus:outline-none focus:border-[#C9A84C]/60"
            />
          </div>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-[#162F20]/60 border border-[#C9A84C]/10 animate-pulse"
              />
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : filtered.length === 0 ? (
          <DashCard>
            <EmptyState
              emoji="✉️"
              title="لا توجد استفسارات"
              message={
                search.trim()
                  ? "لم يتم العثور على استفسارات مطابقة لبحثك."
                  : "ستظهر رسائل الزوار وطلبات الانضمام هنا فور إرسالها من الموقع."
              }
            />
          </DashCard>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const st = (item.status as InquiryStatus) || "new";
              return (
                <div
                  key={item.id}
                  className="bg-[#162F20] rounded-2xl p-5 border border-[#C9A84C]/15 hover:border-[#C9A84C]/35 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[#F0E6D3] font-bold text-sm">
                          {item.name}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusStyles[st] ?? statusStyles.new}`}
                        >
                          {statusLabels[st] ?? st}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C9A84C]">
                          {subjectLabels[item.subject] ?? item.subject}
                        </span>
                      </div>

                      <p className="text-[#C8B89A] text-xs line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#C8B89A]/60">
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          <Mail className="w-3.5 h-3.5 text-[#C9A84C]/70" />
                          {item.email}
                        </span>
                        {item.phone && (
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Phone className="w-3.5 h-3.5 text-[#C9A84C]/70" />
                            {item.phone}
                          </span>
                        )}
                        <span>
                          {formatArabicShortDate(item.createdAt)} •{" "}
                          {formatArabicTime(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => openDetail(item)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25 transition-colors shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      عرض ومتابعة
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
          onClick={closeDetail}
        >
          <div
            className="w-full max-w-xl bg-[#162F20] border border-[#C9A84C]/25 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#C9A84C]/15 flex items-center justify-between">
              <div>
                <h3 className="text-[#F0E6D3] font-bold text-base">
                  {selected.name}
                </h3>
                <p className="text-[#C9A84C] text-xs mt-0.5">
                  {subjectLabels[selected.subject] ?? selected.subject}
                </p>
              </div>
              <button
                onClick={closeDetail}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-[#C8B89A]/70 hover:text-[#F0E6D3] hover:bg-[#0B1F14]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 space-y-5 overflow-y-auto"
            >
              <div className="flex flex-wrap gap-3">
                <a
                  href={`mailto:${selected.email}`}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C] text-xs transition-colors"
                  dir="ltr"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C9A84C]" />
                  {selected.email}
                </a>
                {selected.phone && (
                  <a
                    href={`tel:${selected.phone}`}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C] text-xs transition-colors"
                    dir="ltr"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#C9A84C]" />
                    {selected.phone}
                  </a>
                )}
              </div>

              <div className="bg-[#0B1F14] rounded-xl p-4 border border-[#C9A84C]/15">
                <p className="text-[#C9A84C] text-xs font-semibold mb-2">
                  نص الرسالة
                </p>
                <p className="text-[#F0E6D3] text-sm leading-relaxed whitespace-pre-wrap">
                  {selected.message}
                </p>
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-2">
                  حالة المتابعة
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as InquiryStatus)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] text-sm focus:outline-none focus:border-[#C9A84C]/60"
                >
                  <option value="new">جديد</option>
                  <option value="in_progress">قيد المتابعة</option>
                  <option value="resolved">تم الرد</option>
                </select>
              </div>

              <div>
                <label className="block text-[#C8B89A] text-xs font-medium mb-2">
                  ملاحظات الإدارة (داخلية)
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="أضف ملاحظات المتابعة أو نتيجة التواصل..."
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 text-sm focus:outline-none focus:border-[#C9A84C]/60 resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#C9A84C]/15">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleteInquiry.isPending}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                    confirmDelete
                      ? "bg-red-500 text-white border-red-500"
                      : "bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20"
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {confirmDelete ? "تأكيد الحذف النهائي" : "حذف الاستفسار"}
                </button>

                <button
                  type="submit"
                  disabled={updateInquiry.isPending}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-gold text-xs font-bold disabled:opacity-70"
                >
                  <Save className="w-3.5 h-3.5" />
                  {updateInquiry.isPending ? "جاري الحفظ..." : "حفظ التغييرات"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
