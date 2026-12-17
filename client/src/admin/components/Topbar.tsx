import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bell, Building2, ChevronDown, ChevronLeft, Expand, LogOut, Shrink } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { adminApi, type Notification } from "../../lib/api";
import { fmtDateTime } from "../../lib/format";
import { FlagGB, FlagRU, FlagUZ } from "../../components/Flags";
import { useAdmin } from "../AdminContext";

/** Tashqariga bosilganda yopiladigan ochiluvchi menyu */
export function Dropdown({ button, children, align = "right" }: { button: (open: boolean) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{button(open)}</div>
      {open && (
        <div className={`absolute top-full z-50 mt-2 min-w-full rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-black/5 ${align === "right" ? "right-0" : "left-0"}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export const pill = "flex h-[52px] items-center gap-2.5 rounded-2xl bg-white px-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] ring-1 ring-black/5 hover:bg-slate-50";
const LANGS = [
  { code: "uz", label: "UZ", Flag: FlagUZ },
  { code: "ru", label: "RU", Flag: FlagRU },
  { code: "en", label: "EN", Flag: FlagGB },
];

export function Topbar({ title, subtitle, back, icon, extra, hideBranch }: { title: ReactNode; subtitle: ReactNode; back?: boolean; icon?: ReactNode; extra?: ReactNode; hideBranch?: boolean }) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const { branch, setBranch, data, reload, locked } = useAdmin();
  const navigate = useNavigate();
  const [notes, setNotes] = useState<Notification[]>([]);
  const [isFull, setIsFull] = useState(!!document.fullscreenElement);

  useEffect(() => {
    const h = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  const lang = LANGS.find((l) => l.code === i18n.resolvedLanguage) ?? LANGS[0];
  const branchName = branch === "all" ? t("admin.allBranches") : data?.branches.find((b) => String(b.id) === branch)?.name ?? t("admin.allBranches");
  const initials = user?.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("") ?? "";

  return (
    <header className="flex items-center gap-4 pb-5">
      {back && (
        <button onClick={() => navigate(-1)} className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-white" aria-label="Back">
          <ChevronLeft className="h-7 w-7" />
        </button>
      )}
      {icon && <span className="flex h-12 w-12 shrink-0 items-center justify-center text-slate-800 [&>svg]:h-10 [&>svg]:w-10">{icon}</span>}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[26px] font-bold tracking-tight">{title}</h1>
        <p className="truncate text-[16px] text-slate-700">{subtitle}</p>
      </div>

      {!hideBranch && (
      <Dropdown
        button={() => (
          <button className={`${pill} min-w-[225px] font-semibold`}>
            <Building2 className="h-6 w-6 text-brand-600" />
            <span className="flex-1 text-left text-[17px]">{branchName}</span>
            <ChevronDown className="h-5 w-5" />
          </button>
        )}
      >
        {(close) => (
          <>
            {[...(locked ? [] : [{ id: "all", name: t("admin.allBranches") }]), ...(data?.branches ?? []).map((b) => ({ id: String(b.id), name: b.name }))].map((b) => (
              <button
                key={b.id}
                onClick={() => { setBranch(b.id); close(); }}
                className={`block w-full rounded-lg px-3 py-2 text-left whitespace-nowrap hover:bg-slate-100 ${branch === b.id ? "font-semibold text-brand-700" : ""}`}
              >
                {b.name}
              </button>
            ))}
          </>
        )}
      </Dropdown>
      )}
      {extra}

      <Dropdown
        button={() => (
          <button className={`${pill} font-semibold`}>
            <lang.Flag />
            <span className="text-[17px]">{lang.label}</span>
            <ChevronDown className="h-5 w-5" />
          </button>
        )}
      >
        {(close) =>
          LANGS.map((l) => (
            <button key={l.code} onClick={() => { i18n.changeLanguage(l.code); close(); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-slate-100">
              <l.Flag /> {l.label}
            </button>
          ))
        }
      </Dropdown>

      <Dropdown
        button={() => (
          <button
            className={`${pill} relative w-[52px] justify-center px-0`}
            aria-label={t("admin.notifications.title")}
            onClick={() => adminApi.notifications().then((r) => setNotes(r.items))}
          >
            <Bell className="h-6 w-6" />
            {!!data?.unreadNotifications && <span className="absolute top-2.5 right-3 h-3 w-3 rounded-full bg-red-500 ring-2 ring-white" />}
          </button>
        )}
      >
        {() => (
          <div className="w-[340px] p-1">
            <div className="flex items-center justify-between px-2 py-1.5">
              <b>{t("admin.notifications.title")}</b>
              <button className="text-sm text-brand-700 hover:underline" onClick={() => adminApi.readNotifications().then(reload).then(() => setNotes((n) => n.map((x) => ({ ...x, read: true }))))}>
                {t("admin.notifications.markRead")}
              </button>
            </div>
            {notes.length === 0 && <p className="px-2 py-3 text-sm text-slate-500">{t("admin.notifications.empty")}</p>}
            {notes.map((n) => (
              <div key={n.id} className={`rounded-lg px-2 py-2 text-sm ${n.read ? "text-slate-500" : "bg-brand-500/5"}`}>
                <div>{t(`admin.notifications.${n.type}`, n.params)}</div>
                <div className="text-xs text-slate-400">{fmtDateTime(n.at)}</div>
              </div>
            ))}
          </div>
        )}
      </Dropdown>

      <button
        className={`${pill} w-[52px] justify-center px-0`}
        aria-label={t("admin.fullscreen")}
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
      >
        {isFull ? <Shrink className="h-6 w-6" /> : <Expand className="h-6 w-6" />}
      </button>

      <Dropdown
        button={() => (
          <button className={`${pill} h-[60px] gap-3 pr-4 pl-2`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-lg font-bold text-white">{initials}</span>
            <span className="text-left leading-tight">
              <b className="block text-[17px]">{user?.fullName}</b>
              <span className="text-[15px] text-slate-600">{user && t(`roles.${user.role}`)}</span>
            </span>
            <ChevronDown className="ml-2 h-5 w-5" />
          </button>
        )}
      >
        {() => (
          <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-red-600 hover:bg-red-50">
            <LogOut className="h-5 w-5" /> {t("admin.profile.logout")}
          </button>
        )}
      </Dropdown>
    </header>
  );
}
