// The look every Scholarly email shares: banner, drawing, serif title, a short message, one blue button, footer.
// Tables and inline styles, because mail apps ignore most other styling. Pictures are hosted on the live site.
import { SITE_URL } from '../seo/site';

const SERIF = "'Newsreader',Georgia,'Times New Roman',serif";
const SANS = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const picture = (name: string) => `${SITE_URL}/images/email/${name}.png`;

// A paragraph of the message, and a link in the small print
export const paragraph = (html: string, style = '') => `<p style="margin:0 0 16px;${style}">${html}</p>`;
export const smallLink = (href: string, label: string) => `<a href="${href}" style="color:#3052d6">${label}</a>`;

type Page = { art: 'follow-up' | 'welcome' | 'key'; title: string; message: string; button: { label: string; href: string }; note: string; footer?: string };

export function emailPage({ art, title, message, button, note, footer }: Page) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f7f7f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f8"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e8e8ea;border-radius:20px;font-family:${SANS};color:#141414;text-align:center">
<tr><td style="font-size:0"><img src="${picture('banner')}" width="480" height="120" alt="Scholarly" style="display:block;width:100%;height:auto;border:0;border-radius:19px 19px 0 0;font-family:${SERIF};font-size:28px;line-height:120px;color:#2a4fb8;background:#ffffff"></td></tr>
<tr><td style="padding:24px 32px 32px;font-size:16px;line-height:1.55">
<img src="${picture(art)}" width="240" height="120" alt="" style="display:block;margin:0 auto 8px;border:0;max-width:100%;height:auto">
<h1 style="margin:0 0 12px;font-family:${SERIF};font-size:40px;font-weight:500;line-height:1.1;color:#2a4fb8">${title}</h1>
${message}
<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:24px auto"><tr><td bgcolor="#2a4fb8" style="border-radius:999px;background:#2a4fb8"><a href="${button.href}" style="display:inline-block;padding:14px 32px;font-weight:600;font-size:16px;line-height:20px;color:#ffffff;text-decoration:none">${button.label}</a></td></tr></table>
<p style="margin:0;font-size:13px;color:#5c5c66">${note}</p>
<div style="margin-top:24px;padding-top:20px;border-top:1px solid #e5e5e5;font-size:12px;line-height:1.8;color:#5c5c66">
${footer ? `${footer}<br>` : ''}<span style="font-family:${SERIF};font-size:15px;color:#2a4fb8">Scholarly</span><br>
${smallLink(SITE_URL, 'bescholarly.org')} &nbsp;·&nbsp; ${smallLink(`${SITE_URL}/privacy`, 'Privacy Policy')}
</div>
</td></tr></table>
</td></tr></table>
</body></html>
`;
}
