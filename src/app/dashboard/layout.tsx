import DashboardShell from './dashboard-shell';
import DashboardDataProvider from './dashboard-data';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardDataProvider><DashboardShell>{children}</DashboardShell></DashboardDataProvider>;
}
