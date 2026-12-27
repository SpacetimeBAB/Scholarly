import Hero from '../../features/home/Hero';
import LegalLinks from '../../features/legal/LegalLinks';

export default function HomePage() {
  return (
    <>
      <Hero />
      {/* Privacy and Terms links (Google requires the privacy link on the home page) */}
      <LegalLinks corner />
    </>
  );
}
