import JsonLd from '../../lib/seo/JsonLd';
import Hero from '../../features/home/Hero';
import HomeStory from '../../features/home/story/HomeStory';

// Home keeps the site-wide title and description; this only pins its own address.
export const metadata = { alternates: { canonical: '/' }, openGraph: { url: '/' } };

export default function HomePage() {
  return (
    <>
      {/* Tells search engines what Scholarly is */}
      <JsonLd />
      {/* The first screen: the redacted paper with the student's own progress */}
      <Hero />
      {/* Scrolling down: the story, the features, and the Privacy and Terms links at the end */}
      <HomeStory />
    </>
  );
}
