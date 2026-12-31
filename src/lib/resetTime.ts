// Limits and budgets reset at midnight UTC. Students are told that moment on their own clock instead.
// Run in the browser, where their time zone is known.
export function localReset(message: string, now = new Date(), timeZone?: string): string {
  const reset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return message.replace(/midnight UTC/g, reset.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone }));
}
