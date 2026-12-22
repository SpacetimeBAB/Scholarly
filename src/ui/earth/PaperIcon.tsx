// The little flying paper from the sketch: a white page with a few scribbled lines.
export default function PaperIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 38" aria-hidden="true" focusable="false">
      <path d="M2 2h20l8 8v26H2z" fill="var(--panel)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M22 2v8h8" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 16q3-3 6 0t6 0 6 0M7 23q3-3 6 0t6 0M7 30q3-3 6 0t6 0 6 0" fill="none" stroke="var(--cobalt)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
