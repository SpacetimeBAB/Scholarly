import PaperSearch from '../PaperSearch';
import styles from '../dashboard.module.css';

export default function PapersPage() {
  return <main className={styles.home}><header className={styles.homeHeader}><div><p className={styles.kicker}>Library</p><h1>Search papers</h1><p className={styles.dashboardSub}>Explore OpenAlex and save the work worth returning to.</p></div></header><PaperSearch /></main>;
}
