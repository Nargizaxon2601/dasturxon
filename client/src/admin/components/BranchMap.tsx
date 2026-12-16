import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Branch } from "../../lib/api";

const COLORS = ["#16a34a", "#f59e0b", "#1f7ae0"];
const pinSvg = (c: string) =>
  `<svg viewBox="0 0 44 54" width="44" height="54"><path d="M22 53C22 53 42 33 42 21A20 20 0 1 0 2 21C2 33 22 53 22 53Z" fill="${c}" stroke="#fff" stroke-width="2.5"/><g fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M12 17h20l-2-6H14z"/><path d="M13 17v11h18V17"/><path d="M19 28v-6h6v6"/></g></svg>`;

/** Filiallar joylashuvi: OpenStreetMap xaritasi, har filial uchun belgi va nom yorlig'i */
export function BranchMap({ branches }: { branches: Branch[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([40.6, 68.9], 6);
    map.current.zoomControl.setPosition("topright");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenStreetMap",
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    const pts = branches.filter((b) => b.lat != null && b.lng != null);
    pts.forEach((b, i) => {
      const icon = L.divIcon({
        className: "",
        iconSize: [44, 54],
        iconAnchor: [22, 54],
        html: `<div style="position:relative">${pinSvg(COLORS[i % 3])}<div style="position:absolute;left:48px;top:2px;white-space:nowrap;background:#fff;border-radius:10px;padding:3px 9px;box-shadow:0 2px 8px rgba(0,0,0,.15);font:600 13px/1.25 Inter,system-ui,sans-serif;color:#0f172a">${escapeHtml(b.name.split(" ")[0])}<br><span style="font-weight:400;color:#475569">(${escapeHtml(b.city)})</span></div></div>`,
      });
      L.marker([b.lat!, b.lng!], { icon, title: b.name }).addTo(layer.current!);
    });
    if (pts.length > 1) map.current.fitBounds(L.latLngBounds(pts.map((b) => [b.lat!, b.lng!])), { paddingTopLeft: [40, 60], paddingBottomRight: [120, 30] });
    else if (pts.length === 1) map.current.setView([pts[0].lat!, pts[0].lng!], 12);
  }, [branches]);

  return <div ref={el} className="h-full min-h-[300px] w-full overflow-hidden rounded-xl" />;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
