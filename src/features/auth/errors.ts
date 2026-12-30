// Turns Supabase sign-in errors into plain language a student can act on.
export function authMessage(error: { code?: string; message?: string; status?: number }): string {
  switch (error.code) {
    case 'invalid_credentials': return 'That email and password don’t match.';
    case 'email_not_confirmed': return 'Confirm your email first: open the link we sent you.';
    case 'user_already_exists': return 'That email already has an account. Log in instead.';
    case 'weak_password': return error.message || 'Choose a longer password.';
    case 'same_password': return 'Choose a password you haven’t used here before.';
    case 'email_address_invalid': return 'Check the email address and try again.';
    // Supabase uses this one for bad passwords too (for example, too long), so show what it said about those.
    case 'validation_failed': return /password/i.test(error.message ?? '') ? error.message! : 'Check the email address and try again.';
    case 'email_address_not_authorized': return 'We can’t send email to that address yet. Try Continue with Google.';
    case 'signup_disabled': return 'New sign-ups are turned off right now.';
    case 'over_email_send_rate_limit': return 'Too many emails for now. Wait a while, then try again.';
    case 'captcha_failed': return 'The security check didn’t pass. Reload the page and try again.';
    case 'over_request_rate_limit': return 'Too many tries. Wait a minute, then try again.';
  }
  if (error.status === 429) return 'Too many tries. Wait a minute, then try again.';
  return 'Something went wrong. Check your connection and try again.';
}
