import { useCallback, useEffect, useState } from "react";
import {
  Library,
  Upload,
  FileText,
  Image as ImageIcon,
  Gamepad2,
  Headphones,
  Trash2,
  Eye,
  X,
  Plus,
  Search,
  AlertCircle,
} from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { teacherNavItems } from "./teacher/shared";
import { adminNavItems } from "./admin/shared";

interface ResourceItem {
  id: number;
  title: string;
  description: string | null;
  category: string;
  fileUrl: string;
  fileType: string;
  fileSizeBytes: number;
  uploadedBy: number;
  uploaderName: string | null;
  createdAt: string;
}

const CATEGORIES = [
  { key: "all", label: "الكل" },
  { key: "tajweed_book", label: "كتب التجويد المصورة" },
  { key: "illustrated_guide", label: "شروحات مبسطة" },
  { key: "worksheet", label: "أوراق عمل" },
  { key: "flashcards", label: "بطاقات تعليمية" },
  { key: "audio_lesson", label: "دروس صوتية" },
  { key: "game", label: "أنشطة وألعاب" },
] as const;

const categoryLabel: Record<string, string> = Object.fromEntries(
  CATEGORIES.filter((c) => c.key !== "all").map((c) => [c.key, c.label]),
);

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ResourcesLibraryPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  const [items, setItems] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [previewItem, setPreviewItem] = useState<ResourceItem | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [newCategory, setNewCategory] = useState("tajweed_book");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchResources = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        category !== "all" ? `?category=${encodeURIComponent(category)}` : "";
      const res = await fetch(`/api/resources${qs}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("تعذر تحميل المكتبة التعليمية");
      const data = (await res.json()) as { resources: ResourceItem[] };
      setItems(data.resources ?? []);
    } catch (err) {
      toast({
        variant: "destructive",
        title: err instanceof Error ? err.message : "خطأ في تحميل الملفات",
      });
    } finally {
      setLoading(false);
    }
  }, [category, toast]);

  useEffect(() => {
    void fetchResources();
  }, [fetchResources]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2) {
      setFormError("يرجى إدخال عنوان لا يقل عن حرفين");
      return;
    }
    if (!selectedFile) {
      setFormError("يرجى اختيار ملف PDF أو صورة (PNG / JPG / WebP)");
      return;
    }
    if (selectedFile.size > 25 * 1024 * 1024) {
      setFormError("الحد الأقصى لحجم الملف 25 ميجابايت");
      return;
    }

    setSubmitting(true);
    try {
      const uploadRes = await fetch("/api/resources/upload", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": selectedFile.type || "application/octet-stream" },
        body: selectedFile,
      });
      const uploadJson = (await uploadRes.json().catch(() => ({}))) as {
        error?: string;
        fileUrl?: string;
        fileType?: string;
        fileSizeBytes?: number;
      };
      if (!uploadRes.ok || !uploadJson.fileUrl) {
        throw new Error(uploadJson.error ?? "تعذر رفع الملف");
      }

      const createRes = await fetch("/api/resources", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          category: newCategory,
          fileUrl: uploadJson.fileUrl,
          fileType: uploadJson.fileType ?? "pdf",
          fileSizeBytes: uploadJson.fileSizeBytes ?? selectedFile.size,
        }),
      });
      const createJson = (await createRes.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!createRes.ok) {
        throw new Error(createJson.error ?? "تعذر حفظ بيانات الملف");
      }

      toast({ title: "تم رفع الملف وإضافته إلى المكتبة التعليمية بنجاح" });
      setTitle("");
      setDescription("");
      setSelectedFile(null);
      setModalOpen(false);
      await fetchResources();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "حدث خطأ أثناء الرفع");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: ResourceItem) => {
    try {
      const res = await fetch(`/api/resources/${item.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? "تعذر حذف الملف");
      }
      toast({ title: "تم حذف الملف بنجاح" });
      setItems((prev) => prev.filter((x) => x.id !== item.id));
    } catch (err) {
      toast({
        variant: "destructive",
        title: err instanceof Error ? err.message : "خطأ أثناء الحذف",
      });
    }
  };

  const filtered = items.filter((it) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      it.title.toLowerCase().includes(q) ||
      (it.description ?? "").toLowerCase().includes(q)
    );
  });

  const renderIcon = (fileType: string) => {
    if (fileType === "image") return <ImageIcon className="w-5 h-5 text-emerald-300" />;
    if (fileType === "audio") return <Headphones className="w-5 h-5 text-purple-300" />;
    if (fileType === "interactive") return <Gamepad2 className="w-5 h-5 text-blue-300" />;
    return <FileText className="w-5 h-5 text-[#C9A84C]" />;
  };

  return (
    <DashboardLayout
      navItems={isAdmin ? adminNavItems : teacherNavItems}
      pageTitle="المكتبة التعليمية"
      roleLabel={isAdmin ? "مدير النظام" : "معلم"}
      roleBadgeClass={isAdmin ? "text-red-400" : "text-[#C9A84C]"}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#F0E6D3] flex items-center gap-2.5">
              <Library className="w-6 h-6 text-[#C9A84C]" />
              المكتبة التعليمية التفاعلية
            </h1>
            <p className="text-xs sm:text-sm text-[#C8B89A]/75 mt-1">
              ارفع كتب التجويد المصوّرة، الشروحات المبسّطة، وأوراق العمل واعرضها مباشرة داخل القاعة المباشرة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl btn-gold text-sm font-bold shrink-0"
          >
            <Plus className="w-4 h-4" /> رفع كتاب أو ملف
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
                  category === c.key
                    ? "bg-[#C9A84C] text-[#0B1F14] border-[#E2C06E]"
                    : "bg-[#162F20] text-[#C8B89A] border-[#C9A84C]/20 hover:border-[#C9A84C]/50"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-4 h-4 text-[#C8B89A]/50 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في المكتبة..."
              className="w-full bg-[#0D2317] border border-[#C9A84C]/20 rounded-xl pr-9 pl-3 py-2 text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60"
            />
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-40 rounded-2xl bg-[#162F20]/50 border border-[#C9A84C]/10 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-[#162F20]/60 border border-[#C9A84C]/20 rounded-2xl p-12 text-center space-y-3">
            <Library className="w-10 h-10 text-[#C9A84C]/50 mx-auto" />
            <p className="text-sm font-bold text-[#F0E6D3]">
              لا توجد ملفات في هذا التصنيف حالياً
            </p>
            <p className="text-xs text-[#C8B89A]/70">
              اضغط على «رفع كتاب أو ملف» لإضافة كتب التجويد المصورة أو أوراق العمل.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const canDelete = isAdmin || item.uploadedBy === user?.id;
              return (
                <div
                  key={item.id}
                  className="bg-[#162F20] border border-[#C9A84C]/20 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#C9A84C]/45 transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/20 flex items-center justify-center shrink-0">
                        {renderIcon(item.fileType)}
                      </div>
                      <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#C9A84C]/15 border border-[#C9A84C]/25 text-[#E2C06E] font-bold">
                        {categoryLabel[item.category] ?? item.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#F0E6D3] line-clamp-2">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-[#C8B89A]/75 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                    <p className="text-[11px] text-[#C8B89A]/50">
                      بواسطة: {item.uploaderName ?? "الإدارة"} · {formatSize(item.fileSizeBytes)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#C9A84C]/10">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#0B1F14] border border-[#C9A84C]/25 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/15"
                    >
                      <Eye className="w-3.5 h-3.5" /> معاينة
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        aria-label="حذف الملف"
                        className="p-2 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-[#0D2317] border border-[#C9A84C]/30 rounded-3xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#F0E6D3] flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#C9A84C]" />
                رفع كتاب أو ملف تعليمي جديد
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#C8B89A] hover:text-[#C9A84C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="flex items-center gap-2 bg-red-500/15 border border-red-500/30 rounded-xl px-3.5 py-2.5 text-xs text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#C8B89A] mb-1.5">
                  عنوان الكتاب أو الملف
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: أحكام النون الساكنة والتنوين (مصور)"
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60"
                />
              </div>

              <div>
                <label className="block text-xs text-[#C8B89A] mb-1.5">
                  التصنيف
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60"
                >
                  {CATEGORIES.filter((c) => c.key !== "all").map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#C8B89A] mb-1.5">
                  وصف مختصر (اختياري)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="شرح مبسط لمحتوى الملف وكيفية استخدامه في الحلقة..."
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-xs text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#C8B89A] mb-1.5">
                  اختر الملف (PDF أو صورة PNG / JPG / WebP — حتى 25 MB)
                </label>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-[#C8B89A] file:ml-3 file:px-4 file:py-2 file:rounded-xl file:border-0 file:bg-[#C9A84C] file:text-[#0B1F14] file:font-bold hover:file:bg-[#E2C06E] cursor-pointer"
                />
                {selectedFile && (
                  <p className="text-[11px] text-emerald-300 mt-1.5">
                    {selectedFile.name} ({formatSize(selectedFile.size)})
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl btn-outline-gold text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl btn-gold text-xs font-bold disabled:opacity-60"
                >
                  {submitting ? "جارٍ الرفع..." : "رفع وحفظ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-[#0D2317] border border-[#C9A84C]/30 rounded-3xl w-full max-w-5xl h-[85dvh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#C9A84C]/20 flex items-center justify-between gap-3 shrink-0">
              <h2 className="text-sm font-bold text-[#F0E6D3] truncate">
                {previewItem.title}
              </h2>
              <div className="flex items-center gap-2 shrink-0">
                {previewItem.fileUrl.startsWith("/api/resources/file/") && (
                  <a
                    href={previewItem.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#E2C06E] text-xs font-bold hover:bg-[#C9A84C]/25"
                  >
                    فتح / تحميل
                  </a>
                )}
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 text-[#C8B89A] hover:text-[#C9A84C]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#070F0A] overflow-auto flex items-center justify-center p-2 sm:p-4">
              {!previewItem.fileUrl.startsWith("/api/resources/file/") ? (
                <p className="text-sm text-red-300">رابط الملف غير صالح للعرض المباشر.</p>
              ) : previewItem.fileType === "image" ? (
                <img
                  src={previewItem.fileUrl}
                  alt={previewItem.title}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain rounded-xl"
                />
              ) : previewItem.fileType === "audio" ? (
                <audio controls src={previewItem.fileUrl} className="w-full max-w-md" />
              ) : (
                <iframe
                  title={previewItem.title}
                  src={previewItem.fileUrl}
                  referrerPolicy="no-referrer"
                  className="w-full h-full min-h-[300px] border-0 rounded-xl bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
