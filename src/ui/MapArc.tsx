// MapArc: the Scholarly mark (an arc from one point to another, inside an open circle). Takes its colour from the text around it.
export default function MapArc({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M 55.1 25.4 A 24 24 0 1 1 37.8 8.7" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M 21.5 42.5 Q 26.5 23.5 40.4 22.0" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="21.5" cy="42.5" r="4.8" fill="currentColor" />
      <circle cx="44.5" cy="21.5" r="4.2" stroke="currentColor" strokeWidth="3.4" />
    </svg>
  );
}
