// The page shown when something is missing or broken: a small journal notice on a redacted paper.
// Used by the "page not found" page and the two "something went wrong" pages.
import MapArc from '../MapArc';

// Widths (percent) of the redaction bars that stand in for the notice's text
const BARS = [92, 100, 84, 96, 58];

export default function ErrorPaper({ kicker, code, title, children, actions }: { kicker: string; code: string; title: string; children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <main className="err-page">
      {/* The logo goes home (an ordinary link, so it works even when the app itself is broken) */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load is the point: it recovers from a broken app */}
      <a className="err-logo" href="/" aria-label="Scholarly home"><MapArc size={40} /></a>
      <article className="panel err-paper">
        <p className="err-kicker"><span>{kicker}</span><span aria-hidden="true">·</span><span>{code}</span></p>
        <h1 className="err-title">{title}</h1>
        <div className="err-body">{children}</div>
        {/* Decorative: the rest of the "paper" is redacted */}
        <div className="err-bars" aria-hidden="true">
          {BARS.map((width, i) => <span key={i} style={{ width: `${width}%`, animationDelay: `${300 + i * 90}ms` }} />)}
        </div>
        <div className="err-actions">{actions}</div>
      </article>
    </main>
  );
}
