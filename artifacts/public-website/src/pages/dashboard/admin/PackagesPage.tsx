import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Edit3, Trash2, X, Package as PkgIcon } from "lucide-react";
import {
  useListPackages,
  useCreatePackage,
  useUpdatePackage,
  useDeletePackage,
  getListPackagesQueryKey,
  type Package,
} from "@workspace/api-client-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import {
  DashCard,
  StatCard,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/shared";
import { adminNavItems } from "./shared";
import { useToast } from "@/hooks/use-toast";

export default function AdminPackagesPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useListPackages();
  const createPkg = useCreatePackage();
  const updatePkg = useUpdatePackage();
  const deletePkg = useDeletePackage();

  const [editing, setEditing] = useState<Package | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sessionsPerWeek, setSessionsPerWeek] = useState(3);
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(45);
  const [priceMonthly, setPriceMonthly] = useState(299);
  const [isActive, setIsActive] = useState(true);

  const packages = data?.packages ?? [];
  const activeCount = packages.filter((p) => p.isActive !== false).length;
  const avgPrice =
    packages.length > 0
      ? Math.round(
          packages.reduce((sum, p) => sum + (parseFloat(p.priceMonthly) || 0), 0) /
            packages.length,
        )
      : 0;

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setSessionsPerWeek(3);
    setSessionDurationMinutes(45);
    setPriceMonthly(299);
    setIsActive(true);
    setShowCreate(true);
  };

  const openEdit = (p: Package) => {
    setShowCreate(false);
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? "");
    setSessionsPerWeek(p.sessionsPerWeek);
    setSessionDurationMinutes(p.sessionDurationMinutes);
    setPriceMonthly(parseFloat(p.priceMonthly) || 0);
    setIsActive(p.isActive !== false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createPkg.mutateAsync({
        data: {
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          sessionsPerWeek: Number(sessionsPerWeek),
          sessionDurationMinutes: Number(sessionDurationMinutes),
          priceMonthly: Number(priceMonthly),
        },
      });
      qc.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      toast({ title: "تم إنشاء الباقة بنجاح" });
      setShowCreate(false);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر إنشاء الباقة",
        description: err?.data?.error ?? err?.message ?? "تحقق من البيانات",
      });
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await updatePkg.mutateAsync({
        id: editing.id,
        data: {
          name: name.trim(),
          description: description.trim(),
          sessionsPerWeek: Number(sessionsPerWeek),
          sessionDurationMinutes: Number(sessionDurationMinutes),
          priceMonthly: Number(priceMonthly),
          isActive,
        },
      });
      qc.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      toast({ title: "تم تحديث الباقة بنجاح" });
      setEditing(null);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر تحديث الباقة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  const handleDelete = async (p: Package) => {
    try {
      const res = await deletePkg.mutateAsync({ id: p.id });
      qc.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      toast({
        title: res.deactivated
          ? "تم إيقاف الباقة (مرتبطة باشتراكات)"
          : "تم حذف الباقة بنجاح",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "تعذر حذف الباقة",
        description: err?.data?.error ?? err?.message ?? "حاول مرة أخرى",
      });
    }
  };

  return (
    <DashboardLayout
      navItems={adminNavItems}
      roleLabel="مدير النظام"
      roleBadgeClass="text-amber-400"
      pageTitle="إدارة الباقات"
    >
      <div className="space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <StatCard icon={PkgIcon} value={packages.length} label="إجمالي الباقات" />
          <StatCard
            value={activeCount}
            label="الباقات النشطة"
            color="text-emerald-400"
            borderColor="border-emerald-500/20"
          />
          <StatCard value={`${avgPrice} ر.س`} label="متوسط السعر الشهري" />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E]"
          >
            <Plus className="w-4 h-4" /> باقة جديدة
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
        ) : packages.length === 0 ? (
          <EmptyState title="لا توجد باقات بعد" />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map((p) => {
              const active = p.isActive !== false;
              const isGold = p.name.includes("ذهب");
              return (
                <DashCard
                  key={p.id}
                  className={`p-5 space-y-4 ${
                    isGold ? "border-[#C9A84C]/45" : ""
                  } ${!active ? "opacity-65" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[#F0E6D3] font-bold text-base">{p.name}</h3>
                      {p.description && (
                        <p className="text-[#C8B89A]/60 text-xs mt-1">{p.description}</p>
                      )}
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold shrink-0 ${
                        active
                          ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                          : "bg-red-500/10 border-red-500/25 text-red-400"
                      }`}
                    >
                      {active ? "نشطة" : "موقوفة"}
                    </span>
                  </div>

                  <p className="text-[#C9A84C] text-2xl font-black">
                    {parseFloat(p.priceMonthly) || 0}{" "}
                    <span className="text-xs font-medium text-[#C8B89A]/60">ر.س / شهرياً</span>
                  </p>

                  <div className="text-xs text-[#C8B89A]/75 space-y-1">
                    <p>• {p.sessionsPerWeek} جلسات أسبوعياً</p>
                    <p>• مدة الجلسة: {p.sessionDurationMinutes} دقيقة</p>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> تعديل
                    </button>
                    <button
                      type="button"
                      disabled={deletePkg.isPending}
                      onClick={() => void handleDelete(p)}
                      aria-label="حذف أو إيقاف الباقة"
                      className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </DashCard>
              );
            })}
          </div>
        )}
      </div>

      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={editing ? handleUpdate : handleCreate}
            className="bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl w-full max-w-md p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[#F0E6D3] font-bold text-sm">
                {editing ? `تعديل الباقة: ${editing.name}` : "إنشاء باقة جديدة"}
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => {
                  setShowCreate(false);
                  setEditing(null);
                }}
                className="text-[#C8B89A]/60 hover:text-[#C9A84C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="اسم الباقة"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <textarea
              rows={2}
              placeholder="وصف الباقة"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-4 py-2.5 text-sm text-[#F0E6D3]"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-[#C8B89A] mb-1">جلسات/أسبوع</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={sessionsPerWeek}
                  onChange={(e) => setSessionsPerWeek(Number(e.target.value))}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-sm text-[#F0E6D3]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#C8B89A] mb-1">المدة (د)</label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  required
                  value={sessionDurationMinutes}
                  onChange={(e) => setSessionDurationMinutes(Number(e.target.value))}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-sm text-[#F0E6D3]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#C8B89A] mb-1">السعر (ر.س)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={priceMonthly}
                  onChange={(e) => setPriceMonthly(Number(e.target.value))}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/20 rounded-xl px-3 py-2 text-sm text-[#F0E6D3]"
                />
              </div>
            </div>
            {editing && (
              <label className="flex items-center gap-2 text-xs text-[#C8B89A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#C9A84C]"
                />
                باقة نشطة ومتاحة للاشتراك
              </label>
            )}
            <button
              type="submit"
              disabled={createPkg.isPending || updatePkg.isPending}
              className="w-full py-2.5 rounded-xl bg-[#C9A84C] text-[#0B1F14] text-sm font-bold hover:bg-[#E2C06E] disabled:opacity-50"
            >
              {editing ? "حفظ التعديلات" : "إنشاء الباقة"}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
