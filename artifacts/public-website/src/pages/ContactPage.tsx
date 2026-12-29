import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AnimatedSection from "@/components/AnimatedSection";
import { Phone, Mail, MapPin, Clock, Send, CheckCircle } from "lucide-react";
import {
  useGetPublicStats,
  useSubmitContactInquiry,
  type ContactInquiryRequestSubject,
} from "@workspace/api-client-react";

const VALID_SUBJECTS: ContactInquiryRequestSubject[] = [
  "enrollment",
  "programs",
  "packages",
  "teacher",
  "technical",
  "other",
];

function extractErrorMessage(err: unknown): string {
  const e = err as { data?: { error?: string }; message?: string } | null;
  if (e?.data?.error) return e.data.error;
  if (e?.message && !e.message.startsWith("Request failed")) return e.message;
  return "حدث خطأ أثناء إرسال الرسالة، يرجى المحاولة لاحقاً";
}

export default function ContactPage() {
  const search = useSearch();
  const { data: statsData } = useGetPublicStats();
  const submitInquiry = useSubmitContactInquiry();

  const academyPhone = statsData?.academy?.phone ?? "+966 50 000 0000";
  const academyEmail = statsData?.academy?.email ?? "info@akfeen.com";
  const phoneHref = `tel:${academyPhone.replace(/[^\d+]/g, "")}`;

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "" as "" | ContactInquiryRequestSubject,
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(search);
    const subjectParam = params.get("subject");
    if (
      subjectParam &&
      VALID_SUBJECTS.includes(subjectParam as ContactInquiryRequestSubject)
    ) {
      setForm((prev) => ({
        ...prev,
        subject: subjectParam as ContactInquiryRequestSubject,
      }));
    }
  }, [search]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.subject) {
      setError("يرجى اختيار موضوع الرسالة");
      return;
    }
    if (form.message.trim().length < 10) {
      setError("يرجى كتابة رسالة لا تقل عن 10 أحرف");
      return;
    }

    try {
      await submitInquiry.mutateAsync({
        data: {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          subject: form.subject,
          message: form.message.trim(),
        },
      });
      setSubmitted(true);
    } catch (err: unknown) {
      setError(extractErrorMessage(err));
    }
  };

  const handleReset = () => {
    setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    setError("");
    setSubmitted(false);
  };

  const contactInfo = [
    {
      icon: Phone,
      label: "الهاتف",
      value: academyPhone,
      sub: "متاح من 8 ص حتى 10 م",
      href: phoneHref,
      ltr: true,
    },
    {
      icon: Mail,
      label: "البريد الإلكتروني",
      value: academyEmail,
      sub: "نرد خلال 24 ساعة",
      href: `mailto:${academyEmail}`,
      ltr: true,
    },
    {
      icon: MapPin,
      label: "الموقع",
      value: "المملكة العربية السعودية، الرياض",
      sub: "نعمل أونلاين من جميع الدول",
      href: undefined,
      ltr: false,
    },
    {
      icon: Clock,
      label: "ساعات العمل",
      value: "السبت – الخميس",
      sub: "8:00 ص – 10:00 م",
      href: undefined,
      ltr: false,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0B1F14]" dir="rtl">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-b from-[#0D2317] to-[#0B1F14] geometric-pattern">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <AnimatedSection>
            <p className="text-[#C9A84C] font-semibold text-sm uppercase tracking-widest mb-3">
              تواصل معنا
            </p>
            <h1 className="text-5xl font-bold text-[#F0E6D3] mb-6">
              نحن هنا <span className="text-[#C9A84C]">لمساعدتك</span>
            </h1>
            <div className="section-divider mb-8" />
            <p className="text-lg text-[#C8B89A] leading-relaxed">
              لديك سؤال أو تريد معرفة المزيد؟ فريقنا المتخصص جاهز للإجابة على جميع استفساراتك
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Contact Info */}
      <section className="py-12 bg-[#112A1B] border-y border-[#C9A84C]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {contactInfo.map((info, i) => (
              <AnimatedSection key={i} delay={i * 80} className="text-center">
                <div
                  className="w-12 h-12 rounded-xl bg-[#C9A84C]/10 border border-[#C9A84C]/20 flex items-center justify-center mx-auto mb-3"
                  data-testid={`contact-info-${i}`}
                >
                  <info.icon className="w-6 h-6 text-[#C9A84C]" />
                </div>
                <p className="text-[#C9A84C] font-semibold text-sm mb-1">
                  {info.label}
                </p>
                {info.href ? (
                  <a
                    href={info.href}
                    dir={info.ltr ? "ltr" : undefined}
                    className="text-[#F0E6D3] hover:text-[#C9A84C] text-sm font-medium inline-block transition-colors"
                  >
                    {info.value}
                  </a>
                ) : (
                  <p className="text-[#F0E6D3] text-sm font-medium">{info.value}</p>
                )}
                <p className="text-[#C8B89A]/60 text-xs mt-0.5">{info.sub}</p>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Form Section */}
      <section className="py-20 bg-[#0B1F14]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            {/* Left: Info */}
            <AnimatedSection>
              <h2 className="text-3xl font-bold text-[#F0E6D3] mb-6">
                أرسل لنا رسالة
              </h2>
              <p className="text-[#C8B89A] leading-relaxed mb-8">
                سواء كنت تريد الاستفسار عن برنامج معين، أو تحتاج مساعدة في اختيار الباقة المناسبة، أو ترغب في الانضمام كمعلم — نحن هنا لك.
              </p>

              <div className="space-y-4">
                {[
                  "نرد على رسائلكم خلال 24 ساعة",
                  "مستشارون متخصصون لمساعدتك",
                  "جلسة استشارية مجانية عند الطلب",
                  "دعم باللغتين العربية والإنجليزية",
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-[#C9A84C] shrink-0" />
                    <span className="text-[#C8B89A] text-sm">{item}</span>
                  </div>
                ))}
              </div>

              <div className="mt-10 p-6 bg-[#162F20] rounded-2xl border border-[#C9A84C]/20">
                <p className="naskh text-[#C9A84C] text-lg mb-2">
                  ﴿ وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَى ﴾
                </p>
                <p className="text-[#C8B89A]/60 text-xs">سورة المائدة - آية 2</p>
              </div>
            </AnimatedSection>

            {/* Right: Form */}
            <AnimatedSection delay={150}>
              {submitted ? (
                <div className="bg-[#162F20] rounded-2xl p-10 border border-[#C9A84C]/25 text-center">
                  <div className="w-16 h-16 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 flex items-center justify-center mx-auto mb-6">
                    <CheckCircle className="w-8 h-8 text-[#C9A84C]" />
                  </div>
                  <h3 className="text-2xl font-bold text-[#F0E6D3] mb-3">
                    تم إرسال رسالتك!
                  </h3>
                  <p className="text-[#C8B89A] leading-relaxed mb-8">
                    شكراً لتواصلك معنا. تم حفظ رسالتك بنجاح وسيرد عليك أحد مستشارينا خلال 24 ساعة على أقصى تقدير.
                  </p>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl btn-outline-gold text-sm font-bold"
                    data-testid="button-send-another"
                  >
                    إرسال رسالة أخرى
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="bg-[#162F20] rounded-2xl p-8 border border-[#C9A84C]/20 space-y-5"
                  data-testid="contact-form"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                        الاسم الكامل *
                      </label>
                      <input
                        type="text"
                        name="name"
                        required
                        minLength={2}
                        value={form.name}
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm transition-colors"
                        placeholder="أحمد محمد"
                        data-testid="input-name"
                      />
                    </div>
                    <div>
                      <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                        رقم الجوال
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm transition-colors"
                        placeholder="+966 5x xxx xxxx"
                        data-testid="input-phone"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                      البريد الإلكتروني *
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      value={form.email}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm transition-colors"
                      placeholder="example@email.com"
                      data-testid="input-email"
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                      موضوع الرسالة *
                    </label>
                    <select
                      name="subject"
                      required
                      value={form.subject}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] focus:outline-none focus:border-[#C9A84C]/60 text-sm transition-colors"
                      data-testid="select-subject"
                    >
                      <option value="">اختر موضوع الرسالة</option>
                      <option value="enrollment">الاستفسار عن التسجيل</option>
                      <option value="programs">الاستفسار عن البرامج</option>
                      <option value="packages">الاستفسار عن الباقات</option>
                      <option value="teacher">الانضمام كمعلم</option>
                      <option value="technical">مشكلة تقنية</option>
                      <option value="other">موضوع آخر</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#C8B89A] text-sm font-medium mb-2">
                      رسالتك *
                    </label>
                    <textarea
                      name="message"
                      required
                      minLength={10}
                      rows={5}
                      value={form.message}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg bg-[#0B1F14] border border-[#C9A84C]/20 text-[#F0E6D3] placeholder-[#C8B89A]/40 focus:outline-none focus:border-[#C9A84C]/60 text-sm transition-colors resize-none"
                      placeholder="اكتب رسالتك هنا (10 أحرف على الأقل)..."
                      data-testid="textarea-message"
                    />
                  </div>

                  {error && (
                    <div
                      className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm"
                      data-testid="contact-error"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitInquiry.isPending}
                    className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl btn-gold text-base font-bold disabled:opacity-70"
                    data-testid="button-submit-contact"
                  >
                    {submitInquiry.isPending ? (
                      <div className="w-5 h-5 border-2 border-[#0B1F14]/30 border-t-[#0B1F14] rounded-full animate-spin" />
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        إرسال الرسالة
                      </>
                    )}
                  </button>
                </form>
              )}
            </AnimatedSection>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
