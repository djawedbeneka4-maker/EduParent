import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileWarning,
  Loader2,
  Lock,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE,
  resolveTextbookForHelpRequest,
} from '../../data/textbooksCatalog';
import { auth } from '../../firebase';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions.workerSrc !== pdfWorkerUrl) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

const pdfDocumentCache = new Map<string, Promise<PDFDocumentProxy>>();
const pdfPageCache = new Map<string, Promise<PDFPageProxy>>();
const globalBookChunkCaches = new Map<string, Map<string, Uint8Array>>();

function clearAllPdfCaches(): void {
  for (const docPromise of pdfDocumentCache.values()) {
    void docPromise
      .then((doc) => doc.cleanup(false))
      .catch(() => {});
  }
  pdfDocumentCache.clear();
  pdfPageCache.clear();
  globalBookChunkCaches.clear();
}

function getBookChunkCache(proxyPdfUrl: string): Map<string, Uint8Array> {
  let cache = globalBookChunkCaches.get(proxyPdfUrl);
  if (!cache) {
    cache = new Map<string, Uint8Array>();
    globalBookChunkCaches.set(proxyPdfUrl, cache);
  }
  return cache;
}

const PDF_CHUNK_SIZE = 1024 * 1024; // 1 MiB exact chunks

function buildChunkUrl(proxyPdfUrl: string, params: Record<string, string | number>): string {
  const sep = proxyPdfUrl.includes('?') ? '&' : '?';
  const query = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${proxyPdfUrl}${sep}${query}`;
}

class PdfAccessDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfAccessDeniedError';
  }
}

class PdfUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfUnavailableError';
  }
}

async function readErrorMessageFromResponse(response: Response, fallback: string): Promise<string> {
  try {
    const json = (await response.json()) as { message?: unknown };
    if (typeof json.message === 'string' && json.message.trim()) {
      return json.message.trim();
    }
  } catch {
    // Ignore non-JSON error payloads
  }
  return fallback;
}

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new PdfAccessDeniedError('يرجى تسجيل الدخول للتحقق من صلاحية الوصول إلى الكتاب المدرسي.');
  }
  const token = await user.getIdToken(forceRefresh);
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function fetchPdfMetadata(proxyPdfUrl: string): Promise<{ totalSize: number }> {
  const metaUrl = buildChunkUrl(proxyPdfUrl, { meta: 1 });
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const headers = await getAuthHeaders(attempt === 1);
      const response = await fetch(metaUrl, { method: 'GET', cache: 'no-store', headers });
      if (response.status === 403) {
        throw new PdfAccessDeniedError(
          'الوصول إلى الكتب المدرسية PDF متاح في خطتي Pro وPremium فقط.',
        );
      }
      if (response.status === 404) {
        const msg = await readErrorMessageFromResponse(
          response,
          'ملف هذا الكتاب المدرسي غير متوفر حالياً في مخزن EduParent.',
        );
        throw new PdfUnavailableError(msg);
      }
      if (response.status === 401 && attempt === 0) {
        continue;
      }
      if (!response.ok) {
        throw new Error(`META_STATUS_${response.status}`);
      }
      const data = (await response.json()) as { totalSize?: unknown };
      if (typeof data.totalSize !== 'number' || !Number.isFinite(data.totalSize) || data.totalSize <= 0) {
        throw new Error('META_INVALID_TOTAL_SIZE');
      }
      return { totalSize: data.totalSize };
    } catch (err) {
      if (err instanceof PdfAccessDeniedError || err instanceof PdfUnavailableError) {
        throw err;
      }
      lastError = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to fetch PDF metadata');
}

async function fetchExactChunk(
  proxyPdfUrl: string,
  start: number,
  endInclusive: number,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const chunkCache = getBookChunkCache(proxyPdfUrl);
  const key = `${start}-${endInclusive}`;
  const cached = chunkCache.get(key);
  if (cached) return cached;

  const expectedLength = endInclusive - start + 1;
  const chunkUrl = buildChunkUrl(proxyPdfUrl, { start, end: endInclusive });
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      const headers = await getAuthHeaders(attempt === 1);
      const response = await fetch(chunkUrl, {
        method: 'GET',
        cache: 'default',
        headers,
        signal,
      });
      if (response.status === 403) {
        throw new PdfAccessDeniedError(
          'الوصول إلى الكتب المدرسية PDF متاح في خطتي Pro وPremium فقط.',
        );
      }
      if (response.status === 404) {
        const msg = await readErrorMessageFromResponse(
          response,
          'ملف هذا الكتاب المدرسي غير متوفر حالياً في مخزن EduParent.',
        );
        throw new PdfUnavailableError(msg);
      }
      if (response.status === 401 && attempt === 0) {
        continue;
      }
      if (!response.ok) {
        throw new Error(`CHUNK_STATUS_${response.status}`);
      }
      const buffer = new Uint8Array(await response.arrayBuffer());
      if (buffer.byteLength !== expectedLength) {
        throw new Error(`CHUNK_LENGTH_MISMATCH_${buffer.byteLength}_OF_${expectedLength}`);
      }
      if (chunkCache.size < 128) {
        chunkCache.set(key, buffer);
      }
      return buffer;
    } catch (err) {
      if (err instanceof PdfAccessDeniedError || err instanceof PdfUnavailableError) {
        throw err;
      }
      lastError = err;
      if (signal.aborted || attempt === 2) {
        break;
      }
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to fetch PDF chunk');
}

class QueryChunkPdfRangeTransport extends pdfjsLib.PDFDataRangeTransport {
  private readonly proxyPdfUrl: string;
  private readonly totalSize: number;
  private readonly controller = new AbortController();
  private aborted = false;

  constructor(proxyPdfUrl: string, totalSize: number) {
    super(totalSize, null);
    this.proxyPdfUrl = proxyPdfUrl;
    this.totalSize = totalSize;
  }

  requestDataRange(begin: number, end: number): void {
    if (this.aborted) return;
    const safeBegin = Math.max(0, begin);
    const inclusiveEnd = Math.min(this.totalSize - 1, end - 1);
    if (inclusiveEnd < safeBegin) {
      this.onDataRange(safeBegin, new Uint8Array(0));
      return;
    }

    void (async () => {
      try {
        const subChunks: Uint8Array[] = [];
        let cursor = safeBegin;
        while (cursor <= inclusiveEnd) {
          const sliceEnd = Math.min(inclusiveEnd, cursor + PDF_CHUNK_SIZE - 1);
          const chunk = await fetchExactChunk(this.proxyPdfUrl, cursor, sliceEnd, this.controller.signal);
          if (this.aborted) return;
          subChunks.push(chunk);
          cursor = sliceEnd + 1;
        }

        if (this.aborted) return;
        if (subChunks.length === 1) {
          this.onDataRange(safeBegin, subChunks[0]);
          return;
        }

        const totalLen = subChunks.reduce((sum, part) => sum + part.byteLength, 0);
        const combined = new Uint8Array(totalLen);
        let offset = 0;
        for (const part of subChunks) {
          combined.set(part, offset);
          offset += part.byteLength;
        }
        this.onDataRange(safeBegin, combined);
      } catch {
        if (!this.aborted) {
          this.aborted = true;
          this.onDataRange(safeBegin, null);
        }
      }
    })();
  }

  abort(): void {
    this.aborted = true;
    this.controller.abort();
  }
}

async function loadCachedPdfDocument(
  bookId: string,
  proxyPdfUrl: string,
  prewarmSignal?: AbortSignal,
): Promise<PDFDocumentProxy> {
  const existing = pdfDocumentCache.get(bookId);
  if (existing) return existing;

  const promise = (async (): Promise<PDFDocumentProxy> => {
    const { totalSize } = await fetchPdfMetadata(proxyPdfUrl);

    // Pre-warm PDF header + xref tail chunks in background for instant first-page parsing
    const chunkCache = getBookChunkCache(proxyPdfUrl);
    const localPrewarm = new AbortController();
    const signal = prewarmSignal ?? localPrewarm.signal;
    const firstEnd = Math.min(totalSize - 1, PDF_CHUNK_SIZE - 1);
    if (!signal.aborted && !chunkCache.has(`0-${firstEnd}`)) {
      void fetchExactChunk(proxyPdfUrl, 0, firstEnd, signal).catch(() => {});
    }
    const tailStart = Math.max(0, totalSize - PDF_CHUNK_SIZE);
    const tailEnd = totalSize - 1;
    if (!signal.aborted && tailStart > firstEnd && !chunkCache.has(`${tailStart}-${tailEnd}`)) {
      void fetchExactChunk(proxyPdfUrl, tailStart, tailEnd, signal).catch(() => {});
    }

    const transport = new QueryChunkPdfRangeTransport(proxyPdfUrl, totalSize);
    const pdfWasmUrl =
      typeof window !== 'undefined'
        ? new URL(`${import.meta.env.BASE_URL}pdfjs/wasm/`, `${window.location.origin}/`).href
        : undefined;
    const loadingTask = pdfjsLib.getDocument({
      range: transport,
      disableAutoFetch: true,
      disableStream: true,
      rangeChunkSize: PDF_CHUNK_SIZE,
      ...(pdfWasmUrl ? { wasmUrl: pdfWasmUrl } : {}),
    });
    return await loadingTask.promise;
  })().catch((err) => {
    pdfDocumentCache.delete(bookId);
    throw err;
  });

  pdfDocumentCache.set(bookId, promise);
  return promise;
}

async function getCachedPage(pdfDoc: PDFDocumentProxy, bookId: string, pageNumber: number): Promise<PDFPageProxy> {
  const key = `${bookId}_p${pageNumber}`;
  const existing = pdfPageCache.get(key);
  if (existing) return await existing;

  const pagePromise = pdfDoc.getPage(pageNumber);
  pdfPageCache.set(key, pagePromise);
  return await pagePromise;
}

interface PdfCanvasProps {
  bookId: string;
  proxyPdfUrl: string;
  pageNumber: number;
  zoom: number;
  containerMaxWidth?: number;
  testId?: string;
  onAccessDenied?: () => void;
}

function PdfPageCanvas({
  bookId,
  proxyPdfUrl,
  pageNumber,
  zoom,
  containerMaxWidth = 680,
  testId,
  onAccessDenied,
}: PdfCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(containerMaxWidth);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = Math.max(240, Math.min(containerMaxWidth, Math.floor(el.clientWidth)));
      setMeasuredWidth((prev) => (Math.abs(prev - nextWidth) >= 8 ? nextWidth : prev));
    };

    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => updateWidth());
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerMaxWidth]);

  useEffect(() => {
    let cancelled = false;
    let activeRenderTask: RenderTask | null = null;
    const prewarmController = new AbortController();

    setStatus('loading');
    setErrorDetail(null);

    void (async () => {
      try {
        const pdfDoc = await loadCachedPdfDocument(bookId, proxyPdfUrl, prewarmController.signal);
        if (cancelled) return;

        const safePage = Math.min(Math.max(1, pageNumber), pdfDoc.numPages);
        const page = await getCachedPage(pdfDoc, bookId, safePage);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) {
          throw new Error('Canvas context unavailable');
        }

        const unscaledViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(1.4, Math.max(0.35, measuredWidth / unscaledViewport.width));
        const renderScale = fitScale * zoom;
        const viewport = page.getViewport({ scale: renderScale });

        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderContext = {
          canvasContext: context,
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        };

        activeRenderTask = page.render(renderContext);
        await activeRenderTask.promise;

        if (!cancelled) {
          setStatus('ready');
          if (safePage < pdfDoc.numPages) {
            void getCachedPage(pdfDoc, bookId, safePage + 1).catch(() => {});
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof PdfAccessDeniedError) {
          clearAllPdfCaches();
          onAccessDenied?.();
          return;
        }
        if (err instanceof PdfUnavailableError) {
          setStatus('error');
          setErrorDetail(err.message);
          return;
        }
        const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
        if (name === 'RenderingCancelledException') return;
        setStatus('error');
        setErrorDetail(
          err instanceof Error && err.message
            ? 'تعذّر تحميل صفحة الكتاب من الخادم حالياً.'
            : UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE,
        );
      }
    })();

    return () => {
      cancelled = true;
      prewarmController.abort();
      if (activeRenderTask) {
        activeRenderTask.cancel();
      }
    };
  }, [bookId, proxyPdfUrl, pageNumber, zoom, measuredWidth, retryToken]);

  return (
    <div
      ref={wrapperRef}
      className={`relative flex flex-col min-h-[240px] sm:min-h-[260px] w-full ${
        zoom > 1 ? 'items-start' : 'items-center'
      } justify-center`}
    >
      {status === 'loading' && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100/90 dark:bg-[#09101C]/90 text-xs text-slate-600 dark:text-slate-300"
        >
          <Loader2 className="w-5 h-5 animate-spin text-[#174A7E] dark:text-[#60A5FA]" aria-hidden="true" />
          <span>جارٍ تحميل صفحة الكتاب المدرسي...</span>
        </div>
      )}

      {status === 'error' ? (
        <div className="p-6 text-center space-y-3">
          <FileWarning className="w-7 h-7 text-amber-600 dark:text-amber-400 mx-auto" aria-hidden="true" />
          <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
            {errorDetail ?? UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE}
          </p>
          <button
            type="button"
            onClick={() => {
              pdfDocumentCache.delete(bookId);
              setRetryToken((n) => n + 1);
            }}
            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          data-testid={testId}
          data-book-id={bookId}
          data-page-number={pageNumber}
          aria-label={`صفحة ${pageNumber} من الكتاب المدرسي الرسمي`}
          className={`shrink-0 shadow-sm rounded-lg bg-white block ${
            zoom > 1 ? 'max-w-none' : 'max-w-full h-auto'
          }`}
        />
      )}
    </div>
  );
}

interface TextbookPageViewerProps {
  gradeLevel?: string;
  subjectId: string;
  subjectTitle?: string;
  lessonId: string;
  lessonTitle?: string;
  canAccessPdf?: boolean;
  onOpenPricing?: () => void;
  canSummarize?: boolean;
  studentUid?: string;
}

export function TextbookPageViewer({
  gradeLevel,
  subjectId,
  lessonId,
  lessonTitle,
  canAccessPdf = false,
  onOpenPricing,
}: TextbookPageViewerProps) {
  const resolution = resolveTextbookForHelpRequest({
    gradeLevel,
    subjectId,
    lessonId,
    lessonTitle,
  });

  const [currentPage, setCurrentPage] = useState<number>(() =>
    resolution.status === 'available' ? resolution.page.pageNumber : 1,
  );
  const [zoom, setZoom] = useState<number>(1);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [serverDenied, setServerDenied] = useState(false);

  const initialPage = resolution.status === 'available' ? resolution.page.pageNumber : 1;
  const minPage = resolution.status === 'available' ? resolution.page.startPage : 1;
  const maxPage = resolution.status === 'available' ? resolution.page.endPage : 1;

  useEffect(() => {
    setCurrentPage(initialPage);
    setZoom(1);
    setFullscreenOpen(false);
  }, [gradeLevel, subjectId, lessonId, initialPage]);

  useEffect(() => {
    if (!canAccessPdf) {
      clearAllPdfCaches();
      setFullscreenOpen(false);
    } else {
      setServerDenied(false);
    }
  }, [canAccessPdf]);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullscreenOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreenOpen]);

  const handlePrevPage = useCallback(() => {
    setCurrentPage((p) => Math.max(minPage, p - 1));
  }, [minPage]);

  const handleNextPage = useCallback(() => {
    setCurrentPage((p) => Math.min(maxPage, p + 1));
  }, [maxPage]);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))));
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))));
  }, []);

  if (resolution.status === 'unavailable') {
    return (
      <div
        data-testid="textbook-unavailable"
        className="rounded-xl border border-slate-200/85 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 flex items-start gap-3"
      >
        <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
          <FileWarning className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="space-y-1 min-w-0">
          <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
            {UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            لم يتم ربط ملف أو رقم صفحة موثّق من الكتاب المدرسي لهذا الدرس بعد، وتبقى ملاحظة التلميذ
            ظاهرة أعلاه دون تعديل.
          </p>
        </div>
      </div>
    );
  }

  const { book, page, proxyPdfUrl } = resolution;

  if (!canAccessPdf || serverDenied) {
    return (
      <div
        data-testid="textbook-plan-locked"
        className="rounded-xl border border-blue-200/80 dark:border-blue-800/60 bg-white dark:bg-[#0F172A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#174A7E] dark:text-blue-400 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
              صفحات الكتاب المدرسي PDF متاحة في خطتي Pro وPremium
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              تتيح الخطة المجانية Free متابعة الفهم والملاحظات كاملة، بينما يفتح الاشتراك في Pro أو Premium عرض صفحة {page.printedPageLabel} من «{book.title}» مباشرة داخل التطبيق.
            </p>
          </div>
        </div>
        {onOpenPricing && (
          <button
            type="button"
            onClick={onOpenPricing}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            عرض خطط الاشتراك
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="textbook-viewer"
      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden"
    >
      <div className="px-3.5 sm:px-4 py-3 bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#174A7E] text-white flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white leading-snug break-words">
              {book.title}
            </p>
            <p className="text-[11px] text-[#174A7E] dark:text-blue-400 font-medium leading-snug">
              {page.sectionTitle} · {book.publisher}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label={`تكبير وقراءة صفحة ${currentPage} من ${book.title}`}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>تكبير وقراءة الصفحة</span>
          </button>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center justify-between sm:justify-start gap-1.5">
          <button
            type="button"
            onClick={handlePrevPage}
            disabled={currentPage <= minPage}
            aria-label="الصفحة السابقة من الدرس"
            className="min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            <span>السابقة</span>
          </button>

          <span className="px-1.5 text-center font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums text-[11px] sm:text-xs leading-tight min-w-0">
            <span className="sm:hidden">ص {currentPage}</span>
            <span className="hidden sm:inline">
              صفحة الملف {currentPage}
              {currentPage === page.pageNumber ? ` (صفحة الكتاب ${page.printedPageLabel})` : ''}
            </span>
          </span>

          <button
            type="button"
            onClick={handleNextPage}
            disabled={currentPage >= maxPage}
            aria-label="الصفحة التالية من الدرس"
            className="min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <span>التالية</span>
            <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-center sm:justify-end gap-1.5">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= 0.75}
            aria-label="تصغير صفحة الكتاب"
            className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[46px] text-center font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= 2}
            aria-label="تكبير صفحة الكتاب"
            className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="إعادة ضبط التكبير"
              className="min-h-[40px] sm:min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              ضبط
            </button>
          )}
        </div>
      </div>

      <div className="p-2.5 sm:p-3 bg-slate-100/90 dark:bg-[#090F1A] max-h-[65vh] sm:max-h-[520px] overflow-auto touch-pan-x touch-pan-y overscroll-contain">
        <PdfPageCanvas
          bookId={book.bookId}
          proxyPdfUrl={proxyPdfUrl}
          pageNumber={currentPage}
          zoom={zoom}
          containerMaxWidth={640}
          testId={`textbook-canvas-inline-${lessonId}`}
          onAccessDenied={() => setServerDenied(true)}
        />
      </div>

      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`عارض الكتاب المدرسي: ${book.title}`}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col p-0 sm:p-5"
        >
          <div className="max-w-5xl w-full mx-auto flex-1 min-h-0 rounded-none sm:rounded-2xl bg-white dark:bg-[#0F172A] sm:border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3.5 sm:px-5 py-3 bg-[#0F172A] text-white flex items-center justify-between gap-2 shrink-0 border-b border-slate-800">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-bold truncate">{book.title}</p>
                <p className="text-[11px] text-slate-300 truncate">
                  {page.sectionTitle} · صفحة الملف {currentPage} من {book.totalPages}
                </p>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={currentPage <= minPage}
                  aria-label="الصفحة السابقة في العرض المكبر"
                  className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>السابقة</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={currentPage >= maxPage}
                  aria-label="الصفحة التالية في العرض المكبر"
                  className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>التالية</span>
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.75}
                  aria-label="تصغير في العرض المكبر"
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-45 flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="min-w-[44px] text-center text-xs font-bold tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 2}
                  aria-label="تكبير في العرض المكبر"
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-45 flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>
                {zoom !== 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    aria-label="إعادة ضبط التكبير في العرض المكبر"
                    className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                  >
                    ضبط
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="إغلاق عارض الكتاب"
                className="min-h-[40px] sm:min-h-[38px] px-3.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>إغلاق</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-2 sm:p-4 bg-slate-100 dark:bg-[#090F1A] touch-pan-x touch-pan-y overscroll-contain">
              <PdfPageCanvas
                bookId={book.bookId}
                proxyPdfUrl={proxyPdfUrl}
                pageNumber={currentPage}
                zoom={zoom}
                containerMaxWidth={900}
                testId={`textbook-canvas-modal-${lessonId}`}
                onAccessDenied={() => setServerDenied(true)}
              />
            </div>

            <div className="sm:hidden shrink-0 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#0F172A] text-white border-t border-slate-800 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={currentPage <= minPage}
                  aria-label="الصفحة السابقة"
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  <span>السابقة</span>
                </button>
                <span className="text-xs font-bold tabular-nums text-slate-200">
                  صفحة {currentPage}
                </span>
                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={currentPage >= maxPage}
                  aria-label="الصفحة التالية"
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>التالية</span>
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.75}
                  aria-label="تصغير"
                  className="min-h-[42px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="min-w-[52px] text-center text-xs font-bold tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 2}
                  aria-label="تكبير"
                  className="min-h-[42px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>
                {zoom !== 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    aria-label="إعادة ضبط التكبير"
                    className="min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                  >
                    ضبط
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
