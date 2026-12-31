// Sending from inside Scholarly stays off until NEXT_PUBLIC_GMAIL_SEND is 1 and a Google client ID is set.
export function gmailSendClientId(): string | null {
  // Named in full so Next.js can put the values into the browser code.
  return (process.env.NEXT_PUBLIC_GMAIL_SEND === '1' && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) || null;
}
