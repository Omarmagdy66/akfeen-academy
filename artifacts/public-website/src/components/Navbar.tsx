import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X, LogOut, LayoutDashboard, CalendarCheck, Smartphone } from "lucide-react";
import { useAuth, dashboardPathForRole } from "@/contexts/AuthContext";
import AkfeenLogo from "@/components/AkfeenLogo";

const navLinks = [
  { href: "/", label: "الرئيسية" },
  { href: "/about", label: "عن الأكاديمية" },
  { href: "/programs", label: "البرامج" },
  { href: "/packages", label: "الباقات" },
  { href: "/teachers", label: "المعلمون" },
  { href: "/testimonials", label: "آراء الطلاب" },
  { href: "/faq", label: "الأسئلة الشائعة" },
  { href: "/contact", label: "تواصل معنا" },
];

const roleLabel: Record<string, string> = {
  student: "طالب",
  teacher: "معلم",
  parent: "ولي أمر",
  admin: "مدير",
};

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [location, navigate] = useLocation();
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [location]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setIsOpen(false);
      navigate("/");
    }
  };

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className={`fixed top-0 right-0 left-0 z-50 transition-all duration-300 ${
        scrolled || isOpen
          ? "bg-[#0B1F14]/98 backdrop-blur-md shadow-lg border-b border-[#C9A84C]/25"
          : "bg-[#0B1F14]/60 backdrop-blur-sm border-b border-transparent"
      }`}
      data-testid="navbar"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-20">
          {/* Logo */}
          <Link
            href="/"
            className="inline-flex items-center shrink-0 hover:opacity-95 transition-opacity"
            data-testid="link-logo"
          >
            <AkfeenLogo
              variant="horizontal"
              size="md"
              subtitle="أكاديمية القرآن الكريم"
            />
          </Link>

          {/* Desktop Nav (xl+ prevents wrapping/slicing at 1024px) */}
          <div className="hidden xl:flex items-center gap-0.5 min-w-0">
            {navLinks.map((link) => {
              const isActive = location === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex items-center min-h-[40px] px-2.5 2xl:px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                    isActive
                      ? "text-[#C9A84C] bg-[#C9A84C]/12"
                      : "text-[#F0E6D3]/85 hover:text-[#C9A84C] hover:bg-[#C9A84C]/10"
                  }`}
                  data-testid={`link-nav-${link.href.replace("/", "") || "home"}`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Desktop Auth Area */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            {loading ? (
              <div className="w-40 h-10 rounded-lg bg-[#C9A84C]/10 animate-pulse" />
            ) : user ? (
              <>
                <Link
                  href={dashboardPathForRole(user.role)}
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 text-[#C9A84C] bg-[#C9A84C]/10 border border-[#C9A84C]/25 hover:bg-[#C9A84C]/20 transition-colors"
                  data-testid="link-dashboard"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  {roleLabel[user.role] ?? "حسابي"}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 text-[#C8B89A]/85 hover:text-red-400 hover:bg-red-500/10 transition-all"
                  data-testid="button-nav-logout"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  خروج
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/book-trial"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 bg-[#C9A84C]/15 border border-[#C9A84C]/40 text-[#E2C06E] hover:bg-[#C9A84C]/25 transition-colors"
                  data-testid="link-book-trial"
                >
                  <CalendarCheck className="w-4 h-4 shrink-0" />
                  حجز تجريبي
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 btn-outline-gold"
                  data-testid="link-login"
                >
                  تسجيل الدخول
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 btn-gold"
                  data-testid="link-register"
                >
                  ابدأ الآن
                </Link>
              </>
            )}
          </div>

          {/* Mobile / Tablet / Small-Laptop Controls */}
          <div className="flex xl:hidden items-center gap-2 shrink-0">
            {!loading && !user && (
              <Link
                href="/book-trial"
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap bg-[#C9A84C]/15 border border-[#C9A84C]/40 text-[#E2C06E] hover:bg-[#C9A84C]/25 transition-colors"
              >
                <CalendarCheck className="w-4 h-4 shrink-0" />
                حجز تجريبي
              </Link>
            )}
            <button
              type="button"
              className="w-11 h-11 flex items-center justify-center rounded-xl text-[#F0E6D3] hover:bg-[#C9A84C]/10 border border-[#C9A84C]/20 transition-colors"
              onClick={() => setIsOpen((v) => !v)}
              aria-label={isOpen ? "إغلاق القائمة" : "فتح القائمة"}
              aria-expanded={isOpen}
              data-testid="button-mobile-menu"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Full-screen dimmed backdrop + scrollable drawer */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 top-20 bg-black/75 backdrop-blur-sm xl:hidden z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 xl:hidden bg-[#0B1F14] border-t border-[#C9A84C]/25 shadow-2xl max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain">
            <div className="px-4 py-4 space-y-1">
              {navLinks.map((link) => {
                const isActive = location === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center min-h-[44px] px-4 py-2.5 rounded-xl text-base font-semibold transition-all ${
                      isActive
                        ? "text-[#C9A84C] bg-[#C9A84C]/12 border border-[#C9A84C]/25"
                        : "text-[#F0E6D3]/90 hover:text-[#C9A84C] hover:bg-[#C9A84C]/10"
                    }`}
                    data-testid={`link-mobile-${link.href.replace("/", "") || "home"}`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              <div className="pt-4 mt-2 border-t border-[#C9A84C]/15 pb-2 flex flex-col gap-2.5">
                <a
                  href="/#mobile-app"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 w-full min-h-[46px] px-4 py-3 rounded-xl text-base font-bold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                  data-testid="link-mobile-download-app"
                >
                  <Smartphone className="w-4 h-4" />
                  تحميل تطبيق الهاتف (Android)
                </a>
                {loading ? (
                  <div className="h-12 rounded-xl bg-[#C9A84C]/10 animate-pulse" />
                ) : user ? (
                  <>
                    <Link
                      href={dashboardPathForRole(user.role)}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-center gap-2 w-full min-h-[46px] px-4 py-3 rounded-xl text-base font-bold btn-gold"
                      data-testid="link-mobile-dashboard"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      لوحة التحكم ({roleLabel[user.role] ?? "حسابي"})
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center justify-center gap-2 w-full min-h-[46px] px-4 py-3 rounded-xl text-base font-bold border border-red-500/40 text-red-400 hover:bg-red-500/10 transition-colors"
                      data-testid="button-mobile-logout"
                    >
                      <LogOut className="w-4 h-4" />
                      تسجيل الخروج
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/book-trial"
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-center gap-2 w-full min-h-[46px] px-4 py-3 rounded-xl text-base font-bold bg-[#C9A84C]/15 border border-[#C9A84C]/40 text-[#E2C06E] hover:bg-[#C9A84C]/25 transition-colors"
                      data-testid="link-mobile-book-trial"
                    >
                      <CalendarCheck className="w-4 h-4" />
                      حجز حصة تجريبية مجانية
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-center w-full min-h-[46px] px-4 py-3 rounded-xl text-base font-bold btn-outline-gold"
                      data-testid="link-mobile-login"
                    >
                      تسجيل الدخول
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-center w-full min-h-[46px] px-4 py-3 rounded-xl text-base font-bold btn-gold"
                      data-testid="link-mobile-register"
                    >
                      ابدأ الآن
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </nav>
  );
}
