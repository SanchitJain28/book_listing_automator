import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  formatVpsTag,
  sanitizeRelativeOutputPath,
  buildTaggedLocalPath,
  stripAnsi,
  manualSearchVpsMiddleware,
} from './manualSearchVps.js';

function makeReq(method, url, body = null, headers = {}) {
  const payload = body === null ? [] : [JSON.stringify(body)];
  const stream = Readable.from(payload);
  stream.method = method;
  stream.url = url;
  stream.headers = {
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    ...headers,
  };
  return stream;
}

function invoke(middleware, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) {
        this.headers[k.toLowerCase()] = v;
      },
      end(chunk = '') {
        resolve({ status: this.statusCode, body: chunk ? JSON.parse(chunk) : null });
      },
    };
    middleware(req, res, () => resolve({ next: true })).catch(reject);
  });
}

test('manualSearchVps helpers validate paths, tag filenames, and strip ANSI codes', () => {
  assert.equal(formatVpsTag('6'), 'VPS-6');
  assert.equal(
    sanitizeRelativeOutputPath('output/google-links/VPS-6-manual-search-queries-input-10.json'),
    'output/google-links/VPS-6-manual-search-queries-input-10.json',
  );
  assert.equal(sanitizeRelativeOutputPath('../etc/passwd'), null);
  assert.equal(sanitizeRelativeOutputPath('output/other/file.json'), null);
  assert.equal(
    buildTaggedLocalPath('output/google-links/manual-search-queries-input-10.json', 'VPS-6'),
    'output/google-links/VPS-6-manual-search-queries-input-10.json',
  );
  assert.equal(
    buildTaggedLocalPath('output/google-links/VPS-6-manual-search-queries-input-10.json', 'VPS-6'),
    'output/google-links/VPS-6-manual-search-queries-input-10.json',
  );
  assert.equal(
    stripAnsi('\x1b[1m[1/10] Processing ISBN\x1b[0m\n\x1b[1G\x1b[36m✶\x1b[0m Searching...\x1b[1G\x1b[2K\x1b[32m✔\x1b[0m Done'),
    '[1/10] Processing ISBN\n✔ Done',
  );
});

test('manualSearchVpsMiddleware lists servers, syncs VPS-6 output locally, and serves stripped live logs', async () => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ms-vps-'));
  try {
    const sampleJsonl =
      JSON.stringify({
        vps_tag: 'VPS-6',
        searched_isbn: '9780415133449',
        links: ['https://www.amazon.in/dp/0415133449?language=en_IN'],
        blocked_links: [{ rank: 1, domain: 'booksrun.com', url: 'https://booksrun.com' }],
      }) + '\n';

    const mw = manualSearchVpsMiddleware(tmpRoot, {
      loadServers: async () => [{ id: '6', name: 'VPS 6', ip: '10.0.0.6', password: 'secret' }],
      execRemote: async (_server, cmd) => {
        if (cmd.includes('status')) {
          return {
            code: 0,
            stderr: '',
            stdout: JSON.stringify({
              ok: true,
              server: '6',
              tag: 'VPS-6',
              running: true,
              tmuxSession: 'google-links-vps-6',
              pids: [1234],
              cmdline: 'node scrapers/google-links/google-links-isbn.js manual-search-queries/input-10.txt --vps-tag VPS-6',
              files: [
                {
                  path: 'output/google-links/VPS-6-manual-search-queries-input-10.json',
                  name: 'VPS-6-manual-search-queries-input-10.json',
                  size: sampleJsonl.length,
                  mtime: Date.now(),
                  lineCount: 1,
                  matchesTag: true,
                },
              ],
            }),
          };
        }
        if (cmd.includes('logs')) {
          return {
            code: 0,
            stderr: '',
            stdout: JSON.stringify({
              ok: true,
              server: '6',
              tag: 'VPS-6',
              running: true,
              tmuxSession: 'google-links-vps-6',
              logSource: 'logs/google-links-VPS-6.log',
              logs: '\x1b[1m[1/4498] Processing ISBN: 9780415133449\x1b[0m\nFound 1 link(s)',
              latestOutput: {
                path: 'output/google-links/VPS-6-manual-search-queries-input-10.json',
                lineCount: 1,
              },
            }),
          };
        }
        // sync-output file read
        return { code: 0, stderr: '', stdout: sampleJsonl };
      },
    });

    // 1. List servers
    const serversRes = await invoke(mw, makeReq('GET', '/api/manual-search/vps/servers'));
    assert.equal(serversRes.status, 200);
    assert.deepEqual(serversRes.body.servers, [{ id: '6', name: 'VPS 6', tag: 'VPS-6' }]);

    // 2. Sync VPS-6 output -> saves local tagged mirror and returns content
    const syncRes = await invoke(
      mw,
      makeReq('POST', '/api/manual-search/vps/sync-output', { server: '6' }),
    );
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.body.tag, 'VPS-6');
    assert.equal(
      syncRes.body.localPath,
      'output/google-links/VPS-6-manual-search-queries-input-10.json',
    );
    assert.equal(syncRes.body.content, sampleJsonl);

    const saved = await fs.readFile(
      path.join(tmpRoot, 'output/google-links/VPS-6-manual-search-queries-input-10.json'),
      'utf8',
    );
    assert.equal(saved, sampleJsonl);

    // 3. Live logs strip ANSI codes cleanly
    const logsRes = await invoke(mw, makeReq('GET', '/api/manual-search/vps/logs?server=6&lines=100'));
    assert.equal(logsRes.status, 200);
    assert.equal(logsRes.body.running, true);
    assert.equal(logsRes.body.logs, '[1/4498] Processing ISBN: 9780415133449\nFound 1 link(s)');

    // 4. Cross-site rejected
    const forbidden = await invoke(
      mw,
      makeReq('GET', '/api/manual-search/vps/servers', null, { 'sec-fetch-site': 'cross-site' }),
    );
    assert.equal(forbidden.status, 403);
  } finally {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
});
