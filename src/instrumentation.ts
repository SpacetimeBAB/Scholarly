// Next.js calls this for every server error nothing else caught. It sends the error alert email.
import type { Instrumentation } from 'next';
import { sendErrorAlert } from './lib/alerts/errorAlert';

export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  // routePath is the file's route (like /p/[token]), so it never carries a real link or name
  const name = error instanceof Error && /^\w{1,60}$/.test(error.name) ? error.name : 'Error';
  await sendErrorAlert(context.routePath, name);
};
