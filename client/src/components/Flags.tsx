const r = "h-5 w-5 rounded-full overflow-hidden shrink-0 ring-1 ring-black/10";

export function FlagUZ() {
  return (
    <svg viewBox="0 0 20 20" className={r}>
      <rect width="20" height="7" fill="#1eb5e6" />
      <rect y="6.6" width="20" height="0.8" fill="#ce1126" />
      <rect y="7.4" width="20" height="5.2" fill="#fff" />
      <rect y="12.6" width="20" height="0.8" fill="#ce1126" />
      <rect y="13.4" width="20" height="6.6" fill="#1eb53a" />
      <circle cx="5" cy="3.6" r="2" fill="#fff" />
      <circle cx="5.8" cy="3.6" r="1.7" fill="#1eb5e6" />
    </svg>
  );
}
export function FlagRU() {
  return (
    <svg viewBox="0 0 20 20" className={r}>
      <rect width="20" height="7" fill="#fff" />
      <rect y="6.6" width="20" height="6.8" fill="#0039a6" />
      <rect y="13.4" width="20" height="6.6" fill="#d52b1e" />
    </svg>
  );
}
export function FlagGB() {
  return (
    <svg viewBox="0 0 20 20" className={r}>
      <rect width="20" height="20" fill="#012169" />
      <path d="M0 0l20 20M20 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0l20 20M20 0L0 20" stroke="#c8102e" strokeWidth="1.6" />
      <path d="M10 0v20M0 10h20" stroke="#fff" strokeWidth="6" />
      <path d="M10 0v20M0 10h20" stroke="#c8102e" strokeWidth="3.4" />
    </svg>
  );
}
