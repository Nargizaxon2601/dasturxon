import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import "./i18n";
import { AuthProvider } from "./lib/auth";
import App from "./App";
import { fitToScreen } from "./lib/fit";

fitToScreen();

const demo = import.meta.env.VITE_DEMO === "1";
const start = demo ? import("./demo/mock").then((m) => m.installDemo()) : Promise.resolve();

start.then(() => createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <AuthProvider>
        <App />
      </AuthProvider>
      {demo && (
        <div className="fixed bottom-2 left-3 z-[100] rounded-xl bg-amber-500 px-3 py-1.5 text-[13px] font-semibold text-white shadow-lg">
          Demo rejim: o‘zgarishlar saqlanmaydi
        </div>
      )}
    </BrowserRouter>
  </StrictMode>,
));
