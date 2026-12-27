// The facts the Privacy Policy and Terms depend on. Change them here and both pages follow.

// Who runs Scholarly. An empty value shows as a highlighted blank and marks the pages as a draft.
export const OPERATOR = {
  name: 'Jeremías Branger', // full legal name of the person who runs the site
  guardian: 'Fermin Branger', // parent or guardian named in the Terms
  state: 'Florida', // US state whose law applies
  effective: '', // the date the pages go live, e.g. 'January 15, 2027'
};

// Features still being built. Switch one to true in the same change that ships it, so the pages stay accurate.
export const BUILT: Record<'ageCheck' | 'accountDeletion' | 'resend' | 'gmailSend', boolean> = {
  ageCheck: false, // sign-up checks that the student is 13 or older
  accountDeletion: false, // a delete-account button
  resend: false, // account emails sent through Resend
  gmailSend: false, // sending an email draft through the student's own Gmail
};

export const CONTACT = 'help@bescholarly.org';
