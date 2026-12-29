import { Link } from "wouter";
import { ChevronLeft, AlertTriangle, RefreshCw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function CircleProgress({
  pct,
  size = 96,
  strokeWidth = 8,
  color = "#C9A84C",
  label,
}: {
  pct: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}) {
  const safePct = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0));
  const r = size / 2 - strokeWidth - 2;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="#0B1F14" strokeWidth={strokeWidth} />
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - safePct / 100)}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <span className="font-black leading-none" style={{ color, fontSize: size * 0.18 }}>
          {safePct}٪
        </span>
        {label && (
          <span className="text-[#C8B89A]/50 leading-none" style={{ fontSize: size * 0.115 }}>
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

export function StatCard({
  value,
  label,
  sub,
  color = "text-[#C9A84C]",
  borderColor = "border-[#C9A84C]/20",
  icon: Icon,
}: {
  value: string | number;
  label: string;
  sub?: string;
  color?: string;
  borderColor?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className={`bg-[#162F20] rounded-2xl p-3.5 sm:p-4 border ${borderColor} min-w-0`}>
      {Icon && <Icon className={`w-4 h-4 ${color} mb-2 sm:mb-2.5`} />}
      <p className={`text-lg sm:text-xl font-black ${color} leading-tight break-words`}>{value}</p>
      <p className="text-[#F0E6D3] text-xs font-semibold mt-1.5 leading-snug">{label}</p>
      {sub && <p className="text-[#C8B89A]/60 text-[11px] mt-0.5 leading-snug">{sub}</p>}
    </div>
  );
}

export function SectionHeader({
  title,
  href,
  linkText = "عرض الكل",
}: {
  title: string;
  href?: string;
  linkText?: string;
}) {
  return (
    <div className="px-5 py-4 border-b border-[#C9A84C]/10 flex items-center justify-between">
      <h2 className="text-[#F0E6D3] font-bold text-sm">{title}</h2>
      {href && (
        <Link
          href={href}
          className="text-[#C9A84C]/60 text-xs flex items-center gap-1 hover:text-[#C9A84C] transition-colors"
        >
          {linkText} <ChevronLeft className="w-3 h-3" />
        </Link>
      )}
    </div>
  );
}

export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: { label: string; value: NoInfer<T>; count?: number }[];
  active: T;
  onChange: (v: NoInfer<T>) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex gap-1 bg-[#162F20] border border-[#C9A84C]/15 rounded-xl p-1 max-w-full overflow-x-auto sm:w-fit sm:flex-wrap ${className}`}
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={`shrink-0 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap
            ${active === t.value ? "bg-[#C9A84C] text-[#0B1F14]" : "text-[#C8B89A]/70 hover:text-[#C8B89A]"}`}
        >
          {t.label}
          {t.count !== undefined ? ` (${t.count})` : ""}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({
  label,
  value,
  max = 100,
  color = "bg-[#C9A84C]",
  className = "",
}: {
  label: string;
  value: number;
  max?: number;
  color?: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[#C8B89A]/70 text-xs">{label}</span>
        <span className="text-[#F0E6D3] text-xs font-bold">{pct}٪</span>
      </div>
      <div className="h-1.5 bg-[#0B1F14] rounded-full overflow-hidden border border-[#C9A84C]/8">
        <div
          className={`h-full rounded-full ${color} transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function EmptyState({
  emoji = "✨",
  title,
  message,
}: {
  emoji?: string;
  title: string;
  message?: string;
}) {
  return (
    <div className="text-center py-12">
      <div className="text-4xl mb-3">{emoji}</div>
      <p className="text-[#F0E6D3] font-bold">{title}</p>
      {message && <p className="text-[#C8B89A]/50 text-sm mt-1">{message}</p>}
    </div>
  );
}

export function ErrorState({
  title = "تعذر تحميل البيانات",
  message = "حدث خطأ أثناء الاتصال بالخادم، يرجى المحاولة مرة أخرى.",
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="bg-[#162F20] border border-red-500/20 rounded-2xl p-8 text-center">
      <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-3" />
      <p className="text-[#F0E6D3] font-bold text-sm">{title}</p>
      <p className="text-[#C8B89A]/60 text-xs mt-1">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A84C]/15 border border-[#C9A84C]/30 text-[#C9A84C] text-xs font-bold hover:bg-[#C9A84C]/25 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> إعادة المحاولة
        </button>
      )}
    </div>
  );
}

export function ScoreDisplay({
  tajweed,
  memorization,
  attention,
}: {
  tajweed: number;
  memorization: number;
  attention: number;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {[
        { label: "تجويد", value: tajweed, color: "text-blue-400" },
        { label: "حفظ", value: memorization, color: "text-emerald-400" },
        { label: "انتباه", value: attention, color: "text-[#C9A84C]" },
      ].map((s) => (
        <div
          key={s.label}
          className="bg-[#0B1F14] rounded-xl px-3 py-2 border border-[#C9A84C]/8 text-center"
        >
          <p className={`font-black text-sm ${s.color}`}>{s.value}٪</p>
          <p className="text-[#C8B89A]/50 text-[10px] mt-0.5">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

export function DashCard({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`bg-[#162F20] rounded-2xl border border-[#C9A84C]/15 overflow-hidden ${className}`}>
      {children}
    </div>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  const cls =
    score >= 90
      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
      : score >= 80
        ? "bg-[#C9A84C]/10 border-[#C9A84C]/25 text-[#C9A84C]"
        : score >= 70
          ? "bg-amber-500/10 border-amber-500/25 text-amber-400"
          : "bg-red-500/10 border-red-500/25 text-red-400";
  const label =
    score >= 90 ? "ممتاز" : score >= 80 ? "جيد جداً" : score >= 70 ? "جيد" : "يحتاج تطوير";
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${cls}`}>{label}</span>
  );
}

export function AvatarInitials({
  name,
  size = 8,
  className = "",
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const initials = name.trim()[0] ?? "؟";
  const px = size * 4;
  return (
    <div
      style={{ width: px, height: px }}
      className={`rounded-full bg-[#C9A84C]/15 border border-[#C9A84C]/25 flex items-center justify-center shrink-0 ${className}`}
    >
      <span className="text-[#C9A84C] font-black leading-none" style={{ fontSize: Math.max(10, px * 0.42) }}>
        {initials}
      </span>
    </div>
  );
}
