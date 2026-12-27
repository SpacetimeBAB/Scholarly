// "When were you born?": month and year, both starting empty and listing every answer, so none looks like the right one.
import styles from './Auth.module.css';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export type Birth = { month: string; year: string };

export default function BirthFields({ value, onChange }: { value: Birth; onChange: (value: Birth) => void }) {
  const now = new Date().getFullYear();
  return (
    <fieldset className={styles.born}>
      <legend>When were you born?</legend>
      <select aria-label="Birth month" autoComplete="bday-month" required value={value.month} onChange={(event) => onChange({ ...value, month: event.target.value })}>
        <option value="" disabled>Month</option>
        {MONTHS.map((month, i) => <option key={month} value={i + 1}>{month}</option>)}
      </select>
      <select aria-label="Birth year" autoComplete="bday-year" required value={value.year} onChange={(event) => onChange({ ...value, year: event.target.value })}>
        <option value="" disabled>Year</option>
        {Array.from({ length: 101 }, (_, i) => <option key={i} value={now - i}>{now - i}</option>)}
      </select>
    </fieldset>
  );
}
