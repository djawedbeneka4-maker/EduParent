import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { getTextbookBookById } from '../src/data/textbooksCatalog';

const HOP_BY_HOP_NO_BODY = new Set(['HEAD']);
const BLOCK_SIZE = 1024 * 1024; // 1 MiB aligned cache blocks
const MAX_CACHED_BLOCKS = 64; // Bounded ~64 MiB LRU cache per runtime instance
const MAX_UPSTREAM_CONCURRENCY = 2;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

interface CachedBlock {
  data: Buffer;
  totalSize: number;
}

const blockCache = new Map<string, CachedBlock>();
const inFlightBlocks = new Map<string, Promise<CachedBlock>>();
const bookTotalSizeCache = new Map<string, number>();

let activeUpstreamCount = 0;
const upstreamQueue: Array<() => void> = [];

function getHeaderString(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0) return value[0];
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withUpstreamSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeUpstreamCount >= MAX_UPSTREAM_CONCURRENCY) {
    await new Promise<void>((resolve) => {
      upstreamQueue.push(resolve);
    });
  }
  activeUpstreamCount += 1;
  try {
    return await fn();
  } finally {
    activeUpstreamCount -= 1;
    const next = upstreamQueue.shift();
    if (next) {
      setTimeout(next, 50);
    }
  }
}

async function fetchUpstreamWithRetry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  let lastResponse: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await withUpstreamSlot(() =>
        fetch(url, {
          ...init,
          redirect: 'follow',
          signal: controller.signal,
        }),
      );

      if (!RETRYABLE_STATUSES.has(response.status) || attempt === 2) {
        return response;
      }

      lastResponse = response;
      const retryAfterRaw = response.headers.get('retry-after');
      const retryAfterSec = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : Number.NaN;
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(2500, retryAfterSec * 1000)
          : 350 * (attempt + 1);
      await response.arrayBuffer().catch(() => undefined);
      await sleep(delayMs);
    } catch (err) {
      lastError = err;
      if (attempt === 2) {
        throw err;
      }
      await sleep(300 * (attempt + 1));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('Upstream fetch failed');
}

function getCachedBlock(key: string): CachedBlock | undefined {
  const entry = blockCache.get(key);
  if (!entry) return undefined;
  // Refresh LRU order
  blockCache.delete(key);
  blockCache.set(key, entry);
  return entry;
}

function setCachedBlock(key: string, value: CachedBlock): void {
  if (blockCache.has(key)) {
    blockCache.delete(key);
  } else if (blockCache.size >= MAX_CACHED_BLOCKS) {
    const oldestKey = blockCache.keys().next().value;
    if (oldestKey) {
      blockCache.delete(oldestKey);
    }
  }
  blockCache.set(key, value);
}

function parseContentRangeTotal(header: string | null): number | null {
  if (!header) return null;
  const match = /^bytes\s+\d+-\d+\/(\d+)$/i.exec(header.trim());
  if (!match) return null;
  const total = Number.parseInt(match[1], 10);
  return Number.isFinite(total) && total > 0 ? total : null;
}

interface ParsedRange {
  start: number;
  end: number | null; // null means open-ended to EOF
}

function parseSingleByteRange(rangeHeader: string): ParsedRange | null {
  const trimmed = rangeHeader.trim();
  if (!/^bytes=/i.test(trimmed) || trimmed.includes(',')) {
    return null;
  }
  const spec = trimmed.replace(/^bytes=/i, '').trim();
  const match = /^(\d+)-(\d*)$/.exec(spec);
  if (!match) return null;
  const start = Number.parseInt(match[1], 10);
  const end = match[2] ? Number.parseInt(match[2], 10) : null;
  if (!Number.isFinite(start) || start < 0) return null;
  if (end !== null && (!Number.isFinite(end) || end < start)) return null;
  return { start, end };
}

async function loadBlock(
  bookId: string,
  encodedUrl: string,
  blockIndex: number,
): Promise<CachedBlock> {
  const cacheKey = `${bookId}:${blockIndex}`;
  const cached = getCachedBlock(cacheKey);
  if (cached) return cached;

  const existingPromise = inFlightBlocks.get(cacheKey);
  if (existingPromise) return existingPromise;

  const promise = (async (): Promise<CachedBlock> => {
    const blockStart = blockIndex * BLOCK_SIZE;
    const knownTotal = bookTotalSizeCache.get(bookId);
    const blockEnd =
      knownTotal !== undefined
        ? Math.min(knownTotal - 1, blockStart + BLOCK_SIZE - 1)
        : blockStart + BLOCK_SIZE - 1;

    const upstream = await fetchUpstreamWithRetry(encodedUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'EduParent-TextbookViewer/1.0',
        Accept: 'application/pdf',
        Range: `bytes=${blockStart}-${blockEnd}`,
      },
    });

    if (!upstream.ok && upstream.status !== 206) {
      throw new Error(`UPSTREAM_STATUS_${upstream.status}`);
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    let totalSize = parseContentRangeTotal(upstream.headers.get('content-range'));
    if (totalSize === null) {
      const len = Number.parseInt(upstream.headers.get('content-length') ?? '', 10);
      totalSize =
        upstream.status === 200 && Number.isFinite(len) && len > 0
          ? len
          : knownTotal ?? blockStart + buf.length;
    }
    bookTotalSizeCache.set(bookId, totalSize);

    // If upstream ignored Range and returned 200 full file, slice into blocks.
    if (upstream.status === 200 && buf.length > BLOCK_SIZE) {
      const sliceData = buf.subarray(blockStart, blockStart + BLOCK_SIZE);
      const entry: CachedBlock = { data: sliceData, totalSize };
      setCachedBlock(cacheKey, entry);
      return entry;
    }

    const entry: CachedBlock = { data: buf, totalSize };
    setCachedBlock(cacheKey, entry);
    return entry;
  })();

  inFlightBlocks.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightBlocks.delete(cacheKey);
  }
}

export async function handleTextbookPdfRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
  const bookId = parsedUrl.searchParams.get('bookId')?.trim() ?? '';
  if (!bookId) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Missing bookId parameter' }));
    return;
  }

  const book = getTextbookBookById(bookId);
  if (!book || !book.verified) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Textbook not found' }));
    return;
  }

  const encodedUrl = encodeURI(book.pdfUrl);
  const rangeHeader = getHeaderString(req.headers.range);

  try {
    // Serve cached HEAD metadata instantaneously when already known
    if (method === 'HEAD') {
      const knownTotal = bookTotalSizeCache.get(bookId);
      if (knownTotal !== undefined) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', String(knownTotal));
        res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.end();
        return;
      }
    }

    // Cached 1 MiB block path for single byte-range GET requests (used by pdfjs-dist)
    if (method === 'GET' && rangeHeader) {
      const parsedRange = parseSingleByteRange(rangeHeader);
      if (parsedRange) {
        const knownTotal = bookTotalSizeCache.get(bookId);
        if (knownTotal !== undefined && parsedRange.start >= knownTotal) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${knownTotal}`);
          res.end();
          return;
        }

        const startBlock = Math.floor(parsedRange.start / BLOCK_SIZE);
        const firstBlock = await loadBlock(bookId, encodedUrl, startBlock);
        const totalSize = firstBlock.totalSize;

        if (parsedRange.start >= totalSize) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          res.end();
          return;
        }

        const clampedEnd = Math.min(
          totalSize - 1,
          parsedRange.end ?? parsedRange.start + BLOCK_SIZE - 1,
        );
        const endBlock = Math.floor(clampedEnd / BLOCK_SIZE);

        const parts: Buffer[] = [];
        for (let b = startBlock; b <= endBlock; b += 1) {
          const blk = b === startBlock ? firstBlock : await loadBlock(bookId, encodedUrl, b);
          const blkGlobalStart = b * BLOCK_SIZE;
          const sliceStart = Math.max(0, parsedRange.start - blkGlobalStart);
          const sliceEnd = Math.min(blk.data.length, clampedEnd - blkGlobalStart + 1);
          if (sliceEnd > sliceStart) {
            parts.push(blk.data.subarray(sliceStart, sliceEnd));
          }
        }

        const payload = parts.length === 1 ? parts[0] : Buffer.concat(parts);
        const actualEnd = parsedRange.start + payload.length - 1;

        res.statusCode = 206;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Range', `bytes ${parsedRange.start}-${actualEnd}/${totalSize}`);
        res.setHeader('Content-Length', String(payload.length));
        res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.end(payload);
        return;
      }
    }

    // Fallback direct stream (e.g. full-file "Open PDF" link or HEAD discovery)
    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'EduParent-TextbookViewer/1.0',
      Accept: 'application/pdf',
    };
    if (rangeHeader) {
      upstreamHeaders.Range = rangeHeader;
    }

    const upstream = await fetchUpstreamWithRetry(encodedUrl, {
      method,
      headers: upstreamHeaders,
    });

    if (!upstream.ok && upstream.status !== 206) {
      res.statusCode = upstream.status >= 400 ? upstream.status : 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Failed to fetch official textbook PDF' }));
      return;
    }

    const contentLength = upstream.headers.get('content-length');
    if (method === 'HEAD' || (method === 'GET' && !rangeHeader && upstream.status === 200)) {
      const lenNum = Number.parseInt(contentLength ?? '', 10);
      if (Number.isFinite(lenNum) && lenNum > 0) {
        bookTotalSizeCache.set(bookId, lenNum);
      }
    }

    res.statusCode = upstream.status;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    if (HOP_BY_HOP_NO_BODY.has(method) || !upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(
      upstream.body as unknown as Parameters<typeof Readable.fromWeb>[0],
    );
    const cleanupStream = () => {
      if (!nodeStream.destroyed) {
        nodeStream.destroy();
      }
    };
    res.once('close', cleanupStream);
    nodeStream.on('error', () => {
      res.removeListener('close', cleanupStream);
      if (!res.headersSent) {
        res.statusCode = 502;
      }
      res.end();
    });
    nodeStream.on('end', () => {
      res.removeListener('close', cleanupStream);
    });
    nodeStream.pipe(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream timeout';
    const statusMatch = /^UPSTREAM_STATUS_(\d+)$/.exec(message);
    if (!res.headersSent) {
      res.statusCode = statusMatch ? Number.parseInt(statusMatch[1], 10) : 504;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: message }));
    } else {
      res.end();
    }
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleTextbookPdfRequest(req, res);
}
