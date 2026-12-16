import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import uz from "./uz";
import ru from "./ru";
import en from "./en";
import adminUz from "./admin.uz";
import adminRu from "./admin.ru";
import adminEn from "./admin.en";

export const LANGS = ["uz", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];

const saved = localStorage.getItem("lang") as Lang | null;

i18n.use(initReactI18next).init({
  resources: {
    uz: { translation: { ...uz, admin: adminUz } },
    ru: { translation: { ...ru, admin: adminRu } },
    en: { translation: { ...en, admin: adminEn } },
  },
  lng: saved && LANGS.includes(saved) ? saved : "uz",
  fallbackLng: "uz",
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (lng) => {
  localStorage.setItem("lang", lng);
  document.documentElement.lang = lng;
});

export default i18n;
