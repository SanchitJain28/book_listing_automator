import fs from 'node:fs/promises';
import path from 'node:path';
import { getConnectionPool } from './vpsConnectionPool.js';
import { serversFromInfo } from './vpsManager.js';

const REMOTE_ROOT = '/root/book_listing_automator';
const LOCAL_OUTPUT_DIR = path.join('output', 'google-links');
const MAX_SYNC_BYTES = 50 * 1024 * 1024; // 50 MB

export function formatVpsTag(serverId) {
  return `VPS-${String(serverId).trim()}`;
}

export function sanitizeRelativeOutputPath(remotePath) {
  if (!remotePath || typeof remotePath !== 'string') return null;
  const cleaned = remotePath.trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('\\') || cleaned.includes('\0')) return null;
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.some(p => p === '.' || p === '..' || p.startsWith('.'))) return null;
  if (!cleaned.startsWith('output/google-links/')) return null;
  if (!/\.(?:json|jsonl|ndjson)$/i.test(cleaned)) return null;
  return cleaned;
}

export function buildTaggedLocalPath(remotePath, vpsTag) {
  const base = path.basename(remotePath);
  const prefix = `${vpsTag}-`;
  const taggedName = base.startsWith(prefix) ? base : `${prefix}${base}`;
  return path.join(LOCAL_OUTPUT_DIR, taggedName);
}

export function stripAnsi(text) {
  if (!text) return '';
  return String(text)
    // Treat cursor-to-column-1 / clear-line escapes from readline spinners as carriage returns
    .replace(/\x1b\[(?:0?1?G|2?K)/g, '\r')
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, '')
    .replace(/\r+(?=\n)/g, '')
    .replace(/[^\n]*\r/g, '')
    // Collapse repeated non-TTY spinner frames written when piped to tee
    .replace(/(?:[✶✸✹✺✷]\s+Searching Google for ISBN:\s*[0-9Xx-]+\.\.\.)+(?=[✔✖⚠ℹ])/g, '')
    .replace(/(?:[✶✸✹✺✷]\s+Searching Google for ISBN:\s*[0-9Xx-]+\.\.\.)+([✶✸✹✺✷]\s+Searching Google for ISBN:\s*[0-9Xx-]+\.\.\.)/g, '$1');
}

const REMOTE_STATUS_AND_LOGS_PY = `
import json, os, subprocess, sys
from pathlib import Path

ROOT = Path(${JSON.stringify(REMOTE_ROOT)})
OUT_DIR = ROOT / 'output' / 'google-links'
LOG_DIR = ROOT / 'logs'

payload = json.loads(sys.argv[1])
mode = payload.get('mode', 'status')
server_id = str(payload.get('server', ''))
vps_tag = f'VPS-{server_id}'
session_name = f'google-links-vps-{server_id}'
log_file = LOG_DIR / f'google-links-{vps_tag}.log'

def run_cmd(*args):
    p = subprocess.run(args, capture_output=True, text=True, timeout=10)
    return p.returncode, p.stdout, p.stderr

def list_output_files():
    files = []
    if OUT_DIR.exists():
        for p in OUT_DIR.rglob('*'):
            if not p.is_file():
                continue
            if not p.name.lower().endswith(('.json', '.jsonl', '.ndjson')) or p.name.endswith('.report.json'):
                continue
            try:
                st = p.stat()
                rel = p.relative_to(ROOT).as_posix()
                with p.open('rb') as f:
                    line_count = sum(1 for line in f if line.strip())
                files.append({
                    'path': rel,
                    'name': p.name,
                    'size': st.st_size,
                    'mtime': int(st.st_mtime * 1000),
                    'lineCount': line_count,
                    'matchesTag': p.name.startswith(vps_tag + '-') or vps_tag.lower() in p.name.lower(),
                })
            except OSError:
                continue
    files.sort(key=lambda item: (0 if item['matchesTag'] else 1, -item['mtime']))
    return files

def detect_running():
    rc, out, _ = run_cmd('tmux', 'has-session', '-t', session_name)
    has_tmux = rc == 0
    rc_p, out_p, _ = run_cmd('pgrep', '-af', 'google-links-isbn.js')
    pids = []
    cmdlines = []
    if rc_p == 0:
        for line in out_p.splitlines():
            parts = line.strip().split(None, 1)
            if parts and parts[0].isdigit():
                pids.append(int(parts[0]))
                cmdlines.append(parts[1] if len(parts) > 1 else '')
    return {
        'running': len(pids) > 0,
        'tmuxSession': session_name if has_tmux else None,
        'pids': pids,
        'cmdline': cmdlines[0] if cmdlines else None,
    }

def tail_logs(max_lines=250):
    source = 'none'
    text = ''
    updated_at = None
    if log_file.exists():
        try:
            st = log_file.stat()
            updated_at = int(st.st_mtime * 1000)
            size = st.st_size
            read_size = min(size, 256 * 1024)
            with log_file.open('rb') as f:
                if size > read_size:
                    f.seek(size - read_size)
                raw = f.read(read_size).decode('utf-8', errors='replace')
            lines = raw.splitlines()
            text = '\\n'.join(lines[-max_lines:])
            source = str(log_file.relative_to(ROOT))
        except OSError:
            pass
    if not text:
        rc, out, _ = run_cmd('tmux', 'capture-pane', '-p', '-t', session_name, '-S', f'-{max_lines}')
        if rc == 0 and out.strip():
            text = out
            source = f'tmux:{session_name}'
    return {'source': source, 'text': text, 'updatedAt': updated_at}

if mode == 'status':
    files = list_output_files()
    proc = detect_running()
    print(json.dumps({
        'ok': True,
        'server': server_id,
        'tag': vps_tag,
        'running': proc['running'],
        'tmuxSession': proc['tmuxSession'],
        'pids': proc['pids'],
        'cmdline': proc['cmdline'],
        'files': files,
        'logPath': str(log_file.relative_to(ROOT)) if log_file.exists() else None,
    }))
elif mode == 'logs':
    max_lines = min(max(int(payload.get('lines', 250)), 20), 1000)
    files = list_output_files()
    proc = detect_running()
    logs = tail_logs(max_lines)
    latest = files[0] if files else None
    print(json.dumps({
        'ok': True,
        'server': server_id,
        'tag': vps_tag,
        'running': proc['running'],
        'tmuxSession': proc['tmuxSession'],
        'cmdline': proc['cmdline'],
        'logSource': logs['source'],
        'logUpdatedAt': logs['updatedAt'],
        'logs': logs['text'],
        'latestOutput': latest,
    }))
else:
    print(json.dumps({'ok': False, 'error': 'Unknown mode'}))
`;

async function readJsonBody(req, maxBytes = 16 * 1024) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) {
      throw Object.assign(new Error('Request body too large.'), { status: 413 });
    }
  }
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('Invalid JSON payload.'), { status: 400 });
  }
}

export function manualSearchVpsMiddleware(
  root,
  {
    execRemote = (server, cmd, input, opts) => getConnectionPool().exec(server, cmd, input, opts),
    loadServers = async () => serversFromInfo(await fs.readFile(path.join(root, 'VPSInfo.md'), 'utf8')),
  } = {},
) {
  return async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/manual-search/vps/')) return next();

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    try {
      const host = req.headers.host || '';
      if (
        !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host) ||
        req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin && req.headers.origin !== `http://${host}`)
      ) {
        throw Object.assign(
          new Error('Manual search VPS sync is available only from this local dashboard.'),
          { status: 403 },
        );
      }

      const servers = await loadServers();
      const action = url.pathname.slice('/api/manual-search/vps/'.length);

      if (req.method === 'GET' && action === 'servers') {
        return res.end(
          JSON.stringify({
            servers: servers.map(({ id, name }) => ({
              id,
              name,
              tag: formatVpsTag(id),
            })),
          }),
        );
      }

      const resolveServer = serverId => {
        const target = servers.find(s => s.id === String(serverId || ''));
        if (!target) {
          throw Object.assign(new Error(`VPS ${serverId || '?'} is not configured in VPSInfo.md.`), {
            status: 400,
          });
        }
        return target;
      };

      if (req.method === 'GET' && action === 'status') {
        const server = resolveServer(url.searchParams.get('server'));
        const arg = JSON.stringify({ mode: 'status', server: server.id });
        const { stdout, code } = await execRemote(
          server,
          `python3 - ${JSON.stringify(arg)}`,
          REMOTE_STATUS_AND_LOGS_PY,
          { timeout: 25000 },
        );
        let data;
        try {
          data = JSON.parse(stdout);
        } catch {
          throw new Error(`VPS ${server.id} returned an invalid status response (exit ${code}).`);
        }
        if (!data.ok) throw new Error(data.error || 'Could not query VPS status.');
        return res.end(JSON.stringify(data));
      }

      if (req.method === 'GET' && action === 'logs') {
        const server = resolveServer(url.searchParams.get('server'));
        const lines = parseInt(url.searchParams.get('lines') || '250', 10);
        const arg = JSON.stringify({
          mode: 'logs',
          server: server.id,
          lines: Number.isFinite(lines) ? lines : 250,
        });
        const { stdout, code } = await execRemote(
          server,
          `python3 - ${JSON.stringify(arg)}`,
          REMOTE_STATUS_AND_LOGS_PY,
          { timeout: 25000 },
        );
        let data;
        try {
          data = JSON.parse(stdout);
        } catch {
          throw new Error(`VPS ${server.id} returned an invalid logs response (exit ${code}).`);
        }
        if (!data.ok) throw new Error(data.error || 'Could not read VPS logs.');
        data.logs = stripAnsi(data.logs || '');
        return res.end(JSON.stringify(data));
      }

      if (req.method === 'POST' && action === 'sync-output') {
        const body = await readJsonBody(req);
        const server = resolveServer(body.server);
        const vpsTag = formatVpsTag(server.id);

        let remotePath = body.remotePath ? sanitizeRelativeOutputPath(body.remotePath) : null;
        if (body.remotePath && !remotePath) {
          throw Object.assign(new Error('Invalid remote output file path.'), { status: 400 });
        }

        // If no explicit remotePath passed, discover the latest output/google-links file on the VPS
        if (!remotePath) {
          const arg = JSON.stringify({ mode: 'status', server: server.id });
          const { stdout } = await execRemote(
            server,
            `python3 - ${JSON.stringify(arg)}`,
            REMOTE_STATUS_AND_LOGS_PY,
            { timeout: 25000 },
          );
          let statusData;
          try {
            statusData = JSON.parse(stdout);
          } catch {
            throw new Error(`VPS ${server.id} returned an invalid file list.`);
          }
          const files = statusData?.files || [];
          if (!files.length) {
            throw Object.assign(
              new Error(`No google-links output files found on ${server.name} yet.`),
              { status: 404 },
            );
          }
          remotePath = sanitizeRelativeOutputPath(files[0].path);
        }

        const remoteAbs = `${REMOTE_ROOT}/${remotePath}`;
        const readPy = `
import sys
from pathlib import Path
p = Path(${JSON.stringify(remoteAbs)})
if not p.is_file():
    sys.stderr.write('Remote output file not found.')
    sys.exit(2)
sys.stdout.write(p.read_text(encoding='utf-8', errors='replace'))
`;
        const { stdout: content, stderr, code } = await execRemote(
          server,
          'python3 -',
          readPy,
          { timeout: 60000, maxBytes: MAX_SYNC_BYTES },
        );
        if (code !== 0) {
          throw Object.assign(
            new Error(stderr?.trim() || `Could not read ${remotePath} from ${server.name}.`),
            { status: code === 2 ? 404 : 502 },
          );
        }

        const localRelPath = buildTaggedLocalPath(remotePath, vpsTag);
        const localAbsPath = path.join(root, localRelPath);
        await fs.mkdir(path.dirname(localAbsPath), { recursive: true });
        const tmpPath = `${localAbsPath}.${process.pid}.${Date.now()}.tmp`;
        await fs.writeFile(tmpPath, content, 'utf8');
        await fs.rename(tmpPath, localAbsPath);

        const size = Buffer.byteLength(content, 'utf8');
        const lineCount = content.split('\n').filter(l => l.trim()).length;

        return res.end(
          JSON.stringify({
            ok: true,
            server: server.id,
            serverName: server.name,
            tag: vpsTag,
            remotePath,
            localPath: localRelPath.replace(/\\/g, '/'),
            name: path.basename(localRelPath),
            size,
            lineCount,
            syncedAt: new Date().toISOString(),
            content,
          }),
        );
      }

      throw Object.assign(new Error('Unsupported Manual Search VPS endpoint.'), { status: 404 });
    } catch (error) {
      res.statusCode = error.status || 500;
      res.end(JSON.stringify({ error: error.message || 'VPS request failed.' }));
    }
  };
}

export function manualSearchVpsPlugin(root) {
  const middleware = manualSearchVpsMiddleware(root);
  return {
    name: 'manual-search-vps',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
