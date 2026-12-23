import type { Language } from "./ui-language";

export type DateValue = string | null | undefined;
export function businessDate(
  value: DateValue,
  language: Language,
  time = false,
) {
  if (!value) return "—";
  const date = new Date(time ? value : value.slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
    timeZone: time ? "Asia/Ho_Chi_Minh" : "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(time && { hour: "2-digit", minute: "2-digit", hour12: false }),
  }).format(date);
}
