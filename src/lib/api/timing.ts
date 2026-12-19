import { NextResponse } from 'next/server';

let cold = true;

export function createRequestTiming(route: string) {
  const started = performance.now();
  const marks: Record<string, number> = {};
  const mark = (name: string) => {
    marks[name] = performance.now() - started;
  };
  const finish = <T>(response: NextResponse<T>) => {
    const total = performance.now() - started;
    const parts = Object.entries(marks)
      .map(([name, end]) => `${name};dur=${Math.max(0, end - (name === 'auth' ? 0 : (marks[Object.keys(marks)[Object.keys(marks).indexOf(name) - 1]] ?? 0))).toFixed(1)}`)
      .concat(`total;dur=${total.toFixed(1)}`);
    response.headers.set('Server-Timing', parts.join(', '));
    if (total > 1500) {
      console.warn(`slow_request route=${route} auth=${(marks.auth ?? 0).toFixed(1)} db=${(marks.db ?? 0).toFixed(1)} openalex=${(marks.openalex ?? 0).toFixed(1)} total=${total.toFixed(1)} cold=${cold}`);
    }
    cold = false;
    return response;
  };
  return { mark, finish };
}
