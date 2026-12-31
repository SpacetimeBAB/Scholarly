// Where the "stop these reminders" link in an email lands: one button, so a mail scanner opening the link changes nothing.
import StopReminders from '../../../../features/emails/StopReminders';

export const metadata = { title: 'Stop reminder emails', robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <StopReminders token={typeof token === 'string' ? token : ''} />;
}
