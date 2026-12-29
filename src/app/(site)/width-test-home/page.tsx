// TEMPORARY test page, remove before merging: Home with its height holding turned off (see useScreenHeight).
import Hero from '../../../features/home/Hero';
import HomeStory from '../../../features/home/story/HomeStory';
import SizeReadout from '../../../ui/SizeReadout';

export default function Page() {
  return (
    <>
      <Hero />
      <HomeStory />
      <SizeReadout name="5: Home, height not held" />
    </>
  );
}
