import type { TFunction } from "i18next";
import { fmtNum } from "./format";

/** Jurnal yozuvi parametrlarini matnga tayyorlash (rol nomi, to'lov usuli, summa formati) */
export function activityText(t: TFunction, type: string, params: Record<string, string>) {
  const p: Record<string, string> = { ...params };
  if (p.role) p.roleName = t(`roles.${p.role}`, { defaultValue: p.role });
  if (p.method) p.method = t(`admin.payMethods.${p.method}`, { defaultValue: p.method });
  for (const k of ["amount", "from", "to"]) if (p[k] && /^\d+$/.test(p[k])) p[k] = fmtNum(Number(p[k]));
  return t(`admin.activity.${type}`, { ...p, defaultValue: type });
}
