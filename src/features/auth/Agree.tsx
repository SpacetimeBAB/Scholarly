// The "I agree" box (never pre-ticked), with the parent's permission for under-18s. The Privacy Policy is a notice, not agreed to.
import Link from 'next/link';
import styles from './Auth.module.css';

export default function Agree({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <>
      <label className={styles.agreeBox}>
        <input type="checkbox" name="agree" required checked={checked} onChange={(event) => onChange(event.target.checked)} />
        <span>I agree to the <Link href="/terms" target="_blank">Terms of Service</Link>. If I’m under 18, my parent or guardian says I can use Scholarly.</span>
      </label>
      <p className={styles.agree}>See how we use your information in the <Link href="/privacy" target="_blank">Privacy Policy</Link>.</p>
    </>
  );
}
