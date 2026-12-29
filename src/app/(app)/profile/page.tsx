import ProfilePaper from '../../../features/profile/ProfilePaper';

export const metadata = { title: 'Profile', robots: { index: false, follow: false } }; // personal: never indexed

export default function Page() {
  return <ProfilePaper />;
}
