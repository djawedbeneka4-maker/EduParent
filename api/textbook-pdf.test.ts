import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import {
  VERIFIED_TEXTBOOKS,
  handleTextbookPdfRequest,
  parseNonNegativeInt,
  parseSingleByteRange,
  readExactByteSliceFromMeta,
  resolveSafeBookFilePath,
  resolveTextbooksStorageDir,
  validatePrivateStorageBaseUrl,
} from './textbook-pdf';

function createMockReq(method: string, url: string, headers: Record<string, string> = {}): IncomingMessage {
  const req = new EventEmitter() as IncomingMessage;
  req.method = method;
  req.url = url;
  req.headers = headers;
  return req;
}

function createMockRes(): {
  res: ServerResponse;
  getStatus: () => number;
  getHeaders: () => Record<string, string>;
  getBody: () => Buffer;
} {
  let statusCode = 200;
  const headers: Record<string, string> = {};
  const chunks: Buffer[] = [];
  const res = new EventEmitter() as unknown as ServerResponse;

  Object.defineProperty(res, 'statusCode', {
    get: () => statusCode,
    set: (val: number) => {
      statusCode = val;
    },
  });
  Object.defineProperty(res, 'headersSent', {
    get: () => false,
  });

  res.setHeader = ((name: string, value: string | number | readonly string[]) => {
    headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value);
    return res;
  }) as ServerResponse['setHeader'];

  res.end = ((chunk?: unknown) => {
    if (chunk !== undefined && chunk !== null) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return res;
  }) as ServerResponse['end'];

  return {
    res,
    getStatus: () => statusCode,
    getHeaders: () => headers,
    getBody: () => Buffer.concat(chunks),
  };
}

test('all verified textbooks exist in private storage/textbooks and match manifest checksums', () => {
  const storageDir = resolveTextbooksStorageDir();
  assert.ok(storageDir, 'storage/textbooks directory must exist');
  assert.equal(storageDir.includes(`${path.sep}public${path.sep}`), false, 'PDFs must NEVER live inside public/');

  const manifestPath = path.join(storageDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    publiclyExposed: boolean;
    books: Record<string, { bookId: string; fileName: string; byteSize: number; totalPages: number; sha256: string }>;
  };
  assert.equal(manifest.publiclyExposed, false);

  for (const [bookId, entry] of Object.entries(VERIFIED_TEXTBOOKS)) {
    const filePath = resolveSafeBookFilePath(storageDir, entry.fileName);
    assert.ok(filePath && fs.existsSync(filePath), `Missing PDF file for ${bookId}`);
    const data = fs.readFileSync(filePath);
    assert.equal(data.subarray(0, 5).toString('ascii'), '%PDF-');
    const actualSha = createHash('sha256').update(data).digest('hex');
    assert.equal(actualSha, entry.sha256);
    assert.equal(manifest.books[bookId]?.byteSize, data.length);
    assert.equal(manifest.books[bookId]?.totalPages, entry.totalPages);
    assert.equal(manifest.books[bookId]?.sha256, actualSha);
  }
});

test('api/textbook-pdf source code contains zero external third-party website URLs', () => {
  const apiSource = fs.readFileSync(path.resolve(process.cwd(), 'api/textbook-pdf.ts'), 'utf8');
  assert.equal(apiSource.includes('eddirasa.com'), false);
});

test('resolveSafeBookFilePath blocks path traversal and non-pdf names', () => {
  const base = '/tmp/storage/textbooks';
  assert.equal(resolveSafeBookFilePath(base, '../2am_math.pdf'), null);
  assert.equal(resolveSafeBookFilePath(base, 'sub/2am_math.pdf'), null);
  assert.equal(resolveSafeBookFilePath(base, '..\\2am_math.pdf'), null);
  assert.equal(resolveSafeBookFilePath(base, '2am_math.txt'), null);
  assert.equal(resolveSafeBookFilePath(base, ''), null);
  assert.equal(resolveSafeBookFilePath(base, '2am_math.pdf'), path.resolve(base, '2am_math.pdf'));
});

test('validatePrivateStorageBaseUrl enforces HTTPS and rejects SSRF targets', () => {
  assert.equal(validatePrivateStorageBaseUrl('http://cdn.example.com/books'), null);
  assert.equal(validatePrivateStorageBaseUrl('https://localhost/books'), null);
  assert.equal(validatePrivateStorageBaseUrl('https://127.0.0.1/books'), null);
  assert.equal(validatePrivateStorageBaseUrl('https://169.254.169.254/latest'), null);
  assert.equal(validatePrivateStorageBaseUrl('https://user:pass@cdn.example.com/books'), null);
  const valid = validatePrivateStorageBaseUrl('https://storage.eduparent.example/textbooks/');
  assert.ok(valid);
  assert.equal(valid.hostname, 'storage.eduparent.example');
});

test('parseSingleByteRange and parseNonNegativeInt handle valid and malformed ranges cleanly', () => {
  assert.deepEqual(parseSingleByteRange('bytes=0-1023'), { start: 0, end: 1023 });
  assert.deepEqual(parseSingleByteRange('bytes=2048-'), { start: 2048, end: null });
  assert.deepEqual(parseSingleByteRange('bytes=-512'), { start: 0, end: null, suffixLength: 512 });
  assert.equal(parseSingleByteRange('bytes=500-100'), null);
  assert.equal(parseSingleByteRange('bytes=0-10,20-30'), null);
  assert.equal(parseNonNegativeInt('0'), 0);
  assert.equal(parseNonNegativeInt('-1'), null);
  assert.equal(parseNonNegativeInt('abc'), null);
});

test('readExactByteSliceFromMeta reads local PDF header and multi-block slices accurately', async () => {
  const storageDir = resolveTextbooksStorageDir();
  assert.ok(storageDir);
  const filePath = resolveSafeBookFilePath(storageDir, '2am_arabic.pdf');
  assert.ok(filePath);
  const stat = fs.statSync(filePath);
  const meta = {
    kind: 'local' as const,
    filePath,
    totalSize: stat.size,
    mtimeMs: stat.mtimeMs,
    etag: '"test-etag"',
  };

  const headSlice = await readExactByteSliceFromMeta('2am_arabic', meta, 0, 15);
  assert.equal(headSlice.payload.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.equal(headSlice.payload.length, 16);

  // Read across the 1 MiB block boundary (1048570 .. 1048585)
  const crossSlice = await readExactByteSliceFromMeta('2am_arabic', meta, 1024 * 1024 - 6, 1024 * 1024 + 9);
  assert.equal(crossSlice.payload.length, 16);
  const rawDiskSlice = fs.readFileSync(filePath).subarray(1024 * 1024 - 6, 1024 * 1024 + 10);
  assert.equal(Buffer.compare(crossSlice.payload, rawDiskSlice), 0);
});

test('handleTextbookPdfRequest rejects unauthenticated, unknown book, and unsupported methods cleanly', async () => {
  const { res: resMethod, getStatus: getMethodStatus } = createMockRes();
  await handleTextbookPdfRequest(createMockReq('POST', '/api/textbook-pdf?bookId=2am_math'), resMethod);
  assert.equal(getMethodStatus(), 405);

  const { res: resMissingId, getStatus: getMissingIdStatus } = createMockRes();
  await handleTextbookPdfRequest(createMockReq('GET', '/api/textbook-pdf'), resMissingId);
  assert.equal(getMissingIdStatus(), 400);

  const { res: resUnknown, getStatus: getUnknownStatus } = createMockRes();
  await handleTextbookPdfRequest(createMockReq('GET', '/api/textbook-pdf?bookId=unknown_book'), resUnknown);
  assert.equal(getUnknownStatus(), 404);

  const { res: resUnauth, getStatus: getUnauthStatus, getBody: getUnauthBody } = createMockRes();
  await handleTextbookPdfRequest(createMockReq('GET', '/api/textbook-pdf?bookId=2am_math&meta=1'), resUnauth);
  assert.equal(getUnauthStatus(), 401);
  assert.equal(JSON.parse(getUnauthBody().toString('utf8')).error, 'AUTH_REQUIRED');
});
