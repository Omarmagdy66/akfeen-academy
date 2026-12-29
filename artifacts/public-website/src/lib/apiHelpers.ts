import { getUserTimeZone } from "./timezone";

export type SessionStatus = "scheduled" | "completed" | "cancelled" | "live";
export type JuzStatus = "memorized" | "reviewing" | "in_progress" | "not_started";

const ARABIC_LOCALE = "ar-SA-u-ca-gregory-nu-latn";

function safeTimeZoneOpt(): { timeZone?: string } {
  try {
    const tz = getUserTimeZone();
    Intl.DateTimeFormat(ARABIC_LOCALE, { timeZone: tz });
    return { timeZone: tz };
  } catch {
    return {};
  }
}

export const sessionStatusAr: Record<string, string> = {
  scheduled: "قادمة",
  completed: "مكتملة",
  cancelled: "ملغاة",
  live: "جارية",
};

export const sessionStatusStyle: Record<string, string> = {
  scheduled: "bg-[#C9A84C]/10 border-[#C9A84C]/25 text-[#C9A84C]",
  live: "bg-emerald-500/15 border-emerald-500/35 text-emerald-400",
  completed: "bg-blue-500/10 border-blue-500/25 text-blue-400",
  cancelled: "bg-red-500/10 border-red-500/25 text-red-400",
};

export function formatArabicDate(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ARABIC_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...safeTimeZoneOpt(),
  });
}

export function formatArabicShortDate(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ARABIC_LOCALE, {
    day: "numeric",
    month: "short",
    ...safeTimeZoneOpt(),
  });
}

export function formatArabicTime(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(ARABIC_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...safeTimeZoneOpt(),
  });
}

export function formatDueDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(ARABIC_LOCALE, { day: "numeric", month: "long" });
}

export function computeAttendanceRate(
  sessions: Array<{ status: string }>,
): number | null {
  const completed = sessions.filter((s) => s.status === "completed").length;
  const cancelled = sessions.filter((s) => s.status === "cancelled").length;
  const denom = completed + cancelled;
  if (denom === 0) return null;
  return Math.round((completed / denom) * 100);
}

export function buildFullJuzGrid(
  apiJuz: Array<{ juzNumber: number; status: string; pct: string }>,
): Array<{ juz: number; status: JuzStatus; pct: number }> {
  const map = new Map(apiJuz.map((j) => [j.juzNumber, j]));
  return Array.from({ length: 30 }, (_, i) => {
    const n = i + 1;
    const entry = map.get(n);
    return {
      juz: n,
      status: (entry?.status ?? "not_started") as JuzStatus,
      pct: parseFloat(entry?.pct ?? "0") || 0,
    };
  });
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): void {
  const escape = (val: string | number | null | undefined) => {
    let raw = String(val ?? "");
    if (typeof val === "string" && /^[\t\r\n ]*[=+\-@]/.test(raw)) {
      raw = `'${raw}`;
    }
    const s = raw.replace(/"/g, '""');
    return `"${s}"`;
  };
  const lines = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
