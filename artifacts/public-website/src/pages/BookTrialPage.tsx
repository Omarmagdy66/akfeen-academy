import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  Calendar,
  Clock,
  CheckCircle2,
  User,
  Globe,
  ArrowRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { formatArabicDate } from "@/lib/apiHelpers";
import {
  COMMON_TIMEZONES,
  getUserTimeZone,
  setUserTimeZone,
} from "@/lib/timezone";

interface PublicTeacher {
  id: number;
  name: string;
  specialization: string | null;
  rating: number;
}

function getLocalDateIso(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function BookTrialPage() {
  const search = useSearch();
  const initialTeacherId = Number(new URLSearchParams(search).get("teacherId")) || 0;

  const [teachers, setTeachers] = useState<PublicTeacher[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [teachersError, setTeachersError] = useState(false);
  const [teacherId, setTeacherId] = useState<number>(initialTeacherId);
  const [date, setDate] = useState(() => getLocalDateIso(1));
  const [timezone, setTimezone] = useState(() => getUserTimeZone());
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>("");

  const [visitorName, setVisitorName] = useState("");
  const [visitorEmail, setVisitorEmail] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    teacherName: string;
    scheduledAt: string;
  } | null>(null);

  const loadTeachers = () => {
    setLoadingTeachers(true);
    setTeachersError(false);
    fetch("/api/public/teachers")
      .then((r) => {
        if (!r.ok) throw new Error("fetch failed");
        return r.json();
      })
      .then((d: { teachers?: PublicTeacher[] }) => {
        const list = d.teachers ?? [];
        setTeachers(list);
        if (list.length > 0) {
          const match = list.find((t) => t.id === initialTeacherId);
          setTeacherId(match ? match.id : list[0].id);
        }
      })
      .catch(() => setTeachersError(true))
      .finally(() => setLoadingTeachers(false));
  };

  useEffect(() => {
    loadTeachers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!teacherId || !date || loadingTeachers) return;
    let cancelled = false;
    setLoadingSlots(true);
    setSelectedSlot("");
    fetch(
      `/api/public/trial-slots?teacherId=${teacherId}&date=${encodeURIComponent(date)}`,
    )
      .then((r) => r.json())
      .then((d: { slots?: string[] }) => {
        if (!cancelled) setSlots(d.slots ?? []);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teacherId, date, loadingTeachers]);

  const formatSlot = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString("ar-SA-u-ca-gregory-nu-latn", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: timezone,
      });
    } catch {
      return new Date(iso).toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedSlot) {
      setError("يرجى اختيار وقت متاح للحصة التجريبية");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/trial-bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitorName: visitorName.trim(),
          visitorEmail: visitorEmail.trim(),
          visitorPhone: visitorPhone.trim(),
          teacherId,
          scheduledAt: selectedSlot,
          timezone,
          notes: notes.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        booking?: { teacherName: string; scheduledAt: string };
      };
      if (!res.ok || !json.booking) {
        setError(json.error ?? "تعذر إتمام الحجز، حاول مجدداً");
        return;
      }
      setConfirmed(json.booking);
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F14] text-[#F0E6D3]" dir="rtl">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-28 pb-20">
        {confirmed ? (
          <div className="bg-[#162F20] border border-[#C9A84C]/30 rounded-3xl p-6 sm:p-10 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9 text-emerald-300" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#F0E6D3]">
              تم حجز حصتك التجريبية المجانية بنجاح!
            </h1>
            <p className="text-sm text-[#C8B89A] max-w-md mx-auto leading-relaxed">
              تم إشعار المعلم <b className="text-[#E2C06E]">{confirmed.teacherName}</b> والإدارة بموعدك يوم{" "}
              <b>{formatArabicDate(confirmed.scheduledAt)}</b> الساعة{" "}
              <b className="text-[#E2C06E]">{formatSlot(confirmed.scheduledAt)}</b> بتوقيت{" "}
              <bdi dir="ltr" className="font-mono">{timezone}</bdi>.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-xl btn-gold text-sm font-bold"
            >
              <ArrowRight className="w-4 h-4" /> العودة للرئيسية
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="text-center space-y-3">
              <span className="inline-block px-4 py-1.5 rounded-full bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#E2C06E] text-xs font-bold">
                مجانية بالكامل · 30 دقيقة · مباشرة
              </span>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#F0E6D3]">
                احجز حصتك التجريبية الفورية
              </h1>
              <p className="text-sm text-[#C8B89A]/90 max-w-xl mx-auto leading-relaxed">
                اختر المعلم والموعد المناسب بتوقيتك المحلي مباشرةً من جدول المواعيد المتاحة.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="bg-[#162F20] border border-[#C9A84C]/25 rounded-3xl p-5 sm:p-8 space-y-6 shadow-2xl"
            >
              {error && (
                <div role="alert" className="flex items-center gap-2 bg-red-500/15 border border-red-500/30 rounded-xl px-4 py-3 text-xs sm:text-sm text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {teachersError && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-200">
                  <span>تعذر تحميل قائمة المعلمين حالياً.</span>
                  <button
                    type="button"
                    onClick={loadTeachers}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-400/40 text-xs font-bold hover:bg-red-500/10"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> إعادة المحاولة
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="trial-teacher" className="text-xs text-[#C8B89A] mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#C9A84C]" /> اختر المعلم
                  </label>
                  <select
                    id="trial-teacher"
                    value={teacherId}
                    disabled={loadingTeachers || teachers.length === 0}
                    onChange={(e) => setTeacherId(Number(e.target.value))}
                    className="w-full min-h-[46px] bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25 disabled:opacity-60"
                  >
                    {loadingTeachers ? (
                      <option value={0}>جارٍ تحميل المعلمين...</option>
                    ) : teachers.length === 0 ? (
                      <option value={0}>لا يوجد معلمون متاحون</option>
                    ) : (
                      teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="trial-date" className="text-xs text-[#C8B89A] mb-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#C9A84C]" /> التاريخ
                  </label>
                  <input
                    id="trial-date"
                    type="date"
                    required
                    min={getLocalDateIso(0)}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[46px] bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
                  />
                </div>

                <div>
                  <label htmlFor="trial-timezone" className="text-xs text-[#C8B89A] mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#C9A84C]" /> منطقتك الزمنية
                  </label>
                  <select
                    id="trial-timezone"
                    value={timezone}
                    onChange={(e) => {
                      setTimezone(e.target.value);
                      setUserTimeZone(e.target.value);
                    }}
                    className="w-full min-h-[46px] bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
                  >
                    {COMMON_TIMEZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.label}
                      </option>
                    ))}
                    {!COMMON_TIMEZONES.some((z) => z.id === timezone) && (
                      <option value={timezone}>{timezone}</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <p className="text-xs text-[#C8B89A] mb-2.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#C9A84C]" /> الأوقات المتاحة
                </p>
                {loadingTeachers || loadingSlots ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div key={n} className="h-11 rounded-xl bg-[#0B1F14]/70 animate-pulse" />
                    ))}
                  </div>
                ) : teachersError || teachers.length === 0 ? (
                  <p className="text-xs text-[#C8B89A]/80 bg-[#0B1F14] border border-[#C9A84C]/15 rounded-xl px-4 py-3">
                    اختر معلماً متاحاً لعرض المواعيد.
                  </p>
                ) : slots.length === 0 ? (
                  <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-3">
                    لا توجد أوقات متاحة لهذا اليوم — جرّب اختيار يوم آخر أو معلم آخر.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {slots.map((iso) => (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setSelectedSlot(iso)}
                        className={`min-h-[44px] py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                          selectedSlot === iso
                            ? "bg-[#C9A84C] text-[#0B1F14] border-[#E2C06E]"
                            : "bg-[#0B1F14] text-[#F0E6D3] border-[#C9A84C]/25 hover:border-[#C9A84C]/60"
                        }`}
                      >
                        {formatSlot(iso)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#C9A84C]/15">
                <div>
                  <label htmlFor="trial-name" className="block text-xs text-[#C8B89A] mb-1.5">
                    الاسم الكامل
                  </label>
                  <input
                    id="trial-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder="أحمد محمد"
                    className="w-full min-h-[46px] bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
                  />
                </div>
                <div>
                  <label htmlFor="trial-email" className="block text-xs text-[#C8B89A] mb-1.5">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="trial-email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    required
                    value={visitorEmail}
                    onChange={(e) => setVisitorEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full min-h-[46px] bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-right text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
                  />
                </div>
                <div>
                  <label htmlFor="trial-phone" className="block text-xs text-[#C8B89A] mb-1.5">
                    رقم الجوال / واتساب
                  </label>
                  <input
                    id="trial-phone"
                    type="tel"
                    autoComplete="tel"
                    dir="ltr"
                    required
                    value={visitorPhone}
                    onChange={(e) => setVisitorPhone(e.target.value)}
                    placeholder="+966500000000"
                    className="w-full min-h-[46px] bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-right text-[#F0E6D3] placeholder-[#C8B89A]/55 focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="trial-notes" className="block text-xs text-[#C8B89A] mb-1.5">
                  ملاحظات عن مستوى الطالب أو الهدف (اختياري)
                </label>
                <textarea
                  id="trial-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: طفل عمره 9 سنوات يريد البدء بحفظ جزء عمّ..."
                  className="w-full bg-[#0B1F14] border border-[#C9A84C]/25 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[#F0E6D3] placeholder-[#C8B89A]/55 resize-none focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/25"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedSlot}
                className="w-full min-h-[48px] py-3.5 rounded-2xl btn-gold text-sm sm:text-base font-bold disabled:opacity-50"
              >
                {submitting ? "جارٍ تأكيد الحجز..." : "تأكيد حجز الحصة التجريبية المجانية"}
              </button>
            </form>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
