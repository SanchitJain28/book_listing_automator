#!/usr/bin/env python3
"""
Autonomous sequential runner & auto-retrier for multiple Amazon India ISBN rounds across target VPSs.

Usage:
  python3 -u scripts/auto-chain-amazon-rounds.py \
    --inputs input-data/amazon-india/isbns/2026-11-27/round-1/input.txt input-data/amazon-india/isbns/2026-11-27/round-2/input.txt \
    --vps 4,7-23,25 --state output/amazon-india/isbns/2026-11-27/chain-state.json --watch --interval 45
"""

import argparse
import base64
import collections
import concurrent.futures
import datetime
import fcntl
import glob
import json
import os
import re
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_vps_spec(spec: str):
    vids = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = map(int, part.split("-"))
            vids.extend(range(a, b + 1))
        else:
            vids.append(int(part))
    return vids


def load_vps_creds():
    text = (ROOT / "VPSInfo.md").read_text()
    return {
        int(m.group(1)): (m.group(2), m.group(3))
        for m in re.finditer(r"## VPS (\d+)\s+- IP\s*:\s*(\S+)\s+- PASSWORD\s*:\s*(\S+)", text)
    }


def ssh_run(ip, pw, remote_cmd, timeout=30, retries=3):
    last_err = ""
    for attempt in range(retries):
        try:
            p = subprocess.run(
                [
                    "sshpass", "-p", pw, "ssh",
                    "-o", "StrictHostKeyChecking=no",
                    "-o", "ConnectTimeout=10",
                    "-o", "ServerAliveInterval=5",
                    "-o", "ServerAliveCountMax=2",
                    f"root@{ip}", remote_cmd,
                ],
                capture_output=True, text=True, timeout=timeout,
            )
            if p.returncode == 0:
                return True, p.stdout.strip()
            last_err = (p.stderr or p.stdout or f"rc={p.returncode}").strip()
        except subprocess.TimeoutExpired:
            last_err = f"SSH timeout after {timeout}s"
        time.sleep(1.2 * (attempt + 1))
    return False, last_err


def scp_pull(ip, pw, remote_path, local_path: Path, timeout=30):
    local_path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(2):
        try:
            p = subprocess.run(
                [
                    "sshpass", "-p", pw, "ssh",
                    "-o", "StrictHostKeyChecking=no",
                    "-o", "ConnectTimeout=10",
                    "-o", "ServerAliveInterval=5",
                    "-o", "ServerAliveCountMax=2",
                    f"root@{ip}", f"cd ~/book_listing_automator && cat '{remote_path}' 2>/dev/null || true",
                ],
                capture_output=True, timeout=timeout,
            )
            if p.returncode == 0:
                if p.stdout:
                    local_path.write_bytes(p.stdout)
                return True
        except subprocess.TimeoutExpired:
            pass
        time.sleep(1.0)
    return False


def is_error_or_blocked(r: dict):
    return (
        r.get("title") == "Error"
        or bool(r.get("error"))
        or r.get("error_code") == "blocked"
    )


def round_tag_for(inp_path: Path):
    rel_dir = inp_path.relative_to(ROOT / "input-data/amazon-india/isbns").parent
    return str(rel_dir).replace("/", "-")


def launch_wave(creds, vids, inp_path: Path, isbns: list, sess_name: str, sub_folder: str):
    chunk_dir = inp_path.parent / sub_folder
    chunk_dir.mkdir(parents=True, exist_ok=True)
    for old in chunk_dir.glob("chunk-vps*.txt"):
        old.unlink()

    use_vids = vids[: len(isbns)]
    n, k = len(isbns), len(use_vids)
    base, rem = divmod(n, k)
    idx = 0
    chunks = {}
    for i, vid in enumerate(use_vids):
        sz = base + (1 if i < rem else 0)
        part = isbns[idx : idx + sz]
        idx += sz
        cf = chunk_dir / f"chunk-vps{vid}.txt"
        cf.write_text("\n".join(part) + "\n")
        chunks[vid] = cf
    assert idx == n

    rel_chunk_dir = chunk_dir.relative_to(ROOT)
    rel_out_dir = Path("output") / inp_path.relative_to(ROOT / "input-data").parent / sub_folder
    log_prefix = f"amazon_{round_tag_for(inp_path).replace('-', '_')}_{sub_folder.replace('-', '_')}"

    def deploy(vid):
        ip, pw = creds[vid]
        b64 = base64.b64encode(chunks[vid].read_bytes()).decode()
        rel_chunk = str(rel_chunk_dir / f"chunk-vps{vid}.txt")
        rel_out = str(rel_out_dir / f"chunk-vps{vid}.json")
        cmd = f"""
set -e
cd ~/book_listing_automator
mkdir -p "{rel_chunk_dir}" "{rel_out_dir}" logs
echo '{b64}' | base64 -d > "{rel_chunk}"
LINES=$(wc -l < "{rel_chunk}")
tmux kill-session -t "{sess_name}" 2>/dev/null || true
rm -f "{rel_out}" "{rel_out}.pause.json"
tmux new-session -d -s "{sess_name}" "cd ~/book_listing_automator && bash scripts/run-amazon-india-headed.sh '{rel_chunk}' > 'logs/{log_prefix}_vps{vid}.log' 2>&1"
sleep 1
SESS=$(tmux list-sessions -F '#{{session_name}}' 2>/dev/null | grep -E '^{sess_name}$' || echo MISSING)
echo "LINES=$LINES SESS=$SESS"
"""
        ok, out = ssh_run(ip, pw, cmd, timeout=30)
        return vid, ok, out

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        return sorted(ex.map(deploy, use_vids))


def inspect_and_pull_wave(creds, vids, inp_path: Path, sess_name: str, sub_folder: str):
    rel_out_dir = Path("output") / inp_path.relative_to(ROOT / "input-data").parent / sub_folder
    local_out_dir = ROOT / rel_out_dir
    local_out_dir.mkdir(parents=True, exist_ok=True)

    def check_one(vid):
        ip, pw = creds[vid]
        rel_out = str(rel_out_dir / f"chunk-vps{vid}.json")
        cmd = (
            "cd ~/book_listing_automator && "
            f"SESS=$(tmux list-sessions -F '#{{session_name}}' 2>/dev/null | grep -E '^{sess_name}$' || true); "
            f"PAUSED=$([ -f '{rel_out}.pause.json' ] && echo 1 || echo 0); "
            "echo \"SESS=$SESS PAUSED=$PAUSED\""
        )
        ok, out = ssh_run(ip, pw, cmd, timeout=20)
        if not ok:
            return vid, {"reachable": False, "active": False, "paused": False}
        m_sess = re.search(r"SESS=(\S*)", out)
        m_p = re.search(r"PAUSED=(\d)", out)
        active = bool(m_sess and m_sess.group(1) == sess_name)
        paused = bool(m_p and m_p.group(1) == "1")
        scp_pull(ip, pw, rel_out, local_out_dir / f"chunk-vps{vid}.json")
        return vid, {"reachable": True, "active": active, "paused": paused}

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        return dict(ex.map(check_one, vids))


def collect_round_records(inp_path: Path):
    out_base = ROOT / "output" / inp_path.relative_to(ROOT / "input-data").parent
    files = sorted(glob.glob(str(out_base / "chunks/chunk-vps*.json")))
    for wf in sorted(glob.glob(str(out_base / "retry*/chunk-vps*.json"))):
        files.append(wf)

    records = {}
    for fp in files:
        is_retry = "/retry" in fp
        with open(fp) as f:
            for l in f:
                l = l.strip()
                if not l:
                    continue
                try:
                    r = json.loads(l)
                except ValueError:
                    continue
                isbn = str(r.get("searched_isbn") or "").strip()
                if not isbn:
                    continue
                r_err = is_error_or_blocked(r)
                prev = records.get(isbn)
                if prev is None:
                    records[isbn] = r
                else:
                    p_err = is_error_or_blocked(prev)
                    if (is_retry and not r_err) or (p_err and not r_err):
                        records[isbn] = r
    return records


def merge_round_output(inp_path: Path, isbns: list):
    records = collect_round_records(inp_path)
    out_file = ROOT / "output" / inp_path.relative_to(ROOT / "input-data").parent / "input.json"
    out_file.parent.mkdir(parents=True, exist_ok=True)
    written = errs = matched = in_stock = 0
    with open(out_file, "w") as out:
        for isbn in isbns:
            if isbn in records:
                r = records[isbn]
                out.write(json.dumps(r, ensure_ascii=False) + "\n")
                written += 1
                if is_error_or_blocked(r):
                    errs += 1
                if r.get("isbn_matched") is True:
                    matched += 1
                if r.get("in_stock") is True:
                    in_stock += 1
    return {
        "output_file": str(out_file),
        "rows": written,
        "total": len(isbns),
        "missing": len(isbns) - written,
        "errors": errs,
        "matched": matched,
        "in_stock": in_stock,
    }


def step(round_inputs, target_vids, state_path: Path, max_retries_per_round=3):
    creds = load_vps_creds()
    state = json.loads(state_path.read_text()) if state_path.exists() else {
        "created_at": now_iso(),
        "target_vids": target_vids,
        "current_idx": 0,
        "rounds": {},
        "all_done": False,
    }

    idx = state["current_idx"]
    if idx >= len(round_inputs):
        state["all_done"] = True
        state_path.write_text(json.dumps(state, indent=2) + "\n")
        return True

    inp_path = round_inputs[idx]
    rkey = round_tag_for(inp_path)
    isbns = [l.strip() for l in inp_path.read_text().splitlines() if l.strip()]
    rstate = state["rounds"].setdefault(rkey, {
        "input": str(inp_path),
        "total": len(isbns),
        "wave_idx": 0,
        "paused_vids": [],
        "launched": False,
        "done": False,
    })

    sub_folder = "chunks" if rstate["wave_idx"] == 0 else f"retry-{rstate['wave_idx']}"
    sess_name = f"amazon-{rkey}" + ("" if rstate["wave_idx"] == 0 else f"-r{rstate['wave_idx']}")

    if not rstate["launched"]:
        print(f"[{now_iso()}] Starting {rkey} ({len(isbns)} ISBNs) across {len(target_vids)} VPSs: {target_vids}")
        launched = launch_wave(creds, target_vids, inp_path, isbns, sess_name, sub_folder)
        print(f"[{now_iso()}] Launch results ({sess_name}): {launched}")
        rstate["launched"] = True
        rstate["started_at"] = now_iso()
        state["last_checked_at"] = now_iso()
        state_path.write_text(json.dumps(state, indent=2) + "\n")
        return False

    status = inspect_and_pull_wave(creds, target_vids, inp_path, sess_name, sub_folder)
    reachable_cnt = sum(1 for v in status.values() if v["reachable"])
    active_vids = sorted(v for v, info in status.items() if info["active"])
    paused_now = sorted(v for v, info in status.items() if info["paused"])
    for v in paused_now:
        if v not in rstate["paused_vids"]:
            rstate["paused_vids"].append(v)

    records = collect_round_records(inp_path)
    need_retry = [i for i in isbns if (i not in records) or is_error_or_blocked(records[i])]
    valid_cnt = len(isbns) - len(need_retry)

    print(
        f"[{now_iso()}] [{rkey} {sub_folder}] valid={valid_cnt}/{len(isbns)} "
        f"remaining={len(need_retry)} active={active_vids} paused={rstate['paused_vids']}"
    )

    if active_vids or reachable_cnt < max(1, int(len(target_vids) * 0.7)):
        rstate["summary"] = merge_round_output(inp_path, isbns)
        state["last_checked_at"] = now_iso()
        state_path.write_text(json.dumps(state, indent=2) + "\n")
        return False

    # Current wave exited across all reachable VPSs! Check if any missing/error ISBNs need retry
    if need_retry and rstate["wave_idx"] < max_retries_per_round:
        clean_vids = [v for v in target_vids if v not in rstate["paused_vids"] and status.get(v, {}).get("reachable")]
        if not clean_vids:
            clean_vids = [v for v in target_vids if status.get(v, {}).get("reachable")]
        rstate["wave_idx"] += 1
        next_sub = f"retry-{rstate['wave_idx']}"
        next_sess = f"amazon-{rkey}-r{rstate['wave_idx']}"
        print(f"[{now_iso()}] [{rkey}] Launching {next_sub} for {len(need_retry)} remaining/error ISBNs on {len(clean_vids)} clean VPSs: {clean_vids}")
        launched = launch_wave(creds, clean_vids, inp_path, need_retry, next_sess, next_sub)
        print(f"[{now_iso()}] Retry launch results: {launched}")
        state["last_checked_at"] = now_iso()
        state_path.write_text(json.dumps(state, indent=2) + "\n")
        return False

    # Round complete (either 0 remaining or max retries reached) -> finalize and advance immediately!
    summary = merge_round_output(inp_path, isbns)
    rstate["summary"] = summary
    rstate["done"] = True
    rstate["finished_at"] = now_iso()
    print(f"[{now_iso()}] [{rkey}] COMPLETED: {summary}")
    state["current_idx"] += 1
    if state["current_idx"] >= len(round_inputs):
        state["all_done"] = True
        state["last_checked_at"] = now_iso()
        state_path.write_text(json.dumps(state, indent=2) + "\n")
        print(f"[{now_iso()}] ALL ROUNDS COMPLETED!")
        return True

    # Immediately launch the next round on the very same tick!
    state["last_checked_at"] = now_iso()
    state_path.write_text(json.dumps(state, indent=2) + "\n")
    return step(round_inputs, target_vids, state_path, max_retries_per_round)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--inputs", nargs="+", required=True)
    ap.add_argument("--vps", required=True)
    ap.add_argument("--state", required=True)
    ap.add_argument("--watch", action="store_true")
    ap.add_argument("--interval", type=int, default=45)
    ap.add_argument("--max-retries", type=int, default=3)
    args = ap.parse_args()

    target_vids = parse_vps_spec(args.vps)
    round_inputs = [
        Path(p) if Path(p).is_absolute() else (ROOT / p).resolve()
        for p in args.inputs
    ]
    state_path = Path(args.state) if Path(args.state).is_absolute() else (ROOT / args.state).resolve()
    state_path.parent.mkdir(parents=True, exist_ok=True)

    lock_fp = open(state_path.with_suffix(".lock"), "w")
    try:
        fcntl.flock(lock_fp, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        raise SystemExit(f"Another instance already holds {state_path.with_suffix('.lock')}")
    lock_fp.write(str(os.getpid()) + "\n")
    lock_fp.flush()

    while True:
        try:
            done = step(round_inputs, target_vids, state_path, args.max_retries)
        except Exception as exc:
            if not args.watch:
                raise
            print(f"[{now_iso()}] Transient error (retrying in {args.interval}s): {exc}")
            time.sleep(args.interval)
            continue
        if not args.watch or done:
            break
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
