// The facts the Privacy Policy and Terms depend on. Change them here and both pages follow.

// Who runs Scholarly. An empty value shows as a highlighted blank and marks the pages as a draft.
export const OPERATOR = {
  name: 'Fermin Branger', // full legal name of the adult who runs the site
  state: 'Florida', // US state whose law applies
  effective: '', // the date the pages go live, e.g. 'January 15, 2027'
};

// Features still being built. Switch one to true in the same change that ships it, so the pages stay accurate.
export const BUILT: Record<'ageCheck' | 'agreeStep' | 'safetyFixes' | 'hashedHandles' | 'accountDeletion' | 'resend' | 'gmailSend' | 'searchLimits' | 'botCheck' | 'backups' | 'guideClicks', boolean> = {
  ageCheck: true, // sign-up checks that the student is 13 or older
  agreeStep: true, // the box ticked at sign-up to agree to the Terms (and, under 18, to say a parent allows it)
  accountDeletion: true, // a delete-account button
  safetyFixes: true, // location rounded in the browser, sign-out clears it, wider share-page checks and report line, researcher removal list
  hashedHandles: true, // @names no longer in use are stored only as scrambled codes (needs migration 202612280001 applied)
  resend: true, // account emails sent through Resend
  gmailSend: false, // sending an email draft through the student's own Gmail
  searchLimits: true, // daily paper-search counts kept in the database (needs migration 202612290001 applied)
  backups: true, // nightly locked copy of accounts and saved work, kept 7 days (docs/backups.md)
  guideClicks: true, // clicks on a guide's "Find a researcher" buttons counted per guide and day, with nothing about the person (needs migration 202612300001 applied)
  botCheck: false, // Cloudflare Turnstile on sign-up, log-in and reset. Switch to true when the site key and Supabase CAPTCHA are on
};

export const CONTACT = 'help@bescholarly.org';
