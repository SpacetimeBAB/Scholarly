// Turns an opened PDF into plain text, for the AI to read. Runs in the browser and on the server.
export const PAPER_TEXT_MAX = 250_000; // about 60k tokens, so a request stays in Haiku's cheaper price band

type Doc = { numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: object[] }> }> };

export async function textOf(doc: Doc): Promise<string> {
  let text = '';
  for (let n = 1; n <= doc.numPages && text.length < PAPER_TEXT_MAX; n += 1) {
    const content = await (await doc.getPage(n)).getTextContent();
    text += content.items.map((item) => ('str' in item ? `${String(item.str)}${'hasEOL' in item && item.hasEOL ? '\n' : ''}` : '')).join('') + '\n';
  }
  // Broken fonts, or the cut itself, can leave half a symbol, which Anthropic refuses
  return text.slice(0, PAPER_TEXT_MAX).replace(/\p{Cs}/gu, '').trim();
}
