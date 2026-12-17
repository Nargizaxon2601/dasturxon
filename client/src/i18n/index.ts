import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import uz from "./uz";
import ru from "./ru";
import en from "./en";
import adminUz from "./admin.uz";
import adminRu from "./admin.ru";
import adminEn from "./admin.en";
import admin2Uz from "./admin2.uz";
import admin2Ru from "./admin2.ru";
import admin2En from "./admin2.en";
import managerUz from "./manager.uz";
import cashierUz from "./cashier.uz";
import kitchenUz from "./kitchen.uz";
import storeUz from "./store.uz";
import waiterUz from "./waiter.uz";
import courierUz from "./courier.uz";
import customerUz from "./customer.uz";
import landUz from "./land.uz";

type Tree = { [k: string]: unknown };
/** Ichma-ich obyektlarni birlashtirish (keyingi bo'lim tarjimalari asosiysini to'ldiradi) */
function merge(a: Tree, b: Tree): Tree {
  const out: Tree = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) && typeof out[k] === "object" ? merge(out[k] as Tree, v as Tree) : v;
  }
  return out;
}

export const LANGS = ["uz", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];

const saved = localStorage.getItem("lang") as Lang | null;

i18n.use(initReactI18next).init({
  resources: {
    uz: { translation: { ...uz, admin: merge(adminUz, admin2Uz), manager: managerUz, cashier: cashierUz, kitchen: kitchenUz, store: storeUz, waiter: waiterUz, courier: courierUz, customer: customerUz, land: landUz } },
    ru: { translation: { ...ru, admin: merge(adminRu, admin2Ru), manager: managerUz, cashier: cashierUz, kitchen: kitchenUz, store: storeUz, waiter: waiterUz, courier: courierUz, customer: customerUz, land: landUz } },
    en: { translation: { ...en, admin: merge(adminEn, admin2En), manager: managerUz, cashier: cashierUz, kitchen: kitchenUz, store: storeUz, waiter: waiterUz, courier: courierUz, customer: customerUz, land: landUz } },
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
