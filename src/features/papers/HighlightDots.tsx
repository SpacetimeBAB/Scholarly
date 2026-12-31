// HighlightDots: the row of colour dots under the "Questions?" field, for highlighting a passage or changing one.
import { COLORS, type Color } from './highlights';
import styles from './Papers.module.css';

export default function HighlightDots({ current, problem, onPick, onRemove }: { current?: Color; problem: string; onPick: (color: Color) => void; onRemove?: () => void }) {
  return (
    // Pressing a dot must not drop the selection or the typed question's focus
    <div className={styles.dots} role="group" aria-label="Highlight" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      {COLORS.map((color) => (
        <button key={color} type="button" className={styles.dot} data-color={color} aria-pressed={current === color} aria-label={`Highlight ${color}`} title={`Highlight ${color}`} onClick={() => onPick(color)}><span /></button>
      ))}
      {onRemove && <button type="button" className={styles.removeMark} onClick={onRemove}>Remove</button>}
      {problem && <p role="alert" className={styles.dotsProblem}>{problem}</p>}
    </div>
  );
}
