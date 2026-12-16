import { useTranslation } from "react-i18next";
import { FlagGB, FlagRU, FlagUZ } from "./Flags";
import type { Lang } from "../i18n";

const items: { code: Lang; label: string; Flag: () => React.JSX.Element }[] = [
  { code: "uz", label: "UZ", Flag: FlagUZ },
  { code: "ru", label: "RU", Flag: FlagRU },
  { code: "en", label: "EN", Flag: FlagGB },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  return (
    <div className="flex items-center gap-1 rounded-full bg-white p-1.5 shadow-[0_4px_20px_rgba(0,0,0,0.08)] ring-1 ring-black/5">
      {items.map(({ code, label, Flag }, i) => {
        const active = i18n.resolvedLanguage === code;
        return (
          <div key={code} className="flex items-center">
            {i > 0 && !active && i18n.resolvedLanguage !== items[i - 1].code && (
              <span className="mx-1 h-5 w-px bg-slate-200" />
            )}
            <button
              type="button"
              onClick={() => i18n.changeLanguage(code)}
              aria-pressed={active}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                active ? "bg-brand-600 text-white shadow" : "text-slate-800 hover:bg-slate-100"
              }`}
            >
              <Flag />
              {label}
            </button>
          </div>
        );
      })}
    </div>
  );
}
