import AreasGate from '../../features/dashboard/AreasGate';
import ClaimDrafts from '../../features/researchers/ClaimDrafts';
import PillNav from '../../ui/PillNav';

// App pages (Dashboard, Researchers, Papers): the pill nav stays hidden until the logo is hovered.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <><PillNav variant="app" />{children}<AreasGate /><ClaimDrafts /></>;
}
