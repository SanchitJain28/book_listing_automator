#!/usr/bin/env python3
"""
Split an Amazon India ISBN file across eligible VPSs and launch headed Chrome scrapers in tmux.
"""

import argparse
import base64
import concurrent.futures
import datetime
import os
import re
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_vps_creds(vps_info_path: Path):
    text = vps_info_path.read_text()
    creds = {}
    for m in re.finditer(r"## VPS (\d+)\s+- IP\s*:\s*(\S+)\s+- PASSWORD\s*:\s*(\S+)", text):
        creds[int(m.group(1))] = (m.group(2), m.group(3))
    return creds


def ssh_run(ip, pw, remote_cmd, timeout=30, retries=3):
    last_err = ""
    for attempt in range(retries):
        p = subprocess.run(
            [
                "sshpass", "-p", pw, "ssh",
                "-o", "StrictHostKeyChecking=no",
                "-o", "ConnectTimeout=10",
                f"root@{ip}", remote_cmd,
            ],
            capture_output=True, text=True, timeout=timeout,
        )
        if p.returncode == 0:
            return True, p.stdout.strip()
        last_err = (p.stderr or p.stdout or f"rc={p.returncode}").strip()
        time.sleep(1.2 * (attempt + 1))
    return False, last_err


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, help="Relative or absolute path to input.txt")
    ap.add_argument("--vps", default="3-25", help="Comma/range list of VPS IDs, e.g. 3-25")
    ap.add_argument("--session", default=None, help="Override tmux session name")
    args = ap.parse_args()

    inp_path = Path(args.input)
    if not inp_path.is_absolute():
        inp_path = (ROOT / inp_path).resolve()
    rel_inp = inp_path.relative_to(ROOT)
    date_tag = inp_path.parent.name
    sess_name = args.session or f"amazon-{date_tag}"
    log_tag = date_tag.replace("-", "")

    target_vids = []
    for part in args.vps.split(","):
        if "-" in part:
            a, b = map(int, part.split("-"))
            target_vids.extend(range(a, b + 1))
        else:
            target_vids.append(int(part))

    creds = load_vps_creds(ROOT / "VPSInfo.md")
    isbns = [l.strip() for l in inp_path.read_text().splitlines() if l.strip()]
    if not isbns:
        raise SystemExit(f"Input is empty: {inp_path}")

    # Pre-check each target VPS for headed chrome/xvfb readiness and idle status
    def check_vps(vid):
        ip, pw = creds[vid]
        ok, out = ssh_run(
            ip, pw,
            "cd ~/book_listing_automator && bash scripts/run-amazon-india-headed.sh --check && echo READY_OK",
            timeout=20,
        )
        return vid, ok and "READY_OK" in out, out

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        checks = sorted(ex.map(check_vps, target_vids))

    ready_vids = [vid for vid, ok, _ in checks if ok]
    skipped = [(vid, msg) for vid, ok, msg in checks if not ok]
    print(f"[{datetime.datetime.now().isoformat(timespec='seconds')}] Launching {inp_path} ({len(isbns)} ISBNs) | ready={ready_vids} skipped={skipped}")
    if not ready_vids:
        raise SystemExit("No ready VPSs available for Amazon India launch.")

    chunk_dir = inp_path.parent / "chunks"
    chunk_dir.mkdir(parents=True, exist_ok=True)
    for old in chunk_dir.glob("chunk-vps*.txt"):
        old.unlink()

    n, k = len(isbns), len(ready_vids)
    base, rem = divmod(n, k)
    idx = 0
    chunks = {}
    for i, vid in enumerate(ready_vids):
        sz = base + (1 if i < rem else 0)
        part = isbns[idx : idx + sz]
        idx += sz
        cf = chunk_dir / f"chunk-vps{vid}.txt"
        cf.write_text("\n".join(part) + "\n")
        chunks[vid] = cf
    assert idx == n

    rel_chunk_dir = rel_inp.parent / "chunks"
    rel_out_dir = Path("output") / rel_inp.relative_to("input-data").parent / "chunks"

    def deploy_start(vid):
        ip, pw = creds[vid]
        raw = chunks[vid].read_bytes()
        b64 = base64.b64encode(raw).decode()
        rel_chunk = str(rel_chunk_dir / f"chunk-vps{vid}.txt")
        remote_cmd = f"""
set -e
cd ~/book_listing_automator
mkdir -p "{rel_chunk_dir}" "{rel_out_dir}" logs
echo '{b64}' | base64 -d > "{rel_chunk}"
LINES=$(wc -l < "{rel_chunk}")
tmux kill-session -t "{sess_name}" 2>/dev/null || true
tmux new-session -d -s "{sess_name}" "cd ~/book_listing_automator && bash scripts/run-amazon-india-headed.sh '{rel_chunk}' > 'logs/amazon_{log_tag}_vps{vid}.log' 2>&1"
sleep 1
SESS=$(tmux list-sessions -F '#{{session_name}}' 2>/dev/null | grep -E '^{sess_name}$' || echo MISSING)
echo "LINES=$LINES SESS=$SESS"
"""
        ok, out = ssh_run(ip, pw, remote_cmd, timeout=30)
        return vid, ok, out

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        for vid, ok, out in sorted(ex.map(deploy_start, ready_vids)):
            print(f"  VPS {vid:2d}: ok={ok} | {out}")


if __name__ == "__main__":
    main()
