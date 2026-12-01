/** A fine-line botanical sprig, drawn in when it scrolls into view (like her linework). */
export default function Sprig({ className = '', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg className={`sprig reveal ${className}`} viewBox="0 0 120 220" aria-hidden style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path pathLength={1} d="M60 215 C 58 170, 64 130, 58 90 S 52 40, 62 6" />
      <path pathLength={1} d="M59 170 C 40 160, 26 146, 22 126 C 40 128, 54 142, 59 170 Z" />
      <path pathLength={1} d="M61 140 C 80 132, 96 118, 100 98 C 82 100, 66 114, 61 140 Z" />
      <path pathLength={1} d="M58 108 C 42 98, 32 82, 32 64 C 48 70, 58 86, 58 108 Z" />
      <path pathLength={1} d="M59 72 C 72 62, 80 48, 80 32 C 68 38, 60 52, 59 72 Z" />
      <circle pathLength={1} cx="62" cy="6" r="3.2" />
      <circle pathLength={1} cx="28" cy="40" r="1.6" />
      <circle pathLength={1} cx="94" cy="64" r="1.6" />
      <circle pathLength={1} cx="96" cy="150" r="1.2" />
    </svg>
  );
}
