import { BarChart3, Bike, Calculator, ChefHat, ConciergeBell, Crown, Headset, Package, Users, type LucideIcon } from "lucide-react";
import i18n from "../../i18n";

const MAP: Record<string, { Icon: LucideIcon; cls: string; bg: string }> = {
  crown: { Icon: Crown, cls: "text-accent-500", bg: "bg-accent-500/12" },
  chart: { Icon: BarChart3, cls: "text-brand-600", bg: "bg-brand-500/12" },
  calculator: { Icon: Calculator, cls: "text-brand-600", bg: "bg-brand-500/12" },
  bell: { Icon: ConciergeBell, cls: "text-brand-600", bg: "bg-brand-500/12" },
  chef: { Icon: ChefHat, cls: "text-violet-600", bg: "bg-violet-500/12" },
  box: { Icon: Package, cls: "text-slate-700", bg: "bg-slate-500/10" },
  bike: { Icon: Bike, cls: "text-red-500", bg: "bg-red-500/10" },
  users: { Icon: Users, cls: "text-sky-600", bg: "bg-sky-500/12" },
  headset: { Icon: Headset, cls: "text-accent-500", bg: "bg-accent-500/12" },
};

export const roleStyle = (icon: string) => MAP[icon] ?? MAP.users;

/** Tizim rollari tarjima qilinadi, maxsus rollar o'z nomi bilan */
export function roleLabel(code: string, name?: string) {
  return i18n.exists(`roles.${code}`) ? i18n.t(`roles.${code}`) : name ?? code;
}

export function RoleBadge({ icon, code, name }: { icon: string; code: string; name: string }) {
  const s = roleStyle(icon);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-medium whitespace-nowrap ${s.bg} ${s.cls}`}>
      <s.Icon className="h-4 w-4" /> <span className="text-slate-800">{roleLabel(code, name)}</span>
    </span>
  );
}
