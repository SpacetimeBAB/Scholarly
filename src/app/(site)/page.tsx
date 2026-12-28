import Hero from '../../features/home/Hero';
import HomeStory from '../../features/home/story/HomeStory';

export default function HomePage() {
  return (
    <>
      {/* The first screen: the redacted paper with the student's own progress */}
      <Hero />
      {/* Scrolling down: the story, the features, and the Privacy and Terms links at the end */}
      <HomeStory />
    </>
  );
}
