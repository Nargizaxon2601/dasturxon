const pad = (n: number) => String(n).padStart(2, "0");

/** Sana -> "YYYY-MM-DD" (mahalliy vaqt) */
export const dayStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Sana -> "YYYY-MM-DD HH:MM:SS" (mahalliy vaqt) */
export const dateTimeStr = (d: Date) =>
  `${dayStr(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

export const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
