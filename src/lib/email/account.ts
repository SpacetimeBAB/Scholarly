// The two account emails Supabase sends (confirm sign-up and reset password), in the same look as ours.
// Supabase fills in {{ .ConfirmationURL }}. The files in supabase/templates/ are these, ready to paste into Supabase.
import { emailPage, paragraph } from './layout';

const LINK = '{{ .ConfirmationURL }}';

export const accountEmails = {
  'confirm-signup': {
    subject: 'Confirm your email for Scholarly',
    html: emailPage({
      art: 'welcome',
      title: 'Hey!',
      message: paragraph('Welcome to Scholarly. Confirm your email address and your account is ready.'),
      button: { label: 'Confirm my email', href: LINK },
      note: 'Didn’t sign up? You can ignore this email.',
    }),
  },
  'reset-password': {
    subject: 'Choose a new Scholarly password',
    html: emailPage({
      art: 'key',
      title: 'Hey!',
      message: paragraph('Let’s get you back in. Use the button to choose a new password.'),
      button: { label: 'Choose a new password', href: LINK },
      note: 'Didn’t ask for this? Ignore this email and your password stays the same.',
    }),
  },
};
