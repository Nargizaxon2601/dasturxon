import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, BarChart3, BookOpen, Check, CloudUpload, Database, FileText, Megaphone, Package,
  Percent, Plus, Puzzle, Server, ShoppingBag, Store, User, UserCheck, UserPlus, Users, Utensils, Bike, LogIn, KeyRound,
} from "lucide-react";
import { fmtDayShort, fmtMoney, fmtMonth, fmtDateTime, fmtTime } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { activityText } from "../../lib/activity";
import { StatCards } from "../components/StatCards";
import { Card, CardTitle, IconTile } from "../components/Card";
import { LineChart } from "../components/LineChart";
import { Donut } from "../components/Donut";

const STATUS_COLORS: Record<string, string> = {
  ready: "#22a447", preparing: "#f5a01a", new: "#1f7ae0", delivering: "#8b4fd8", cancelled: "#c9ced6",
};
const BRANCH_TONES = [
  { tile: "green" as const, bar: "bg-brand-500" },
  { tile: "orange" as const, bar: "bg-[#a77d18]" },
  { tile: "blue" as const, bar: "bg-sky-500" },
];

type Period = "daily" | "weekly" | "monthly" | "yearly";

export default function DashboardPage() {
  const { t } = useTranslation();
  const { data, showToast } = useAdmin();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<Period>("daily");

  const points = useMemo(() => {
    const rows = data?.revenue[period] ?? [];
    return rows.map((r) => ({
      label: period === "monthly" ? fmtMonth(r.key) : period === "yearly" ? r.key : fmtDayShort(r.key),
      value: r.value,
    }));
  }, [data, period, t]);

  const statusTotal = data?.statusToday.reduce((a, s) => a + s.count, 0) ?? 0;

  const quick = [
    { key: "newBranch", Icon: Plus, tone: "green" as const, to: "/admin/branches?new=1" },
    { key: "newStaff", Icon: Users, tone: "green" as const },
    { key: "newDish", Icon: BookOpen, tone: "orange" as const },
    { key: "promo", Icon: Percent, tone: "red" as const },
    { key: "broadcast", Icon: Megaphone, tone: "orange" as const },
    { key: "report", Icon: BarChart3, tone: "purple" as const },
  ];

  const moduleIcons: Record<string, { Icon: typeof ShoppingBag; tone: "orange" | "purple" | "slate" | "red" | "green" }> = {
    orders: { Icon: ShoppingBag, tone: "orange" },
    menu: { Icon: Utensils, tone: "orange" },
    stock: { Icon: Package, tone: "purple" },
    staff: { Icon: Users, tone: "slate" },
    crm: { Icon: User, tone: "slate" },
    delivery: { Icon: Bike, tone: "red" },
    statistics: { Icon: BarChart3, tone: "green" },
    reports: { Icon: FileText, tone: "purple" },
  };

  const activityIcon: Record<string, typeof UserPlus> = {
    user_created: UserPlus, menu_updated: Store, password_changed: KeyRound, promo_created: Percent,
    login: LogIn, branch_created: Store, branch_updated: Store, branch_deleted: Store,
  };

  const sysOk = data ? data.system.server && data.system.database : true;

  return (
    <>
      <Topbar
        title={<>{t("admin.greeting", { name: t("roles.admin") })} <span className="inline-block">👋</span></>}
        subtitle={t("admin.greetingSub")}
      />
      <StatCards />

      <div className="mt-4 grid grid-cols-[1.75fr_1.15fr_0.9fr] gap-4">
        <Card>
          <CardTitle
            right={
              <div className="flex rounded-full bg-slate-100 p-1 text-[14px]">
                {(["daily", "weekly", "monthly", "yearly"] as Period[]).map((p) => (
                  <button key={p} onClick={() => setPeriod(p)}
                    className={`rounded-full px-4 py-1 font-medium ${period === p ? "bg-brand-600 text-white" : "text-slate-700 hover:text-slate-900"}`}>
                    {t(`admin.revenue.${p}`)}
                  </button>
                ))}
              </div>
            }
          >
            {t("admin.revenue.title")}
          </CardTitle>
          <LineChart points={points} />
        </Card>

        <Card>
          <CardTitle extra={t("admin.status.today")}>{t("admin.status.title")}</CardTitle>
          <div className="flex items-center gap-5 pt-3">
            <Donut size={156} thickness={24} segments={(data?.statusToday ?? []).map((s) => ({ value: s.count, color: STATUS_COLORS[s.key] }))}>
              <span className="text-[32px] leading-none font-bold">{statusTotal}</span>
              <span className="text-lg font-semibold">{t("admin.stats.pcs")}</span>
            </Donut>
            <ul className="flex-1 space-y-3 text-[14.5px]">
              {data?.statusToday.map((s) => (
                <li key={s.key} className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: STATUS_COLORS[s.key] }} />
                  <span className="flex-1">{t(`admin.status.${s.key}`)}</span>
                  <b className="whitespace-nowrap">{s.count} {t("admin.stats.pcs")}</b>
                  <span className="w-14 text-right text-slate-600">({statusTotal ? ((s.count / statusTotal) * 100).toFixed(1) : 0}%)</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card>
          <CardTitle extra={t("admin.status.today")}>{t("admin.branchRevenue")}</CardTitle>
          <ul className="space-y-4">
            {data?.branchRevenue.map((b, i) => (
              <li key={b.id} className="flex items-center gap-3">
                <IconTile tone={BRANCH_TONES[i % 3].tile} size="md"><Store className="h-6 w-6" /></IconTile>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-medium">{b.name}</div>
                  <div className="text-[14px] font-semibold text-brand-700">{fmtMoney(b.value)}</div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                    <div className={`h-1.5 rounded-full ${BRANCH_TONES[i % 3].bar}`} style={{ width: `${b.share}%` }} />
                  </div>
                </div>
                <span className="w-9 text-right text-[14px]">{b.share}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <h2 className="mt-5 mb-3 text-[19px] font-bold">{t("admin.quick.title")}</h2>
      <div className="grid grid-cols-6 gap-3">
        {quick.map((q) => (
          <button key={q.key} onClick={() => (q.to ? navigate(q.to) : showToast(t("admin.soonAction")))}
            className="flex items-center justify-center gap-3 rounded-2xl bg-white px-3 py-3.5 text-[16px] font-semibold shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04] transition hover:-translate-y-0.5 hover:shadow-md">
            <IconTile tone={q.tone} size="md"><q.Icon className="h-6 w-6" strokeWidth={2.2} /></IconTile>
            {t(`admin.quick.${q.key}`)}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-[1.3fr_1.1fr_0.85fr] gap-4">
        <Card>
          <CardTitle>{t("admin.modules.title")}</CardTitle>
          <div className="grid grid-cols-4 gap-3">
            {data?.modules.map((m) => {
              const mi = moduleIcons[m.key];
              return (
                <div key={m.key} className="relative rounded-xl bg-white p-3 ring-1 ring-slate-200/80">
                  <IconTile tone={mi.tone} size="sm"><mi.Icon className="h-6 w-6" /></IconTile>
                  {m.enabled && (
                    <span className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-white">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                  )}
                  <div className="mt-2 text-[14.5px] font-medium">{t(`admin.modules.${m.key}`)}</div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardTitle right={<button onClick={() => navigate("/admin/log")} className="flex items-center gap-1 text-[14px] font-medium text-brand-700 hover:underline">{t("admin.activity.all")} <ArrowRight className="h-4 w-4" /></button>}>
            {t("admin.activity.title")}
          </CardTitle>
          <ul className="divide-y divide-slate-100">
            {data?.activity.map((a) => {
              const Icon = activityIcon[a.type] ?? UserCheck;
              const params = { ...a.params, roleName: a.params.role ? t(`roles.${a.params.role}`) : "" };
              return (
                <li key={a.id} className="flex items-center gap-3 py-2.5 text-[14.5px]">
                  <Icon className="h-5 w-5 shrink-0 text-brand-600" />
                  <span className="flex-1 truncate">{activityText(t, a.type, params)}</span>
                  <span className="text-slate-600">{fmtTime(a.at)}</span>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardTitle right={<span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${sysOk ? "bg-brand-500/12 text-brand-700" : "bg-red-100 text-red-700"}`}>{sysOk ? t("admin.system.stable") : t("admin.system.problem")}</span>}>
            {t("admin.system.title")}
          </CardTitle>
          {data && (
            <ul className="space-y-3.5 text-[15px]">
              <SysRow Icon={Server} label={t("admin.system.server")} value={<Online ok={data.system.server} />} />
              <SysRow Icon={Database} label={t("admin.system.database")} value={<Online ok={data.system.database} />} />
              <SysRow Icon={CloudUpload} label={t("admin.system.backup")} value={<span className="text-[13.5px] text-slate-700">{t("admin.system.last")}: {data.system.lastBackupAt ? fmtDateTime(data.system.lastBackupAt) : "—"}</span>} />
              <SysRow Icon={Puzzle} label={t("admin.system.integrations")} iconClass="text-accent-500" value={<span className="text-[14px] font-medium text-brand-700">{t("admin.system.active", { n: data.system.integrations })}</span>} />
            </ul>
          )}
        </Card>
      </div>
    </>
  );

  function Online({ ok }: { ok: boolean }) {
    return (
      <span className={`flex items-center gap-1.5 text-[14px] ${ok ? "text-brand-700" : "text-red-600"}`}>
        <span className={`h-2 w-2 rounded-full ${ok ? "bg-brand-500" : "bg-red-500"}`} />
        {ok ? t("admin.system.online") : t("admin.system.offline")}
      </span>
    );
  }
}

function SysRow({ Icon, label, value, iconClass = "text-brand-600" }: { Icon: typeof Server; label: string; value: React.ReactNode; iconClass?: string }) {
  return (
    <li className="flex items-center gap-3">
      <Icon className={`h-6 w-6 ${iconClass}`} />
      <span className="flex-1 font-medium">{label}</span>
      {value}
    </li>
  );
}
