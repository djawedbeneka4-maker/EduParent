import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileWarning,
  Loader2,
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

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions.workerSrc !== pdfWorkerUrl) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

const pdfDocumentCache = new Map<string, Promise<PDFDocumentProxy>>();

function loadCachedPdfDocument(bookId: string, proxyPdfUrl: string): Promise<PDFDocumentProxy> {
  const existing = pdfDocumentCache.get(bookId);
  if (existing) return existing;

  const loadingTask = pdfjsLib.getDocument({
    url: proxyPdfUrl,
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: 524288,
  });

  const promise = loadingTask.promise.catch((err) => {
    pdfDocumentCache.delete(bookId);
    throw err;
  });

  pdfDocumentCache.set(bookId, promise);
  return promise;
}

interface PdfCanvasProps {
  bookId: string;
  proxyPdfUrl: string;
  pageNumber: number;
  zoom: number;
  containerMaxWidth?: number;
  testId?: string;
}

function PdfPageCanvas({
  bookId,
  proxyPdfUrl,
  pageNumber,
  zoom,
  containerMaxWidth = 680,
  testId,
}: PdfCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasEnteredViewport, setHasEnteredViewport] = useState(
    () => typeof window === 'undefined' || typeof IntersectionObserver === 'undefined',
  );
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (hasEnteredViewport) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setHasEnteredViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEnteredViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasEnteredViewport]);

  useEffect(() => {
    if (!hasEnteredViewport) return;

    let cancelled = false;
    let activeRenderTask: RenderTask | null = null;

    setStatus('loading');
    setErrorDetail(null);

    void (async () => {
      try {
        const pdfDoc = await loadCachedPdfDocument(bookId, proxyPdfUrl);
        if (cancelled) return;

        const safePage = Math.min(Math.max(1, pageNumber), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) {
          throw new Error('Canvas context unavailable');
        }

        const unscaledViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(1.4, Math.max(0.55, containerMaxWidth / unscaledViewport.width));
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
        }
      } catch (err) {
        if (cancelled) return;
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
      if (activeRenderTask) {
        activeRenderTask.cancel();
      }
    };
  }, [hasEnteredViewport, bookId, proxyPdfUrl, pageNumber, zoom, containerMaxWidth, retryToken]);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center justify-center min-h-[260px] w-full"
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
          className="max-w-full h-auto shadow-sm rounded-lg bg-white"
        />
      )}
    </div>
  );
}

interface TextbookPageViewerProps {
  gradeLevel?: string;
  subjectId: string;
  lessonId: string;
  lessonTitle?: string;
}

export function TextbookPageViewer({
  gradeLevel,
  subjectId,
  lessonId,
  lessonTitle,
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

  const initialPage = resolution.status === 'available' ? resolution.page.pageNumber : 1;
  const minPage = resolution.status === 'available' ? resolution.page.startPage : 1;
  const maxPage = resolution.status === 'available' ? resolution.page.endPage : 1;

  useEffect(() => {
    setCurrentPage(initialPage);
    setZoom(1);
    setFullscreenOpen(false);
  }, [gradeLevel, subjectId, lessonId, initialPage]);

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
        className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0D1626] p-4 flex items-start gap-3"
      >
        <div className="w-9 h-9 rounded-lg bg-amber-100/80 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
          <FileWarning className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="space-y-1 min-w-0">
          <p className="text-xs sm:text-sm font-bold text-[#101D30] dark:text-white">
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
  const pagePdfHref = `${proxyPdfUrl}#page=${currentPage}`;

  return (
    <div
      data-testid="textbook-viewer"
      className="rounded-xl border border-[#3979B9]/25 dark:border-slate-700 bg-[#F8FBFF] dark:bg-[#0D1626] overflow-hidden"
    >
      <div className="px-4 py-3 bg-[#EBF3FC] dark:bg-[#142338] border-b border-[#3979B9]/20 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#174A7E] text-white flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs sm:text-sm font-bold text-[#101D30] dark:text-white truncate">
              {book.title}
            </p>
            <p className="text-[11px] text-[#174A7E] dark:text-blue-300 font-medium">
              {page.sectionTitle} · {book.publisher}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label={`تكبير وقراءة صفحة ${currentPage} من ${book.title}`}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تكبير وقراءة الصفحة</span>
          </button>

          <a
            href={pagePdfHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`فتح ملف PDF لكتاب ${book.title} عند الصفحة ${currentPage}`}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1320] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#101D30] dark:text-slate-100 inline-flex items-center gap-1 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>فتح PDF</span>
          </a>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-[#111B2D] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevPage}
            disabled={currentPage <= minPage}
            aria-label="الصفحة السابقة من الدرس"
            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>السابقة</span>
          </button>

          <span className="px-2 font-semibold text-[#101D30] dark:text-slate-100 tabular-nums">
            صفحة الملف {currentPage}
            {currentPage === page.pageNumber ? ` (صفحة الكتاب ${page.printedPageLabel})` : ''}
          </span>

          <button
            type="button"
            onClick={handleNextPage}
            disabled={currentPage >= maxPage}
            aria-label="الصفحة التالية من الدرس"
            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>التالية</span>
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= 0.75}
            aria-label="تصغير صفحة الكتاب"
            className="min-h-[32px] min-w-[32px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[44px] text-center font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= 2}
            aria-label="تكبير صفحة الكتاب"
            className="min-h-[32px] min-w-[32px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="إعادة ضبط التكبير"
              className="min-h-[32px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              ضبط
            </button>
          )}
        </div>
      </div>

      <div className="p-3 bg-slate-100 dark:bg-[#09101C] max-h-[520px] overflow-auto">
        <PdfPageCanvas
          bookId={book.bookId}
          proxyPdfUrl={proxyPdfUrl}
          pageNumber={currentPage}
          zoom={zoom}
          containerMaxWidth={640}
          testId={`textbook-canvas-inline-${lessonId}`}
        />
      </div>

      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`عارض الكتاب المدرسي: ${book.title}`}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex flex-col p-2 sm:p-5"
        >
          <div className="max-w-5xl w-full mx-auto flex-1 min-h-0 rounded-2xl bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-[#101D30] text-white flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{book.title}</p>
                <p className="text-[11px] text-blue-100/85 truncate">
                  {page.sectionTitle} · صفحة الملف {currentPage} من {book.totalPages}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={currentPage <= minPage}
                  aria-label="الصفحة السابقة في العرض المكبر"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>السابقة</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={currentPage >= maxPage}
                  aria-label="الصفحة التالية في العرض المكبر"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>التالية</span>
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.75}
                  aria-label="تصغير في العرض المكبر"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-45 flex items-center justify-center cursor-pointer"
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
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-45 flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label="إغلاق عارض الكتاب"
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>إغلاق</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 bg-slate-100 dark:bg-[#09101C]">
              <PdfPageCanvas
                bookId={book.bookId}
                proxyPdfUrl={proxyPdfUrl}
                pageNumber={currentPage}
                zoom={zoom}
                containerMaxWidth={900}
                testId={`textbook-canvas-modal-${lessonId}`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
