'use client';

// Blank: one fill-in-the-blank on the paper. Empty it looks like a redacted bar; typing turns it into the paper's own words.
import styles from './Profile.module.css';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength: number;
  /** A block fills the line and allows new lines; otherwise it sits inside a sentence and grows with its text. */
  block?: boolean;
  id?: string;
  onEnter?: () => void;
  className?: string;
};

export default function Blank({ label, value, onChange, placeholder, maxLength, block = false, id, onEnter, className = '' }: Props) {
  return (
    // The hidden copy of the text behind the textarea is what sizes it.
    <span className={`${styles.blank} ${block ? styles.blankBlock : ''} ${value ? '' : styles.blankEmpty} ${className}`} data-mirror={(value || placeholder) + ' '}>
      <textarea
        id={id}
        rows={1}
        cols={1}
        aria-label={label}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(block ? event.target.value : event.target.value.replace(/\n/g, ' '))}
        onKeyDown={(event) => {
          if (block || event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onEnter?.();
        }}
      />
    </span>
  );
}
