import PillNav from '../../ui/PillNav';

// Public pages (Home, About): the pill nav is always visible.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <><PillNav variant="site" />{children}</>;
}
