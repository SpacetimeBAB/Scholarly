import Link from 'next/link';
import styles from '../dashboard.module.css';

export default function ResearchersPage() {
  return <main className={styles.home}><header className={styles.homeHeader}><div><p className={styles.kicker}>Discovery</p><h1>Find researchers</h1></div></header><section className={styles.homeCard}><h2>Researcher search</h2><p className={styles.muted}>Set your area, browse suggestions, and open researcher details here.</p><Link className={styles.searchBtn} href="/dashboard">Return home</Link></section></main>;
}
