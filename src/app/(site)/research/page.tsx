import { redirect } from 'next/navigation';

// "Research" in the public nav and "Explore research" on Home go straight to the Dashboard; logging in is optional.
export default function ResearchEntry() {
  redirect('/dashboard');
}
