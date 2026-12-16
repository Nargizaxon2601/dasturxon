/**
 * Ekranga moslash: interfeys dizayn o'lchamida (1672×941, 16:9) chizilgan va
 * istalgan ekranda (1366×768, 1536×864, 1920×1080 ...) bir ekranga sig'ishi uchun proporsional kichraytiriladi/kattalashtiriladi.
 */
const W = 1672;
const H = 941;

function apply() {
  const z = Math.max(0.6, Math.min(window.innerWidth / W, window.innerHeight / H, 1.25));
  const root = document.documentElement;
  root.style.setProperty("zoom", String(z));
  // 100vh zoom bilan birga kichrayadi, shuning uchun haqiqiy balandlik qayta hisoblanadi
  root.style.setProperty("--vh", `${window.innerHeight / z}px`);
}

export function fitToScreen() {
  apply();
  window.addEventListener("resize", apply);
}
