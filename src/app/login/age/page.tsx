// The age question, on the login screen's Earth.
import AgeCard from '../../../features/auth/AgeCard';
import LoginScreen from '../../../features/auth/LoginScreen';

export const metadata = { title: 'One quick question · Scholarly' };

export default function AgePage() {
  return (
    <LoginScreen>
      <AgeCard />
    </LoginScreen>
  );
}
