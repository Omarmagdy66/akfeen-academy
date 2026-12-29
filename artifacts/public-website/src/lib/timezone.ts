export const COMMON_TIMEZONES = [
  { id: "Africa/Cairo", label: "القاهرة (مصر)" },
  { id: "Asia/Riyadh", label: "الرياض (السعودية)" },
  { id: "Asia/Dubai", label: "دبي (الإمارات)" },
  { id: "Asia/Kuwait", label: "الكويت" },
  { id: "Asia/Qatar", label: "الدوحة (قطر)" },
  { id: "Asia/Amman", label: "عمّان (الأردن)" },
  { id: "Africa/Casablanca", label: "الدار البيضاء (المغرب)" },
  { id: "Africa/Algiers", label: "الجزائر" },
  { id: "Europe/Istanbul", label: "إسطنبول (تركيا)" },
  { id: "Europe/London", label: "لندن (بريطانيا)" },
  { id: "Europe/Berlin", label: "برلين (أوروبا)" },
  { id: "America/New_York", label: "نيويورك (شرق أمريكا)" },
  { id: "America/Toronto", label: "تورونتو (كندا)" },
] as const;

const STORAGE_KEY = "akfeen_tz";

export function detectBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Riyadh";
  } catch {
    return "Asia/Riyadh";
  }
}

export function getUserTimeZone(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
  } catch {
    /* ignore */
  }
  return detectBrowserTimeZone();
}

export function setUserTimeZone(tz: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, tz);
    window.dispatchEvent(new CustomEvent("akfeen:tz-change", { detail: tz }));
  } catch {
    /* ignore */
  }
}
