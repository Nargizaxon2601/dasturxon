/** Dasturxon logotipi: oshpaz qalpog'i va taom qopqog'i (klosh). */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 110" className={className} aria-hidden="true">
      {/* oshpaz qalpog'i */}
      <path
        d="M40 38c-9 0-15-7-15-15s7-15 15-15c3-6 10-8 15-8 7 0 12 3 15 8 8 0 15 7 15 15s-6 15-15 15v10H40z"
        fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round"
      />
      <path d="M40 40h30" stroke="#fff" strokeWidth="5" />
      {/* bug' */}
      <path d="M88 44c3-4 1-7 3-10M95 48c3-4 1-7 3-10" stroke="#f5a01a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      {/* klosh */}
      <path d="M22 80a35 30 0 0 1 70 0z" fill="#f5a01a" />
      <circle cx="57" cy="47" r="4.5" fill="#f5a01a" />
      <path d="M34 72a26 22 0 0 1 16-14" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".85" />
      {/* lagan */}
      <path d="M8 86c20 10 70 10 98-14" stroke="#f5a01a" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M14 82h86" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-extrabold tracking-tight text-white ${className}`}>
      DASTUR<span className="text-accent-500">X</span>ON
    </span>
  );
}
