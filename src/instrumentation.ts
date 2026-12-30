// Next.js calls this for every server error nothing else caught. It sends the error alert email.
import { waitUntil } from '@vercel/functions';
import type { Instrumentation } from 'next';
import { sendErrorAlert } from './lib/alerts/errorAlert';

export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  // routePath is the file's route (like /p/[token]), so it never carries a real link or name
  const name = error instanceof Error && /^\w{1,60}$/.test(error.name) ? error.name : 'Error';
  // Next doesn't wait for this when a page fails, so ask Vercel to keep the function running until the email is sent
  const sending = sendErrorAlert(context.routePath, name);
  waitUntil(sending);
  await sending;
};
