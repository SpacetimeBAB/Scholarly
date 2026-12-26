'use client';

// Blank: one fill-in-the-blank on the paper. Empty it looks like a redacted bar; typing turns it into the paper's own words.
import { useLayoutEffect, useRef } from 'react';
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

type InlineProps = Omit<Props, 'block' | 'className'>;

// A blank inside a sentence is editable text itself, so it shares the line's baseline and wraps like any other words.
function InlineBlank({ label, value, onChange, placeholder, maxLength, id, onEnter }: InlineProps) {
  const ref = useRef<HTMLSpanElement>(null);

  // Writes the saved value in only when it differs, so the cursor doesn't jump while typing.
  useLayoutEffect(() => {
    const node = ref.current;
    if (node && node.textContent !== value) node.textContent = value;
  }, [value]);

  function read(node: HTMLSpanElement) {
    const raw = node.textContent ?? '';
    const clean = raw.replace(/\n/g, ' ').slice(0, maxLength);
    if (clean !== raw) {
      node.textContent = clean;
      window.getSelection()?.collapse(node.firstChild, clean.length); // keeps the cursor at the end
    }
    if (!clean) node.textContent = ''; // drops the stray <br> browsers leave, so the placeholder returns
    onChange(clean);
  }

  return (
    <span
      ref={ref}
      id={id}
      className={`${styles.inlineBlank} ${value ? '' : styles.inlineEmpty}`}
      role="textbox"
      tabIndex={0}
      aria-label={label}
      aria-placeholder={placeholder}
      data-placeholder={placeholder}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onInput={(event) => read(event.currentTarget)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onEnter?.();
      }}
    />
  );
}

export default function Blank({ block = false, className = '', ...props }: Props) {
  if (!block) return <InlineBlank {...props} />;
  const { label, value, onChange, placeholder, maxLength, id } = props;
  return (
    // The hidden copy of the text behind the textarea is what sizes it.
    <span className={`${styles.blank} ${value ? '' : styles.blankEmpty} ${className}`} data-mirror={(value || placeholder) + ' '}>
      <textarea id={id} rows={1} cols={1} aria-label={label} autoComplete="off" value={value} placeholder={placeholder} maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)} />
    </span>
  );
}
