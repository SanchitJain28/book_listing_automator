import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  normalizeDomainInput,
  manualSearchBlockedMiddleware,
} from './manualSearchBlocked.js';

function makeReq(method, url, body = null, headers = {}) {
  const payload = body === null ? [] : [JSON.stringify(body)];
  const stream = Readable.from(payload);
  stream.method = method;
  stream.url = url;
  stream.headers = { host: '127.0.0.1:5173', origin: 'http://127.0.0.1:5173', ...headers };
  return stream;
}

function invoke(middleware, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(chunk = '') {
        resolve({ status: this.statusCode, body: chunk ? JSON.parse(chunk) : null });
      },
    };
    middleware(req, res, () => resolve({ next: true })).catch(reject);
  });
}

test('normalizeDomainInput extracts clean base domains from URLs and raw hosts', () => {
  assert.equal(normalizeDomainInput('https://www.exlibris.ch/de/buecher-buch/123'), 'exlibris.ch');
  assert.equal(normalizeDomainInput('http://luenebuch.de/shop/item/123'), 'luenebuch.de');
  assert.equal(normalizeDomainInput('WWW.Example.CO.UK'), 'example.co.uk');
  assert.equal(normalizeDomainInput('annas-archive.'), 'annas-archive.');
  assert.equal(normalizeDomainInput('not a domain'), null);
});

test('manualSearchBlockedMiddleware reads, adds, and unblocks domains in urlFilter.js', async () => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ms-blocked-'));
  try {
    const filterDir = path.join(tmpRoot, 'scrapers', 'google-links');
    await fs.mkdir(filterDir, { recursive: true });
    const filterPath = path.join(filterDir, 'urlFilter.js');
    await fs.writeFile(filterPath, `const SYSTEM_IGNORED_DOMAINS = ["google.com"];
// BEGIN_BLOCKED_DOMAINS
const BLOCKED_DOMAINS = [
  "booksrun.com",
  "waterstones.com",
];
// END_BLOCKED_DOMAINS
module.exports = { BLOCKED_DOMAINS };
`, 'utf8');

    const mw = manualSearchBlockedMiddleware(tmpRoot);

    // 1. GET initial list
    const initial = await invoke(mw, makeReq('GET', '/api/manual-search/blocked'));
    assert.equal(initial.status, 200);
    assert.deepEqual(initial.body.blockedDomains, ['booksrun.com', 'waterstones.com']);
    assert.deepEqual(initial.body.systemDomains, ['google.com']);

    // 2. POST add full URL -> stores clean base domain
    const added = await invoke(
      mw,
      makeReq('POST', '/api/manual-search/blocked', {
        action: 'add',
        urlOrDomain: 'https://www.exlibris.ch/de/buecher-buch/id/9783825340827',
      }),
    );
    assert.equal(added.status, 200);
    assert.equal(added.body.domain, 'exlibris.ch');
    assert.deepEqual(added.body.blockedDomains, ['booksrun.com', 'exlibris.ch', 'waterstones.com']);

    // 3. POST remove -> unblocks domain
    const removed = await invoke(
      mw,
      makeReq('POST', '/api/manual-search/blocked', {
        action: 'remove',
        domain: 'booksrun.com',
      }),
    );
    assert.equal(removed.status, 200);
    assert.equal(removed.body.removed, true);
    assert.deepEqual(removed.body.blockedDomains, ['exlibris.ch', 'waterstones.com']);

    // 4. POST batch add and batch remove
    const batchAdded = await invoke(
      mw,
      makeReq('POST', '/api/manual-search/blocked', {
        action: 'add',
        domains: ['https://www.alpha.com/book', 'beta.org', 'exlibris.ch'],
      }),
    );
    assert.equal(batchAdded.status, 200);
    assert.deepEqual(batchAdded.body.added, ['alpha.com', 'beta.org']);
    assert.deepEqual(batchAdded.body.alreadyBlocked, ['exlibris.ch']);
    assert.deepEqual(batchAdded.body.blockedDomains, ['alpha.com', 'beta.org', 'exlibris.ch', 'waterstones.com']);

    const batchRemoved = await invoke(
      mw,
      makeReq('POST', '/api/manual-search/blocked', {
        action: 'remove',
        domains: ['alpha.com', 'beta.org'],
      }),
    );
    assert.equal(batchRemoved.status, 200);
    assert.deepEqual(batchRemoved.body.removed, ['alpha.com', 'beta.org']);
    assert.deepEqual(batchRemoved.body.blockedDomains, ['exlibris.ch', 'waterstones.com']);

    // 5. Verify persisted file is still valid JS with expected contents
    const persisted = await fs.readFile(filterPath, 'utf8');
    assert.match(persisted, /"exlibris\.ch"/);
    assert.doesNotMatch(persisted, /"booksrun\.com"/);

    // 6. Cross-site request is rejected
    const forbidden = await invoke(
      mw,
      makeReq('POST', '/api/manual-search/blocked', { action: 'add', urlOrDomain: 'evil.com' }, {
        'sec-fetch-site': 'cross-site',
      }),
    );
    assert.equal(forbidden.status, 403);
  } finally {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
});
