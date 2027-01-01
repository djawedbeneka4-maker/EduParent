import { createHash } from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface VerifiedBookRecord {
  bookId: string;
  fileName: string;
  totalPages: number;
  verified: boolean;
  sha256: string;
}

/**
 * Self-contained verified textbook registry mirrored from src/data/textbooksCatalog.ts.
 * Books are served from EduParent's private server-side storage (storage/textbooks)
 * or an admin-configured private HTTPS storage mirror (TEXTBOOK_STORAGE_BASE_URL)
 * — never from third-party public websites.
 */
export const VERIFIED_TEXTBOOKS: Readonly<Record<string, VerifiedBookRecord>> = {
  '2am_math': {
    bookId: '2am_math',
    fileName: '2am_math.pdf',
    totalPages: 191,
    verified: true,
    sha256: 'a6e3d8bf8d08e04bce32798e13881337327e1754d1d649afafc8de760c71224b',
  },
  '2am_arabic': {
    bookId: '2am_arabic',
    fileName: '2am_arabic.pdf',
    totalPages: 176,
    verified: true,
    sha256: '3e887ded1ccd10f75d129122b0c222436f976a09a645b00a5f4c46f07c4aa75c',
  },
  '5ap_math': {
    bookId: '5ap_math',
    fileName: '5ap_math.pdf',
    totalPages: 113,
    verified: true,
    sha256: 'cfbeb6dd10ccefe21629f3bf124785d25f1eb4fadace781bb9440c6a69649472',
  },
};

const BLOCK_SIZE = 1024 * 1024; // 1 MiB aligned cache blocks
const MAX_RANGE_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MiB per response ceiling
const MAX_CACHED_BLOCKS = 48; // Bounded ~48 MiB LRU block cache in RAM
const MAX_REMOTE_CONCURRENCY = 2;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const REMOTE_TIMEOUT_MS = 15_000;
const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');
const STORAGE_FILE_PATTERN = /^[a-z0-9_]+\.pdf$/i;

interface CachedBlock {
  data: Buffer;
  totalSize: number;
}

interface LocalBookMeta {
  kind: 'local';
  filePath: string;
  totalSize: number;
  mtimeMs: number;
  etag: string;
}

interface RemoteBookMeta {
  kind: 'remote';
  remoteUrl: string;
  authHeader: string | null;
  totalSize: number;
  etag: string;
}

type ResolvedBookMeta = LocalBookMeta | RemoteBookMeta;

const blockCache = new Map<string, CachedBlock>();
const inFlightBlocks = new Map<string, Promise<CachedBlock>>();
const localBookMetaCache = new Map<string, LocalBookMeta>();
const remoteTotalSizeCache = new Map<string, number>();

let activeRemoteCount = 0;
const remoteQueue: Array<() => void> = [];

interface FirebaseServerConfig {
  apiKey: string;
  projectId: string;
  firestoreDatabaseId: string;
}

interface VerifiedEntitlementEntry {
  uid: string;
  plan: string;
  subscriptionStatus: string;
  expiresAt: number;
}

const entitlementCache = new Map<string, VerifiedEntitlementEntry>();
// Short bounded cache (30s) avoids hammering Auth/Firestore on burst PDF chunk requests.
const ENTITLEMENT_CACHE_TTL_MS = 30_000;
const MAX_ENTITLEMENT_CACHE_ENTRIES = 256;
let cachedFirebaseConfig: FirebaseServerConfig | null | undefined;

class TextbookUnavailableError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'TextbookUnavailableError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getHeaderString(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0) return value[0];
  return undefined;
}

function getQueryParam(req: IncomingMessage, key: string): string {
  const reqWithQuery = req as IncomingMessage & {
    query?: Record<string, string | string[] | undefined>;
  };
  const queryVal = getHeaderString(reqWithQuery.query?.[key])?.trim();
  if (queryVal) return queryVal;

  const rawUrl = req.url ?? '/';
  try {
    const parsedUrl = new URL(rawUrl, 'http://localhost');
    return parsedUrl.searchParams.get(key)?.trim() ?? '';
  } catch {
    return '';
  }
}

function loadFirebaseServerConfig(): FirebaseServerConfig | null {
  if (cachedFirebaseConfig !== undefined) return cachedFirebaseConfig;

  let fileConfig: Partial<FirebaseServerConfig> = {};
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json'),
    path.resolve(moduleDir, '..', 'firebase-applet-config.json'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        fileConfig = JSON.parse(fs.readFileSync(candidate, 'utf8')) as Partial<FirebaseServerConfig>;
        break;
      }
    } catch {
      // Ignore malformed candidate and fall back to env vars
    }
  }

  const apiKey =
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    fileConfig.apiKey ||
    '';
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    fileConfig.projectId ||
    '';
  const firestoreDatabaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_DATABASE_ID ||
    fileConfig.firestoreDatabaseId ||
    '(default)';

  if (!apiKey || !projectId) {
    cachedFirebaseConfig = null;
    return null;
  }

  cachedFirebaseConfig = { apiKey, projectId, firestoreDatabaseId };
  return cachedFirebaseConfig;
}

function readBearerToken(req: IncomingMessage): string | null {
  const authHeader = getHeaderString(req.headers.authorization)?.trim() ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) return null;
  const token = match[1].trim();
  return token.length >= 20 ? token : null;
}

function readFirestoreStringField(
  fields: Record<string, { stringValue?: string }> | undefined,
  key: string,
): string {
  const raw = fields?.[key]?.stringValue;
  return typeof raw === 'string' ? raw : '';
}

async function verifyPdfEntitlement(req: IncomingMessage): Promise<
  | { ok: true; uid: string; plan: string }
  | { ok: false; statusCode: number; error: string; message: string }
> {
  const idToken = readBearerToken(req);
  if (!idToken) {
    return {
      ok: false,
      statusCode: 401,
      error: 'AUTH_REQUIRED',
      message: 'يرجى تسجيل الدخول للتحقق من صلاحية الوصول إلى الكتاب المدرسي.',
    };
  }

  const config = loadFirebaseServerConfig();
  if (!config) {
    return {
      ok: false,
      statusCode: 500,
      error: 'AUTH_CONFIG_MISSING',
      message: 'تعذّر التحقق من صلاحية الحساب على الخادم.',
    };
  }

  const tokenHash = createHash('sha256').update(idToken).digest('hex');
  if (ENTITLEMENT_CACHE_TTL_MS > 0) {
    const cached = entitlementCache.get(tokenHash);
    if (cached && cached.expiresAt > Date.now()) {
      const allowed =
        cached.subscriptionStatus === 'active' &&
        (cached.plan === 'pro' || cached.plan === 'premium');
      if (allowed) {
        return { ok: true, uid: cached.uid, plan: cached.plan };
      }
      return {
        ok: false,
        statusCode: 403,
        error: 'PLAN_REQUIRED_FOR_PDF',
        message: 'الوصول إلى الكتب المدرسية PDF متاح في خطتي Pro وPremium فقط.',
      };
    }
    if (cached) {
      entitlementCache.delete(tokenHash);
    }
  }

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!lookupRes.ok) {
    return {
      ok: false,
      statusCode: 401,
      error: 'INVALID_AUTH_TOKEN',
      message: 'انتهت صلاحية الجلسة أو تعذّر التحقق من الهوية. أعد تسجيل الدخول.',
    };
  }

  const lookupJson = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; emailVerified?: boolean }>;
  };
  const uid = lookupJson.users?.[0]?.localId ?? '';
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    return {
      ok: false,
      statusCode: 401,
      error: 'INVALID_AUTH_USER',
      message: 'تعذّر التحقق من هوية المستخدم.',
    };
  }

  const dbPath = encodeURIComponent(config.firestoreDatabaseId);
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId,
  )}/databases/${dbPath}/documents/users/${encodeURIComponent(uid)}`;

  const profileRes = await fetch(docUrl, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });

  if (!profileRes.ok) {
    return {
      ok: false,
      statusCode: 403,
      error: 'PLAN_REQUIRED_FOR_PDF',
      message: 'الوصول إلى الكتب المدرسية PDF متاح في خطتي Pro وPremium فقط.',
    };
  }

  const profileDoc = (await profileRes.json()) as {
    fields?: Record<string, { stringValue?: string }>;
  };
  const plan = readFirestoreStringField(profileDoc.fields, 'plan') || 'free';
  const subscriptionStatus =
    readFirestoreStringField(profileDoc.fields, 'subscriptionStatus') || 'inactive';

  if (ENTITLEMENT_CACHE_TTL_MS > 0) {
    if (entitlementCache.size >= MAX_ENTITLEMENT_CACHE_ENTRIES) {
      const oldest = entitlementCache.keys().next().value;
      if (oldest) entitlementCache.delete(oldest);
    }
    entitlementCache.set(tokenHash, {
      uid,
      plan,
      subscriptionStatus,
      expiresAt: Date.now() + ENTITLEMENT_CACHE_TTL_MS,
    });
  }

  const isEntitled =
    subscriptionStatus === 'active' && (plan === 'pro' || plan === 'premium');
  if (!isEntitled) {
    return {
      ok: false,
      statusCode: 403,
      error: 'PLAN_REQUIRED_FOR_PDF',
      message: 'الوصول إلى الكتب المدرسية PDF متاح في خطتي Pro وPremium فقط.',
    };
  }

  return { ok: true, uid, plan };
}

export function resolveTextbooksStorageDir(): string | null {
  const envDir = process.env.EDUPARENT_TEXTBOOK_STORAGE_DIR?.trim();
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    ...(envDir ? [path.resolve(envDir)] : []),
    path.resolve(process.cwd(), 'storage', 'textbooks'),
    path.resolve(process.cwd(), '..', 'storage', 'textbooks'),
    path.resolve(moduleDir, '..', 'storage', 'textbooks'),
  ];

  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
        return dir;
      }
    } catch {
      // Check next candidate
    }
  }
  return null;
}

export function resolveSafeBookFilePath(storageDir: string, fileName: string): string | null {
  const cleanName = fileName.trim();
  if (!STORAGE_FILE_PATTERN.test(cleanName) || path.basename(cleanName) !== cleanName) {
    return null;
  }
  const normalizedBase = path.resolve(storageDir);
  const resolved = path.resolve(normalizedBase, cleanName);
  if (!resolved.startsWith(`${normalizedBase}${path.sep}`)) {
    return null;
  }
  return resolved;
}

function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === 'localhost.localdomain' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  // Reject IPv4 private/loopback/link-local/CGNAT literals
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  // Reject IPv6 ULA/link-local literals
  if (host.startsWith('[') || host.includes(':')) {
    const bare = host.replace(/^\[|\]$/g, '');
    if (bare === '::1' || /^fe80:/i.test(bare) || /^fc00:|^fd/i.test(bare)) {
      return true;
    }
  }
  return false;
}

export function validatePrivateStorageBaseUrl(rawUrl: string | undefined): URL | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isDisallowedHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildEtag(book: VerifiedBookRecord, totalSize: number): string {
  return `"${book.sha256.slice(0, 16)}-${totalSize}"`;
}

function buildSliceEtag(
  book: VerifiedBookRecord,
  totalSize: number,
  start: number,
  end: number,
): string {
  return `"${book.sha256.slice(0, 16)}-${totalSize}-${start}-${end}"`;
}

function matchesIfNoneMatch(req: IncomingMessage, etag: string): boolean {
  const raw = getHeaderString(req.headers['if-none-match']);
  if (!raw) return false;
  if (raw.trim() === '*') return true;
  return raw
    .split(',')
    .map((part) => part.trim())
    .some((candidate) => candidate === etag || candidate === `W/${etag}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRemoteSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeRemoteCount >= MAX_REMOTE_CONCURRENCY) {
    await new Promise<void>((resolve) => {
      remoteQueue.push(resolve);
    });
  }
  activeRemoteCount += 1;
  try {
    return await fn();
  } finally {
    activeRemoteCount -= 1;
    const next = remoteQueue.shift();
    if (next) {
      setTimeout(next, 25);
    }
  }
}

async function fetchRemoteWithRetry(url: string, init: RequestInit): Promise<Response> {
  let lastResponse: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
    try {
      const response = await withRemoteSlot(() =>
        fetch(url, {
          ...init,
          redirect: 'error',
          signal: controller.signal,
        }),
      );

      if (!RETRYABLE_STATUSES.has(response.status) || attempt === 2) {
        return response;
      }

      lastResponse = response;
      await response.arrayBuffer().catch(() => undefined);
      await sleep(250 * (attempt + 1));
    } catch (err) {
      lastError = err;
      if (attempt === 2) throw err;
      await sleep(200 * (attempt + 1));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error('Private storage fetch failed');
}

function getCachedBlock(key: string): CachedBlock | undefined {
  const entry = blockCache.get(key);
  if (!entry) return undefined;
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

function parseContentRange(header: string | null): {
  start: number;
  end: number;
  total: number;
} | null {
  if (!header) return null;
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(header.trim());
  if (!match) return null;
  const start = Number.parseInt(match[1], 10);
  const end = Number.parseInt(match[2], 10);
  const total = Number.parseInt(match[3], 10);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(total) ||
    start < 0 ||
    end < start ||
    total <= 0
  ) {
    return null;
  }
  return { start, end, total };
}

export interface ParsedRange {
  start: number;
  end: number | null;
  suffixLength?: number;
}

export function parseSingleByteRange(rangeHeader: string): ParsedRange | null {
  const trimmed = rangeHeader.trim();
  if (!/^bytes=/i.test(trimmed) || trimmed.includes(',')) {
    return null;
  }
  const spec = trimmed.replace(/^bytes=/i, '').trim();
  const suffixMatch = /^-(\d+)$/.exec(spec);
  if (suffixMatch) {
    const suffixLength = Number.parseInt(suffixMatch[1], 10);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null;
    return { start: 0, end: null, suffixLength };
  }
  const match = /^(\d+)-(\d*)$/.exec(spec);
  if (!match) return null;
  const start = Number.parseInt(match[1], 10);
  const end = match[2] ? Number.parseInt(match[2], 10) : null;
  if (!Number.isSafeInteger(start) || start < 0) return null;
  if (end !== null && (!Number.isSafeInteger(end) || end < start)) return null;
  return { start, end };
}

export function parseNonNegativeInt(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

async function resolveLocalBookMeta(book: VerifiedBookRecord): Promise<LocalBookMeta | null> {
  const storageDir = resolveTextbooksStorageDir();
  if (!storageDir) return null;

  const filePath = resolveSafeBookFilePath(storageDir, book.fileName);
  if (!filePath) return null;

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(filePath);
  } catch {
    localBookMetaCache.delete(book.bookId);
    return null;
  }

  if (!stat.isFile() || stat.size < 1024) {
    localBookMetaCache.delete(book.bookId);
    return null;
  }

  const cached = localBookMetaCache.get(book.bookId);
  if (
    cached &&
    cached.filePath === filePath &&
    cached.totalSize === stat.size &&
    cached.mtimeMs === stat.mtimeMs
  ) {
    return cached;
  }

  // Verify the stored file starts with a genuine %PDF- header.
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const head = Buffer.alloc(PDF_MAGIC.length);
    const { bytesRead } = await handle.read(head, 0, PDF_MAGIC.length, 0);
    if (bytesRead < PDF_MAGIC.length || !head.equals(PDF_MAGIC)) {
      throw new TextbookUnavailableError(
        500,
        'CORRUPT_TEXTBOOK_FILE',
        'ملف هذا الكتاب المدرسي غير صالح للقراءة حالياً.',
      );
    }
  } finally {
    await handle.close();
  }

  const meta: LocalBookMeta = {
    kind: 'local',
    filePath,
    totalSize: stat.size,
    mtimeMs: stat.mtimeMs,
    etag: buildEtag(book, stat.size),
  };
  localBookMetaCache.set(book.bookId, meta);
  return meta;
}

async function resolveRemoteBookMeta(book: VerifiedBookRecord): Promise<RemoteBookMeta | null> {
  const baseUrl = validatePrivateStorageBaseUrl(process.env.TEXTBOOK_STORAGE_BASE_URL);
  if (!baseUrl) return null;

  const basePath = baseUrl.pathname.endsWith('/') ? baseUrl.pathname : `${baseUrl.pathname}/`;
  const remoteUrl = new URL(encodeURIComponent(book.fileName), `${baseUrl.origin}${basePath}`).toString();
  const token = process.env.TEXTBOOK_STORAGE_AUTH_TOKEN?.trim();
  const authHeader = token ? `Bearer ${token}` : null;

  const cachedSize = remoteTotalSizeCache.get(book.bookId);
  if (cachedSize && cachedSize > 0) {
    return {
      kind: 'remote',
      remoteUrl,
      authHeader,
      totalSize: cachedSize,
      etag: buildEtag(book, cachedSize),
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/pdf',
    'Accept-Encoding': 'identity',
  };
  if (authHeader) headers.Authorization = authHeader;

  const headRes = await fetchRemoteWithRetry(remoteUrl, { method: 'HEAD', headers });
  if (headRes.ok) {
    const lenNum = Number.parseInt(headRes.headers.get('content-length') ?? '', 10);
    if (Number.isFinite(lenNum) && lenNum > 0) {
      remoteTotalSizeCache.set(book.bookId, lenNum);
      return {
        kind: 'remote',
        remoteUrl,
        authHeader,
        totalSize: lenNum,
        etag: buildEtag(book, lenNum),
      };
    }
  }

  const probeRes = await fetchRemoteWithRetry(remoteUrl, {
    method: 'GET',
    headers: { ...headers, Range: 'bytes=0-0' },
  });
  await probeRes.arrayBuffer().catch(() => undefined);
  if (!probeRes.ok && probeRes.status !== 206) {
    return null;
  }

  const parsedCr = parseContentRange(probeRes.headers.get('content-range'));
  const totalSize =
    parsedCr?.total ??
    Number.parseInt(probeRes.headers.get('content-length') ?? '', 10);

  if (!Number.isFinite(totalSize) || totalSize <= 0) {
    return null;
  }
  remoteTotalSizeCache.set(book.bookId, totalSize);
  return {
    kind: 'remote',
    remoteUrl,
    authHeader,
    totalSize,
    etag: buildEtag(book, totalSize),
  };
}

async function resolveBookSource(book: VerifiedBookRecord): Promise<ResolvedBookMeta> {
  const localMeta = await resolveLocalBookMeta(book);
  if (localMeta) return localMeta;

  const remoteMeta = await resolveRemoteBookMeta(book);
  if (remoteMeta) return remoteMeta;

  throw new TextbookUnavailableError(
    404,
    'TEXTBOOK_FILE_MISSING',
    'ملف هذا الكتاب المدرسي غير متوفر حالياً في مخزن EduParent.',
  );
}

async function readLocalBlockFromDisk(
  meta: LocalBookMeta,
  blockStart: number,
  expectedLen: number,
): Promise<Buffer> {
  const buf = Buffer.allocUnsafe(expectedLen);
  const handle = await fs.promises.open(meta.filePath, 'r');
  try {
    let offset = 0;
    while (offset < expectedLen) {
      const { bytesRead } = await handle.read(
        buf,
        offset,
        expectedLen - offset,
        blockStart + offset,
      );
      if (bytesRead <= 0) {
        throw new Error(`LOCAL_SHORT_READ_${offset}_OF_${expectedLen}`);
      }
      offset += bytesRead;
    }
    return buf;
  } finally {
    await handle.close();
  }
}

async function readRemoteBlock(
  meta: RemoteBookMeta,
  bookId: string,
  blockStart: number,
  expectedLen: number,
): Promise<Buffer> {
  const blockEnd = blockStart + expectedLen - 1;
  const headers: Record<string, string> = {
    Accept: 'application/pdf',
    'Accept-Encoding': 'identity',
    Range: `bytes=${blockStart}-${blockEnd}`,
  };
  if (meta.authHeader) headers.Authorization = meta.authHeader;

  const res = await fetchRemoteWithRetry(meta.remoteUrl, { method: 'GET', headers });
  if (!res.ok && res.status !== 206) {
    throw new TextbookUnavailableError(
      res.status === 404 ? 404 : 502,
      'REMOTE_STORAGE_ERROR',
      'تعذّر جلب جزء الكتاب المدرسي من مخزن المنصة.',
    );
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const parsedCr = parseContentRange(res.headers.get('content-range'));
  if (res.status === 206) {
    if (!parsedCr || parsedCr.start !== blockStart || buf.length !== expectedLen) {
      throw new Error(`REMOTE_BLOCK_MISMATCH_${buf.length}_OF_${expectedLen}`);
    }
    remoteTotalSizeCache.set(bookId, parsedCr.total);
    return buf;
  }

  const sliced = buf.length > expectedLen ? buf.subarray(blockStart, blockStart + expectedLen) : buf;
  if (sliced.length !== expectedLen) {
    throw new Error(`REMOTE_FULL_LENGTH_MISMATCH_${sliced.length}_OF_${expectedLen}`);
  }
  return sliced;
}

async function loadBlock(
  bookId: string,
  meta: ResolvedBookMeta,
  blockIndex: number,
): Promise<CachedBlock> {
  const cacheKey = `${bookId}:${meta.etag}:${blockIndex}`;
  const cached = getCachedBlock(cacheKey);
  if (cached) return cached;

  const existingPromise = inFlightBlocks.get(cacheKey);
  if (existingPromise) return existingPromise;

  const promise = (async (): Promise<CachedBlock> => {
    const blockStart = blockIndex * BLOCK_SIZE;
    const expectedLen = Math.min(meta.totalSize - blockStart, BLOCK_SIZE);
    if (expectedLen <= 0) {
      throw new Error(`RANGE_OUT_OF_BOUNDS_${meta.totalSize}`);
    }

    const data =
      meta.kind === 'local'
        ? await readLocalBlockFromDisk(meta, blockStart, expectedLen)
        : await readRemoteBlock(meta, bookId, blockStart, expectedLen);

    if (blockIndex === 0 && (data.length < PDF_MAGIC.length || !data.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC))) {
      throw new TextbookUnavailableError(
        500,
        'CORRUPT_TEXTBOOK_FILE',
        'ملف هذا الكتاب المدرسي غير صالح للقراءة حالياً.',
      );
    }

    const entry: CachedBlock = { data, totalSize: meta.totalSize };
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

export async function readExactByteSliceFromMeta(
  bookId: string,
  meta: ResolvedBookMeta,
  start: number,
  requestedEnd: number,
): Promise<{ payload: Buffer; start: number; end: number; totalSize: number }> {
  const totalSize = meta.totalSize;
  if (start < 0 || start >= totalSize) {
    throw new Error(`RANGE_OUT_OF_BOUNDS_${totalSize}`);
  }

  const clampedEnd = Math.min(
    totalSize - 1,
    requestedEnd,
    start + MAX_RANGE_RESPONSE_BYTES - 1,
  );
  if (clampedEnd < start) {
    throw new Error(`RANGE_OUT_OF_BOUNDS_${totalSize}`);
  }

  const startBlock = Math.floor(start / BLOCK_SIZE);
  const endBlock = Math.floor(clampedEnd / BLOCK_SIZE);

  const parts: Buffer[] = [];
  for (let b = startBlock; b <= endBlock; b += 1) {
    const blk = await loadBlock(bookId, meta, b);
    const blkGlobalStart = b * BLOCK_SIZE;
    const sliceStart = Math.max(0, start - blkGlobalStart);
    const sliceEnd = Math.min(blk.data.length, clampedEnd - blkGlobalStart + 1);
    if (sliceEnd > sliceStart) {
      parts.push(blk.data.subarray(sliceStart, sliceEnd));
    }
  }

  const payload = parts.length === 1 ? parts[0] : Buffer.concat(parts);
  const expectedLength = clampedEnd - start + 1;
  if (payload.length !== expectedLength) {
    throw new Error(`SLICE_LENGTH_MISMATCH_${payload.length}_OF_${expectedLength}`);
  }

  return { payload, start, end: clampedEnd, totalSize };
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: Record<string, unknown>,
  cacheControl = 'no-store',
): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

function setPrivatePdfHeaders(
  res: ServerResponse,
  etag: string,
  contentLength?: number,
  cacheControl = 'private, no-cache',
): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vary', 'Authorization, Range');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (contentLength !== undefined && Number.isFinite(contentLength) && contentLength >= 0) {
    res.setHeader('Content-Length', String(contentLength));
  }
}

export async function handleTextbookPdfRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    const method = (req.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const bookId = getQueryParam(req, 'bookId');
    if (!bookId) {
      sendJson(res, 400, { error: 'Missing bookId parameter' });
      return;
    }

    const book = VERIFIED_TEXTBOOKS[bookId];
    if (!book || !book.verified) {
      sendJson(res, 404, {
        error: 'TEXTBOOK_NOT_FOUND',
        message: 'الكتاب المدرسي المطلوب غير موجود في فهرس EduParent.',
      });
      return;
    }

    const entitlement = await verifyPdfEntitlement(req);
    if (!entitlement.ok) {
      res.setHeader('Vary', 'Authorization');
      sendJson(res, entitlement.statusCode, {
        error: entitlement.error,
        message: entitlement.message,
      });
      return;
    }

    const meta = await resolveBookSource(book);

    // 1. Metadata endpoint (?bookId=<id>&meta=1): always live-authorized (no-store)
    const metaParam = getQueryParam(req, 'meta');
    if (method === 'GET' && metaParam === '1') {
      res.setHeader('Vary', 'Authorization');
      res.setHeader('ETag', meta.etag);
      sendJson(
        res,
        200,
        {
          bookId: book.bookId,
          totalPages: book.totalPages,
          totalSize: meta.totalSize,
          etag: meta.etag,
          storage: 'eduparent-managed',
        },
        'private, no-store',
      );
      return;
    }

    // 2. Explicit query-string chunk endpoint (?bookId=<id>&start=S&end=E)
    const startRaw = getQueryParam(req, 'start');
    const endRaw = getQueryParam(req, 'end');
    if (method === 'GET' && (startRaw !== '' || endRaw !== '')) {
      const start = parseNonNegativeInt(startRaw);
      const end = parseNonNegativeInt(endRaw);
      if (start === null || end === null || end < start) {
        sendJson(res, 400, { error: 'Invalid start/end byte range parameters' });
        return;
      }
      if (end - start + 1 > MAX_RANGE_RESPONSE_BYTES) {
        sendJson(res, 400, { error: 'Requested chunk exceeds 2 MiB ceiling' });
        return;
      }
      if (start >= meta.totalSize) {
        sendJson(res, 416, {
          error: 'Requested start byte exceeds PDF size',
          totalSize: meta.totalSize,
        });
        return;
      }

      const safeEnd = Math.min(meta.totalSize - 1, end);
      const sliceEtag = buildSliceEtag(book, meta.totalSize, start, safeEnd);

      if (matchesIfNoneMatch(req, sliceEtag)) {
        res.statusCode = 304;
        res.setHeader('ETag', sliceEtag);
        res.setHeader('Cache-Control', 'private, no-cache');
        res.setHeader('Vary', 'Authorization');
        res.end();
        return;
      }

      const { payload, totalSize } = await readExactByteSliceFromMeta(
        book.bookId,
        meta,
        start,
        safeEnd,
      );

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', String(payload.length));
      res.setHeader('ETag', sliceEtag);
      res.setHeader('X-Pdf-Total-Size', String(totalSize));
      res.setHeader('X-Pdf-Range', `bytes ${start}-${safeEnd}/${totalSize}`);
      res.setHeader('Cache-Control', 'private, no-cache');
      res.setHeader('Vary', 'Authorization');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end(payload);
      return;
    }

    if (method === 'HEAD') {
      res.statusCode = 200;
      setPrivatePdfHeaders(res, meta.etag, meta.totalSize, 'private, no-store');
      res.end();
      return;
    }

    // 3. Standard HTTP Range header endpoint (206 Partial Content / 416 Range Not Satisfiable)
    const rangeHeader = getHeaderString(req.headers.range);
    if (method === 'GET' && rangeHeader) {
      const parsedRange = parseSingleByteRange(rangeHeader);
      if (!parsedRange) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${meta.totalSize}`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Vary', 'Authorization, Range');
        res.end();
        return;
      }

      const effectiveStart =
        parsedRange.suffixLength !== undefined
          ? Math.max(0, meta.totalSize - parsedRange.suffixLength)
          : parsedRange.start;
      const requestedEnd =
        parsedRange.suffixLength !== undefined
          ? meta.totalSize - 1
          : parsedRange.end ?? effectiveStart + BLOCK_SIZE - 1;

      if (effectiveStart >= meta.totalSize) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${meta.totalSize}`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Vary', 'Authorization, Range');
        res.end();
        return;
      }

      const effectiveEnd = Math.min(
        meta.totalSize - 1,
        requestedEnd,
        effectiveStart + MAX_RANGE_RESPONSE_BYTES - 1,
      );
      const sliceEtag = buildSliceEtag(book, meta.totalSize, effectiveStart, effectiveEnd);

      if (matchesIfNoneMatch(req, sliceEtag)) {
        res.statusCode = 304;
        res.setHeader('ETag', sliceEtag);
        res.setHeader('Cache-Control', 'private, no-cache');
        res.setHeader('Vary', 'Authorization, Range');
        res.end();
        return;
      }

      const { payload, start, end, totalSize } = await readExactByteSliceFromMeta(
        book.bookId,
        meta,
        effectiveStart,
        effectiveEnd,
      );

      res.statusCode = 206;
      setPrivatePdfHeaders(res, sliceEtag, payload.length, 'private, no-cache');
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.end(payload);
      return;
    }

    // 4. Reject un-ranged direct document access so raw files cannot be downloaded as standalone links
    res.setHeader('Vary', 'Authorization');
    sendJson(res, 403, {
      error: 'DIRECT_PDF_ACCESS_DISABLED',
      message: 'لا يُسمح بفتح رابط الملف المباشر. يرجى عرض الصفحة داخل التطبيق.',
    });
  } catch (err) {
    if (err instanceof TextbookUnavailableError) {
      sendJson(res, err.statusCode, {
        error: err.code,
        message: err.message,
      });
      return;
    }
    const message = err instanceof Error ? err.message : 'Textbook storage error';
    console.error('[textbook-pdf] storage read failed:', message);
    sendJson(res, 502, {
      error: 'TEXTBOOK_STORAGE_READ_FAILED',
      message: 'تعذّر قراءة ملف الكتاب المدرسي من مخزن المنصة حالياً.',
    });
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleTextbookPdfRequest(req, res);
}
