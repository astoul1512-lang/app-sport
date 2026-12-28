/** La petite partie de pdf.js utilisée ici. Le moteur est copié dans public/ par scripts/assets.mjs. */
type Viewport = { width: number; height: number };
type PdfPage = {
  getViewport(o: { scale: number; offsetY?: number }): Viewport;
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
  render(o: {
    canvas: HTMLCanvasElement;
    viewport: Viewport;
    intent: string;
    background: string;
  }): { promise: Promise<void> };
  cleanup(): void;
};
export type PdfDocument = { numPages: number; getPage(n: number): Promise<PdfPage> };
type RangeTransport = { onDataRange(begin: number, chunk: Uint8Array): void };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  OPS: { paintImageXObject: number };
  PDFDataRangeTransport: new (length: number, initial: null) => RangeTransport;
  getDocument(o: Record<string, unknown>): {
    promise: Promise<PdfDocument>;
    destroy(): Promise<void>;
  };
};

export const PDFJS = new URL(`${import.meta.env.BASE_URL}pdfjs/`, location.href).href;

export async function loadPdfJs(): Promise<PdfJs> {
  const url = `${PDFJS}pdf.min.mjs`;
  const pdfjs = (await import(/* @vite-ignore */ url)) as PdfJs;
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
  return pdfjs;
}
