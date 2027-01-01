import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CLARITY_PROJECT_ID,
  isLocalHostname,
  isValidClarityProjectId,
  sanitizeClarityPagePath,
  shouldActivateClarity,
} from './clarity';

test('validates Microsoft Clarity project IDs strictly', () => {
  assert.equal(isValidClarityProjectId(DEFAULT_CLARITY_PROJECT_ID), true);
  assert.equal(isValidClarityProjectId('abc123def45'), true);
  assert.equal(isValidClarityProjectId(''), false);
  assert.equal(isValidClarityProjectId('bad id!'), false);
  assert.equal(isValidClarityProjectId('<script>'), false);
  assert.equal(isValidClarityProjectId('123'), false);
});

test('detects local development hostnames so test visits never pollute analytics', () => {
  assert.equal(isLocalHostname('localhost'), true);
  assert.equal(isLocalHostname('127.0.0.1'), true);
  assert.equal(isLocalHostname('0.0.0.0'), true);
  assert.equal(isLocalHostname('::1'), true);
  assert.equal(isLocalHostname('eduparent-latest4564564.vercel.app'), false);
});

test('activates Clarity only in production on non-local hostnames unless explicitly enabled', () => {
  assert.equal(
    shouldActivateClarity({
      projectId: DEFAULT_CLARITY_PROJECT_ID,
      isProd: true,
      hostname: 'eduparent-latest4564564.vercel.app',
    }),
    true,
  );
  assert.equal(
    shouldActivateClarity({
      projectId: DEFAULT_CLARITY_PROJECT_ID,
      isProd: false,
      hostname: 'eduparent-latest4564564.vercel.app',
    }),
    false,
  );
  assert.equal(
    shouldActivateClarity({
      projectId: DEFAULT_CLARITY_PROJECT_ID,
      isProd: true,
      hostname: 'localhost',
    }),
    false,
  );
  assert.equal(
    shouldActivateClarity({
      projectId: 'bad!',
      isProd: true,
      hostname: 'eduparent-latest4564564.vercel.app',
    }),
    false,
  );
});

test('sanitizes SPA page paths by stripping query strings and hashes', () => {
  assert.equal(sanitizeClarityPagePath('/pricing/pro?token=secret#top'), '/pricing/pro');
  assert.equal(sanitizeClarityPagePath('app/chats?uid=123'), '/app/chats');
  assert.equal(sanitizeClarityPagePath('//app///help'), '/app/help');
  assert.equal(sanitizeClarityPagePath(''), '/');
});
