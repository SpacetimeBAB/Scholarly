'use client';

// PdfView: draws a paper's PDF page by page, with real selectable text on top so passages can be highlighted.
import { useEffect, useRef, useState } from 'react';
import styles from './Papers.module.css';

type Pdfjs = typeof import('pdfjs-dist');
type Doc = Awaited<ReturnType<Pdfjs['getDocument']>['promise']>;

const FIT_MAX = 1100; // wider than this and lines get tiring to follow
const CANVAS_MAX = 16_000_000; // pixels; iPhones and iPads draw a bigger canvas as a blank page

export default function PdfView({ paperId, zoom, onReady, onError }: { paperId: string; zoom: number; onReady: () => void; onError: (message: string) => void }) {
  const [loaded, setLoaded] = useState<{ pdfjs: Pdfjs; doc: Doc; ratio: number } | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const callbacks = useRef({ onReady, onError });
  useEffect(() => { callbacks.current = { onReady, onError }; });

  // Fetches the PDF through our own server and opens it.
  useEffect(() => {
    const controller = new AbortController();
    let task: ReturnType<Pdfjs['getDocument']> | undefined;
    (async () => {
      // The viewer downloads while the PDF does. The "legacy" build also runs on older phones and school computers.
      const viewer = import('pdfjs-dist/legacy/build/pdf.mjs');
      viewer.catch(() => {}); // reported below, where it is awaited
      const response = await fetch(`/api/papers/${paperId}/pdf`, { signal: controller.signal });
      if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { error?: string }).error ?? 'The PDF could not be loaded.');
      const data = await response.arrayBuffer();
      const pdfjs = await viewer as unknown as Pdfjs;
      if (controller.signal.aborted) return;
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
      task = pdfjs.getDocument({ data, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdfjs/standard_fonts/', wasmUrl: '/pdfjs/wasm/' });
      const doc = await task.promise;
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      if (controller.signal.aborted) return;
      setLoaded({ pdfjs, doc, ratio: first.height / first.width });
      callbacks.current.onReady();
    })().catch((e: unknown) => {
      if (controller.signal.aborted) return;
      callbacks.current.onError(e instanceof Error && e.name === 'Error' ? e.message : 'This PDF could not be opened.');
    });
    return () => { controller.abort(); void task?.destroy(); };
  }, [paperId]);

  // Pages are redrawn to fit when the column changes width (window resize, side panel).
  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let timer = 0;
    const measure = () => setWidth(Math.min(el.clientWidth - 2, FIT_MAX)); // 2px for the sheet's edge
    const observer = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(measure, 150); });
    measure();
    observer.observe(el);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, []);

  return (
    <div ref={holder} className={styles.pdf} aria-busy={!loaded}>
      {!loaded && <><p className="sr-only" role="status">Loading the paper…</p><div className={styles.pageSkeleton} /></>}
      {loaded && width > 0 && Array.from({ length: loaded.doc.numPages }, (_, i) => (
        <Page key={i} pdfjs={loaded.pdfjs} doc={loaded.doc} number={i + 1} width={Math.floor(width * zoom)} ratio={loaded.ratio} />
      ))}
    </div>
  );
}

// One page. It is drawn only while near the screen, so long papers don't use up a phone's memory.
function Page({ pdfjs, doc, number, width, ratio }: { pdfjs: Pdfjs; doc: Doc; number: number; width: number; ratio: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [shape, setShape] = useState(0); // the page's own height for each unit of width, once drawn

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '1200px 0px' });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current!;
    if (!near) return;
    let cancelled = false;
    let stop = () => {};
    const canvas = document.createElement('canvas');
    const text = document.createElement('div');
    text.className = 'textLayer';
    (async () => {
      const page = await doc.getPage(number);
      if (cancelled) return;
      const scale = width / page.getViewport({ scale: 1 }).width;
      const viewport = page.getViewport({ scale });
      // Sharp on high-resolution screens, but never a canvas too big for the device
      const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(CANVAS_MAX / (viewport.width * viewport.height)));
      canvas.width = Math.floor(viewport.width * sharp);
      canvas.height = Math.floor(viewport.height * sharp);
      el.style.setProperty('--total-scale-factor', String(scale));
      el.style.setProperty('--scale-round-x', '1px');
      el.style.setProperty('--scale-round-y', '1px');
      setShape(viewport.height / viewport.width);
      el.replaceChildren(canvas, text);
      const render = page.render({ canvas, viewport, transform: [sharp, 0, 0, sharp, 0, 0] });
      const layer = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport });
      stop = () => { render.cancel(); layer.cancel(); };
      await Promise.all([render.promise, layer.render()]);
      // Tells the reader this page's text is ready to be highlighted
      if (!cancelled) el.dispatchEvent(new Event('page-drawn', { bubbles: true }));
    })().catch(() => { if (!cancelled) el.textContent = `Page ${number} could not be drawn.`; });
    return () => { cancelled = true; stop(); canvas.width = 0; el.replaceChildren(); };
  }, [doc, pdfjs, near, number, width]);

  return <div ref={ref} className={styles.sheet} style={{ width, height: width * (shape || ratio) }} data-page={number} role="group" aria-label={`Page ${number}`} />;
}
