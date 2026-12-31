import DashboardClient from '../../../features/dashboard/DashboardClient';

export const metadata = { title: 'Dashboard', robots: { index: false, follow: false } }; // app screen: personal

export default function Page() {
  return <DashboardClient />;
}
