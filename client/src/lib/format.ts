import i18n from "../i18n";

/** 12560000 -> "12 560 000" */
export const fmtNum = (n: number) => Math.round(n).toLocaleString("ru-RU").replace(/ /g, " ");

export const fmtMoney = (n: number) => `${fmtNum(n)} ${i18n.t("admin.currency")}`;

/** Grafik o'qi uchun: 12000000 -> "12 mln" */
export const fmtMln = (n: number) => {
  const v = n / 1e6;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${i18n.t("admin.mln")}`;
};

const MONTHS: Record<string, string[]> = {
  uz: ["Yan", "Fev", "Mar", "Apr", "May", "Iyun", "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"],
  ru: ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const months = () => MONTHS[i18n.resolvedLanguage ?? "uz"] ?? MONTHS.uz;

/** "2026-01-26" -> "26 Yan" */
export const fmtDayShort = (s: string) => `${Number(s.slice(8, 10))} ${months()[Number(s.slice(5, 7)) - 1]}`;
/** "2026-01" -> "Yan 26" */
export const fmtMonth = (s: string) => `${months()[Number(s.slice(5, 7)) - 1]} ${s.slice(2, 4)}`;
/** "2026-01-26 03:00:00" -> "26 Yan, 03:00" */
export const fmtDateTime = (s: string) => `${fmtDayShort(s)}, ${s.slice(11, 16)}`;
export const fmtTime = (s: string) => s.slice(11, 16);
