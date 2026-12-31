// The error replies the API routes send.
import { NextResponse } from 'next/server';
import { OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../openalex/client';

export const fail = (error: string, status: number, extra?: object, headers?: Record<string, string>) =>
  NextResponse.json({ error, ...extra }, { status, headers });

const busy = (error: unknown) => error instanceof OpenAlexError && error.kind === 'rate_limited';
const spent = (error: unknown) => error instanceof OpenAlexError && error.outOfBudget;

// 503 when OpenAlex is busy, 502 for any other failure
export const openAlexStatus = (error: unknown) => (busy(error) ? 503 : 502);

// A research lookup that failed: says so when the day's budget is gone. `retryAfter` is sent only when OpenAlex is busy.
export function researchError(error: unknown, retryAfter?: string) {
  return fail(spent(error) ? OUT_OF_BUDGET_MESSAGE : 'Research data is temporarily unavailable.', openAlexStatus(error), undefined,
    retryAfter && busy(error) ? { 'Retry-After': retryAfter } : undefined);
}

// A project page lookup that failed, with its own words unless the day's budget is gone
export const projectLookupError = (error: unknown, message: string) =>
  (spent(error) ? fail(OUT_OF_BUDGET_MESSAGE, 503) : fail(message, 502));
