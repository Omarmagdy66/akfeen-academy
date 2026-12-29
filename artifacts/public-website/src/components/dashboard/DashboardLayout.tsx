import { useState, useEffect, useRef, type ReactNode, type FC } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  Menu,
  X,
  Bell,
  Search,
  LogOut,
  CheckCheck,
} from "lucide-react";
import AkfeenLogo from "@/components/AkfeenLogo";
import {
  useGetNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  getGetNotificationsQueryKey,
} from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { formatArabicShortDate } from "@/lib/apiHelpers";
import {
  isSafeInternalActionUrl,
  type RichNotification,
} from "@/lib/campaignsApi";

export interface NavItem {
  label: string;
  icon: FC<{ className?: string; strokeWidth?: number }>;
  href: string;
  soon?: boolean;
}

interface DashboardLayoutProps {
  navItems: NavItem[];
  roleLabel: string;
  roleBadgeClass: string;
  pageTitle: string;
  children: ReactNode;
}

export default function DashboardLayout({
  navItems,
  roleLabel,
  roleBadgeClass,
  pageTitle,
  children,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const { user, logout } = useAuth();
  const [location, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: notifData } = useGetNotifications({
    query: { enabled: Boolean(user), refetchInterval: 30_000 } as any,
  });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = (notifData?.notifications ?? []) as RichNotification[];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const latestNotifications = notifications.slice(0, 6);

  const notificationsPageHref =
    user?.role === "admin"
      ? "/dashboard/admin/notifications"
      : user?.role === "parent"
        ? "/dashboard/parent/notifications"
        : user?.role === "teacher"
          ? "/dashboard/teacher/notifications"
          : user?.role === "student"
            ? "/dashboard/student/notifications"
            : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setNotifOpen(false);
        setSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sidebarOpen]);

  const roleRoots = new Set([
    "/dashboard/student",
    "/dashboard/teacher",
    "/dashboard/parent",
    "/dashboard/admin",
  ]);

  const isNavItemActive = (href: string) =>
    location === href ||
    (!roleRoots.has(href) && location.startsWith(`${href}/`));

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleMarkOne = async (id: number, alreadyRead: boolean) => {
    if (alreadyRead) return;
    try {
      await markRead.mutateAsync({ id });
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
    } catch {
      // handled silently in header dropdown
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllRead.mutateAsync();
      qc.invalidateQueries({ queryKey: getGetNotificationsQueryKey() });
    } catch {
      // handled silently in header dropdown
    }
  };

  const filteredNav = searchQuery.trim()
    ? navItems.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()),
      )
    : navItems;

  const firstInitial =
    user?.name
      ?.trim()
      .split(/\s+/)
      .filter(Boolean)[0]?.[0] ?? "؟";

  return (
    <div className="min-h-screen bg-[#0B1F14] flex" dir="rtl">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ─── Sidebar ─── */}
      <aside
        className={`
          print:hidden fixed top-0 right-0 h-[100dvh] w-64 bg-[#0D2318] border-l border-[#C9A84C]/15
          flex flex-col z-40 transition-transform duration-300
          ${sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"}
        `}
      >
        <div className="px-4 py-3.5 border-b border-[#C9A84C]/15 flex items-center justify-between gap-2">
          <Link href="/" className="inline-flex min-w-0 hover:opacity-90 transition-opacity">
            <AkfeenLogo variant="horizontal" size="sm" subtitle="أكاديمية القرآن الكريم" />
          </Link>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-[#C8B89A]/70 hover:text-[#C9A84C] hover:bg-white/5 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile quick search inside drawer */}
        <div className="sm:hidden px-3 pt-3">
          <div className="flex items-center gap-2 bg-[#162F20] border border-[#C9A84C]/15 rounded-xl px-3 py-2">
            <Search className="w-3.5 h-3.5 text-[#C8B89A]/50 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في الصفحات..."
              aria-label="بحث سريع في صفحات اللوحة"
              className="w-full bg-transparent text-[#F0E6D3] text-xs placeholder:text-[#C8B89A]/50 focus:outline-none"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {(searchQuery.trim() ? filteredNav : navItems).map((item) => {
            const isActive = isNavItemActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`
                  flex items-center gap-3 min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium
                  transition-all duration-200 select-none
                  ${
                    isActive
                      ? "bg-[#C9A84C]/15 text-[#C9A84C] border border-[#C9A84C]/25 shadow-sm"
                      : "text-[#C8B89A] hover:bg-white/5 hover:text-[#F0E6D3]"
                  }
                `}
              >
                <item.icon
                  className={`w-4 h-4 shrink-0 ${isActive ? "text-[#C9A84C]" : "text-[#C8B89A]/60"}`}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.soon && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/20 text-[#C9A84C]/70 font-bold leading-none shrink-0">
                    قريباً
                  </span>
                )}
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C9A84C] shrink-0" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#C9A84C]/15 space-y-1.5">
          <Link
            href="/dashboard/account"
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
              location === "/dashboard/account"
                ? "bg-[#C9A84C]/15 border-[#C9A84C]/35"
                : "bg-[#C9A84C]/5 border-[#C9A84C]/15 hover:border-[#C9A84C]/30"
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] flex items-center justify-center text-[#0B1F14] text-xs font-black shrink-0">
              {firstInitial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[#F0E6D3] text-xs font-bold truncate">{user?.name}</p>
              <span className={`text-[11px] font-bold ${roleBadgeClass}`}>{roleLabel}</span>
            </div>
          </Link>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-[#C8B89A]/75 hover:text-red-400 hover:bg-red-500/10 text-sm font-medium transition-all duration-200 disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            <span>{loggingOut ? "جارٍ الخروج..." : "تسجيل الخروج"}</span>
          </button>
        </div>
      </aside>

      {/* ─── Main area ─── */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0 lg:mr-64 print:mr-0">
        <header className="print:hidden sticky top-0 z-20 bg-[#0B1F14]/95 backdrop-blur-md border-b border-[#C9A84C]/15 px-3 sm:px-6 h-16 flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            aria-label="فتح القائمة"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-[#162F20] border border-[#C9A84C]/20 text-[#C8B89A] hover:text-[#C9A84C] transition-colors shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0">
            <p className="text-[#F0E6D3] font-bold text-[15px] truncate">{pageTitle}</p>
          </div>

          {/* Quick search */}
          <div ref={searchRef} className="hidden sm:block relative w-48">
            <div className="flex items-center gap-2 bg-[#162F20] border border-[#C9A84C]/15 focus-within:border-[#C9A84C]/40 rounded-xl px-3 py-1.5">
              <Search className="w-3.5 h-3.5 text-[#C8B89A]/40 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filteredNav.length > 0) {
                    navigate(filteredNav[0].href);
                    setSearchQuery("");
                    setSearchOpen(false);
                  }
                }}
                placeholder="بحث في الصفحات..."
                aria-label="بحث سريع في صفحات اللوحة"
                className="w-full bg-transparent text-[#F0E6D3] text-xs placeholder:text-[#C8B89A]/35 focus:outline-none"
              />
            </div>
            {searchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#0D2318] border border-[#C9A84C]/25 rounded-xl shadow-xl overflow-hidden z-50">
                {filteredNav.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-[#C8B89A]/50">لا توجد نتائج</p>
                ) : (
                  filteredNav.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => {
                        navigate(item.href);
                        setSearchQuery("");
                        setSearchOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#F0E6D3] hover:bg-[#C9A84C]/10 text-right transition-colors"
                    >
                      <item.icon className="w-3.5 h-3.5 text-[#C9A84C]" />
                      <span>{item.label}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Notifications dropdown */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              aria-label="الإشعارات"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative w-9 h-9 rounded-xl bg-[#162F20] border border-[#C9A84C]/15 flex items-center justify-center text-[#C8B89A] hover:text-[#C9A84C] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A84C] text-[#0B1F14] text-[10px] font-black flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:left-0 top-16 sm:top-full mt-1 sm:mt-2 sm:w-80 bg-[#0D2318] border border-[#C9A84C]/25 rounded-2xl shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#C9A84C]/15 flex items-center justify-between">
                  <p className="text-[#F0E6D3] text-xs font-bold">
                    الإشعارات {unreadCount > 0 ? `(${unreadCount} غير مقروء)` : ""}
                  </p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAll}
                      className="text-[#C9A84C] text-[11px] font-bold flex items-center gap-1 hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> تحديد الكل
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#C9A84C]/10">
                  {latestNotifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-[#C8B89A]/50">
                      لا توجد إشعارات حالياً
                    </p>
                  ) : (
                    latestNotifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void handleMarkOne(n.id, n.read);
                          if (isSafeInternalActionUrl(n.actionUrl)) {
                            setNotifOpen(false);
                            navigate(n.actionUrl);
                          }
                        }}
                        className={`w-full text-right px-4 py-3 hover:bg-white/5 transition-colors ${
                          n.priority === "urgent"
                            ? "border-r-2 border-r-red-400"
                            : n.priority === "high"
                              ? "border-r-2 border-r-[#C9A84C]"
                              : ""
                        } ${!n.read ? "bg-[#C9A84C]/5" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[#F0E6D3] flex items-center gap-1.5">
                            {!n.read && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A84C] shrink-0" />
                            )}
                            {n.title}
                          </p>
                          <span className="text-[10px] text-[#C8B89A]/40 shrink-0">
                            {formatArabicShortDate(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#C8B89A]/65 mt-1 line-clamp-2">
                          {n.body}
                        </p>
                        {(n.couponCode || isSafeInternalActionUrl(n.actionUrl)) && (
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {n.couponCode && (
                              <span
                                dir="ltr"
                                className="px-1.5 py-0.5 rounded bg-[#C9A84C]/15 border border-dashed border-[#C9A84C]/40 text-[#E2C06E] font-mono text-[10px] font-bold"
                              >
                                {n.couponCode}
                              </span>
                            )}
                            {isSafeInternalActionUrl(n.actionUrl) && (
                              <span className="text-[10px] text-[#C9A84C] font-bold">
                                {n.actionLabel || "فتح ←"}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    ))
                  )}
                </div>
                {notificationsPageHref && (
                  <div className="px-4 py-2.5 border-t border-[#C9A84C]/15 text-center">
                    <Link
                      href={notificationsPageHref}
                      onClick={() => setNotifOpen(false)}
                      className="text-[#C9A84C] text-xs font-bold hover:underline"
                    >
                      عرض جميع الإشعارات
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          <Link
            href="/dashboard/account"
            aria-label="حسابي"
            className="hidden sm:flex w-9 h-9 rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E2C06E] items-center justify-center text-[#0B1F14] text-xs font-black hover:opacity-90 transition-opacity"
          >
            {firstInitial}
          </Link>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 print:p-0 min-w-0">{children}</main>

        <footer className="print:hidden border-t border-[#C9A84C]/10 px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-1 text-center sm:text-right">
          <p className="text-[#C8B89A]/50 text-xs">© {new Date().getFullYear()} أكاديمية عاكفين — جميع الحقوق محفوظة</p>
          <p className="text-[#C8B89A]/45 text-xs">الإصدار 1.0.0</p>
        </footer>
      </div>
    </div>
  );
}
