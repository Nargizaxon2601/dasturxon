import { useTranslation } from "react-i18next";
import { Printer } from "lucide-react";
import { Modal } from "../admin/components/Modal";
import { PrimaryButton } from "../admin/components/Controls";
import { fmtNum } from "../lib/format";
import type { Receipt } from "../lib/cashierApi";

/** Chekni alohida oynada chop etish (58/80 mm printer uchun) */
export function printReceipt(html: string) {
  const w = window.open("", "_blank", "width=380,height=640");
  if (!w) return;
  const width = localStorage.getItem("cashier.width") === "58" ? "58mm" : "80mm";
  w.document.write(`<html><head><title>Chek</title><style>body{font-family:monospace;font-size:12px;width:${width};margin:0 auto}table{width:100%;border-collapse:collapse}td{padding:1px 0}.r{text-align:right}.c{text-align:center}hr{border:0;border-top:1px dashed #000}</style></head><body>${html}</body></html>`);
  w.document.close(); w.focus(); w.print();
}

export function ReceiptView({ r }: { r: Receipt }) {
  const { t } = useTranslation();
  const k = "cashier";
  return (
    <div id="receipt" className="mx-auto max-w-[340px] rounded-xl bg-white p-4 font-mono text-[13px] ring-1 ring-slate-200">
      <div className="c text-center"><b className="text-[15px]">DASTURXON</b><div>{r.branch.name}</div>{r.branch.address && <div>{r.branch.address}</div>}{r.branch.phone && <div>{r.branch.phone}</div>}</div>
      <hr className="my-2 border-dashed border-slate-400" />
      <div>{t(`${k}.receipt.title`)} № {r.id} · {r.createdAt.slice(0, 16)}</div>
      <div>{t(`${k}.receipt.cashier`)}: {r.cashier ?? "—"}{r.table ? ` · ${t(`${k}.tableN`, { n: r.table })}` : ""}</div>
      {r.customer && <div>{t(`${k}.receipt.customer`)}: {r.customer.name}</div>}
      <hr className="my-2 border-dashed border-slate-400" />
      <table className="w-full"><tbody>
        {r.items.map((i, n) => <tr key={n}><td>{i.name}<br />&nbsp;{i.qty} × {fmtNum(i.price)}</td><td className="r text-right align-bottom">{fmtNum(i.qty * i.price)}</td></tr>)}
      </tbody></table>
      <hr className="my-2 border-dashed border-slate-400" />
      <table className="w-full"><tbody>
        <tr><td>{t(`${k}.receipt.subtotal`)}</td><td className="r text-right">{fmtNum(r.subtotal)}</td></tr>
        {r.discount > 0 && <tr><td>{t(`${k}.discount`)}</td><td className="r text-right">−{fmtNum(r.discount)}</td></tr>}
        {r.bonusUsed > 0 && <tr><td>{t(`${k}.bonus`)}</td><td className="r text-right">−{fmtNum(r.bonusUsed)}</td></tr>}
        <tr className="text-[15px] font-bold"><td>{t(`${k}.total`)}</td><td className="r text-right">{fmtNum(r.total)} so‘m</td></tr>
        <tr><td>{t(`${k}.payMethod`)}</td><td className="r text-right">{r.method ? t(`${k}.methods.${r.method}`) : t(`${k}.status.unpaid`)}</td></tr>
        {r.bonusEarned > 0 && <tr><td>{t(`${k}.receipt.bonusEarned`)}</td><td className="r text-right">+{fmtNum(r.bonusEarned)}</td></tr>}
        {r.refunded > 0 && <tr className="text-red-600"><td>{t(`${k}.receipt.refunded`)}</td><td className="r text-right">−{fmtNum(r.refunded)}</td></tr>}
      </tbody></table>
      <hr className="my-2 border-dashed border-slate-400" />
      <div className="c text-center">{t(`${k}.receipt.thanks`)}</div>
    </div>
  );
}

export function ReceiptModal({ r, onClose }: { r: Receipt; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal title={`${t("cashier.receipt.title")} № ${r.id}`} onClose={onClose} width="max-w-md">
      <ReceiptView r={r} />
      <div className="mt-4 flex justify-end"><PrimaryButton onClick={() => printReceipt(document.getElementById("receipt")?.innerHTML ?? "")}><Printer className="h-5 w-5" />{t("cashier.receipt.print")}</PrimaryButton></div>
    </Modal>
  );
}
