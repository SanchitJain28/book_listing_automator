#!/usr/bin/env python3
"""
Autonomous multi-VPS orchestrator for 10-scraper manual-search batches.

Flow for a given --date (e.g. 2026-11-19):
  1. Tracks all active tmux sessions (`shared-<date>` and `retry-<date>-*`) on VPSs in VPSInfo.md.
  2. Pulls completed chunk JSONL outputs (`results.jsonl` / `chunk-vps*.json`) locally.
  3. Detects pending / blocked ISBNs per scraper (especially flipkart, bookchor, atlanticbooks, etc.).
  4. When initial `shared-<date>` runs finish and a scraper still has pending/blocked ISBNs:
     - Finds idle VPSs not blocked for that scraper during the current wave.
     - Probes idle candidates with a live 1-ISBN test to confirm current eligibility.
     - Splits pending/blocked ISBNs evenly across eligible idle VPSs and launches `retry-<date>-<scraper>`.
  5. Once all 10 scrapers reach 100% coverage (or no eligible VPSs remain for any remaining items),
     combines all outputs into `output/manual-search/<date>/<scraper>.json` (`2026-11-13` JSONL format)
     and writes `output/manual-search/<date>/stats.json` + `final-stats.html`.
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
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ALL_PLATFORMS = [
    "abebooks",
    "abebooks-co-uk",
    "atlanticbooks",
    "bestbookmart",
    "bookchor",
    "bookswagon",
    "flipkart",
    "mypustak",
    "ompublication",
    "sapnaonline",
]

OUTPUT_FILENAMES = {
    "abebooks": "abebooks.json",
    "abebooks-co-uk": "abebooks-co-uk.json",
    "atlanticbooks": "atlantic.json",
    "bestbookmart": "bestbookmart.json",
    "bookchor": "bookchor.json",
    "bookswagon": "bookswagon.json",
    "flipkart": "flipkart.json",
    "mypustak": "mypustak.json",
    "ompublication": "ompublication.json",
    "sapnaonline": "sapnaonline.json",
}

# Prioritized retry order when multiple scrapers pause/block
RETRY_PRIORITY = [
    "flipkart",
    "atlanticbooks",
    "bookchor",
    "bookswagon",
    "sapnaonline",
    "mypustak",
    "bestbookmart",
    "abebooks",
    "abebooks-co-uk",
    "ompublication",
]

# Scrapers that benefit from headed Chrome (xvfb-run) vs headless
HEADED_PLATFORMS = {"flipkart", "bookswagon"}
PROBE_ISBN = "9780143442295"


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_vps_creds(vps_info_path: Path):
    text = vps_info_path.read_text()
    creds = {}
    for m in re.finditer(r"## VPS (\d+)\s+- IP\s*:\s*(\S+)\s+- PASSWORD\s*:\s*(\S+)", text):
        creds[int(m.group(1))] = (m.group(2), m.group(3))
    return creds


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


def load_input_isbns(date_str: str):
    inp = ROOT / "input-data/manual-search" / date_str / "input.txt"
    return [line.strip() for line in inp.read_text().splitlines() if line.strip()]


def is_blocked_record(r: dict):
    ss = str(r.get("stock_status") or "")
    ec = str(r.get("error_code") or "")
    err = str(r.get("error") or "")
    return (
        ec == "blocked"
        or ss.lower() == "blocked"
        or bool(re.search(r"blocked|rate.limit|captcha|robot|429", ss + " " + err, re.I))
    )


def classify_record(r: dict):
    ss = str(r.get("stock_status") or "").strip()
    if is_blocked_record(r) or r.get("error") or ss == "Error":
        return "blocked" if is_blocked_record(r) else "error"
    if ss == "ISBN mismatch":
        return "mismatch"
    if ss == "In Stock":
        return "in_stock"
    if ss == "Out of Stock":
        return "out_of_stock"
    if ss in ("Not Found", "Not Listed"):
        return "not_found"
    if ss == "Unknown":
        return "unknown"
    if r.get("found") is False:
        return "not_found"
    if r.get("in_stock") is True:
        return "in_stock"
    if r.get("in_stock") is False:
        return "out_of_stock"
    return "unknown"


def inspect_vps_fleet(creds, target_vids, date_str):
    def check_one(vid):
        ip, pw = creds[vid]
        cmd = (
            "cd ~/book_listing_automator 2>/dev/null || { echo '{}'; exit 0; }; "
            "TMUX=$(tmux list-sessions -F '#{session_name}' 2>/dev/null | tr '\\n' ',' | sed 's/,$//' || true); "
            "HAS_XVFB=$(command -v xvfb-run >/dev/null && [ -x /opt/google/chrome/chrome ] && echo 1 || echo 0); "
            "HAS_SHARED=$([ -f scripts/run-shared-scrapers.js ] && grep -q bestbookmart scripts/run-shared-scrapers.js && echo 1 || echo 0); "
            f"PAUSED=$(find output -path '*manual-search/{date_str}*' -name '*.shared-pause.json' 2>/dev/null | tr '\\n' ','); "
            "echo \"{\\\"vid\\\":$((10#" + str(vid) + ")),\\\"tmux\\\":\\\"$TMUX\\\",\\\"headed\\\":$HAS_XVFB,\\\"shared\\\":$HAS_SHARED,\\\"paused\\\":\\\"$PAUSED\\\"}\""
        )
        ok, out = ssh_run(ip, pw, cmd, timeout=20)
        if not ok or not out.startswith("{"):
            return vid, {"vid": vid, "reachable": False, "err": out}
        data = json.loads(out)
        data["reachable"] = True
        data["sessions"] = [s for s in data.get("tmux", "").split(",") if s]
        data["paused_files"] = [s for s in data.get("paused", "").split(",") if s]
        return vid, data

    res = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for vid, info in ex.map(check_one, target_vids):
            res[vid] = info
    return res


def sync_outputs_from_vps(creds, reachable_vids, date_str):
    def pull_vps(vid):
        ip, pw = creds[vid]
        remote_cmd = (
            f"cd ~/book_listing_automator && "
            f"files=$(find output -path '*manual-search/{date_str}*' \\( -name 'results.jsonl' -o -name 'chunk-vps*.json' -o -name '*.shared-pause.json' \\) 2>/dev/null); "
            f"[ -z \"$files\" ] && exit 0; "
            f"tar -cf - $files 2>/dev/null"
        )
        for attempt in range(2):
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
                    cwd=ROOT, capture_output=True, timeout=60,
                )
                if p.returncode == 0:
                    if p.stdout:
                        ex_proc = subprocess.run(["tar", "-xf", "-"], input=p.stdout, cwd=ROOT, capture_output=True)
                        return vid, ex_proc.returncode == 0, len(p.stdout)
                    return vid, True, 0
            except subprocess.TimeoutExpired:
                pass
            time.sleep(1.0)
        return vid, False, 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        return list(ex.map(pull_vps, reachable_vids))


def collect_platform_records(date_str: str, platform: str):
    """Collect best record per searched_isbn across initial chunks and any auto-retry waves."""
    records = {}
    patterns = [
        str(ROOT / f"output/manual-search/{date_str}/chunks/vps-*/chunk-vps*.json")
        if platform == "abebooks"
        else str(ROOT / f"output/{platform}/manual-search/{date_str}/chunks/vps-*/results.jsonl"),
        str(ROOT / f"output/manual-search/{date_str}/auto-retry/{platform}/wave-*/vps-*/*.json")
        if platform == "abebooks"
        else str(ROOT / f"output/{platform}/manual-search/{date_str}/auto-retry/{platform}/wave-*/vps-*/results.jsonl"),
        str(ROOT / f"output/manual-search/{date_str}/{OUTPUT_FILENAMES[platform]}"),
    ]
    files = []
    for pat in patterns:
        files.extend(sorted(glob.glob(pat)))

    for fp in files:
        with open(fp) as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    r = json.loads(line)
                except ValueError:
                    continue
                isbn = str(r.get("searched_isbn") or r.get("isbn") or "").strip()
                if not isbn:
                    continue
                prev = records.get(isbn)
                r_blk = is_blocked_record(r)
                r_err = bool(r.get("error") or str(r.get("stock_status") or "").strip() == "Error")
                if prev is None:
                    records[isbn] = r
                else:
                    p_blk = is_blocked_record(prev)
                    p_err = bool(prev.get("error") or str(prev.get("stock_status") or "").strip() == "Error")
                    # Upgrade blocked -> anything non-blocked, or error -> valid non-error
                    if (p_blk and not r_blk) or (p_err and not r_err and not r_blk):
                        records[isbn] = r
    return records


def probe_platform_eligibility(creds, candidate_vids, platform: str):
    """Run a live 1-ISBN check on idle VPSs to confirm the scraper isn't IP-blocked."""
    use_headed = platform in HEADED_PLATFORMS

    def test_one(vid):
        ip, pw = creds[vid]
        runner = "bash scripts/run-shared-scrapers-headed.sh" if use_headed else "node scripts/run-shared-scrapers.js"
        headless_flag = "" if use_headed else "--headless"
        subdir = f"manual-search/_probe/{platform}"
        out_rel = f"output/{subdir}/probe_{platform}.json" if platform == "abebooks" else f"output/{platform}/{subdir}/results.jsonl"
        cmd = f"""
cd ~/book_listing_automator
mkdir -p input-data/manual-search/_probe
printf '{PROBE_ISBN}\\n' > /tmp/probe_{platform}.txt
rm -rf output/{subdir} output/{platform}/{subdir}
timeout 45 {runner} /tmp/probe_{platform}.txt {headless_flag} --platforms {platform} --concurrency 1 --browsers 1 --output-subdir {subdir} >/tmp/probe_{platform}.log 2>&1 || true
if [ -s "{out_rel}" ]; then
  cat "{out_rel}" | head -n1
elif [ -s "{out_rel}.blocked.jsonl" ]; then
  cat "{out_rel}.blocked.jsonl" | head -n1
else
  echo '{{"error_code":"probe_no_output"}}'
fi
rm -rf output/{subdir} output/{platform}/{subdir} /tmp/probe_{platform}.txt /tmp/probe_{platform}.log
"""
        ok, out = ssh_run(ip, pw, cmd, timeout=60, retries=2)
        if not ok:
            return vid, False, out
        last = out.splitlines()[-1] if out else "{}"
        try:
            r = json.loads(last)
            if is_blocked_record(r) or r.get("error_code") == "probe_no_output":
                return vid, False, r.get("error") or r.get("stock_status") or r.get("error_code")
            return vid, True, r.get("stock_status") or "OK"
        except Exception:
            return vid, False, f"parse_err: {last[:80]}"

    eligible, rejected = [], {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        for vid, ok, reason in sorted(ex.map(test_one, candidate_vids)):
            if ok:
                eligible.append(vid)
            else:
                rejected[vid] = reason
    return eligible, rejected


def launch_retry_wave(creds, eligible_vids, date_str: str, platform: str, pending_isbns: list, wave_num: int):
    use_headed = platform in HEADED_PLATFORMS
    chunk_dir = ROOT / f"input-data/manual-search/{date_str}/auto-retry/{platform}/wave-{wave_num}"
    chunk_dir.mkdir(parents=True, exist_ok=True)

    # Cap servers if fewer ISBNs than servers
    use_vids = eligible_vids[: len(pending_isbns)]
    n, k = len(pending_isbns), len(use_vids)
    base, rem = divmod(n, k)
    idx = 0
    chunks = {}
    for i, vid in enumerate(use_vids):
        sz = base + (1 if i < rem else 0)
        part = pending_isbns[idx : idx + sz]
        idx += sz
        p = chunk_dir / f"chunk-vps{vid}.txt"
        p.write_text("\n".join(part) + "\n")
        chunks[vid] = p

    sess_name = f"retry-{date_str}-{platform}"
    runner = "bash scripts/run-shared-scrapers-headed.sh" if use_headed else "node scripts/run-shared-scrapers.js"
    headless_flag = "" if use_headed else "--headless"
    extra = "--delay-min 2500 --delay-max 4500" if platform == "flipkart" else ""

    def deploy(vid):
        ip, pw = creds[vid]
        raw = chunks[vid].read_bytes()
        b64 = base64.b64encode(raw).decode()
        rel_chunk = f"input-data/manual-search/{date_str}/auto-retry/{platform}/wave-{wave_num}/chunk-vps{vid}.txt"
        subdir = f"manual-search/{date_str}/auto-retry/{platform}/wave-{wave_num}/vps-{vid}"
        cmd = f"""
set -e
cd ~/book_listing_automator
mkdir -p "$(dirname "{rel_chunk}")" logs
echo '{b64}' | base64 -d > "{rel_chunk}"
tmux kill-session -t "{sess_name}" 2>/dev/null || true
sleep 1
rm -f "output/{subdir}/"*.shared.lock "output/{platform}/{subdir}/"*.shared.lock 2>/dev/null || true
tmux new-session -d -s "{sess_name}" "cd ~/book_listing_automator && {runner} '{rel_chunk}' {headless_flag} --platforms {platform} --concurrency 1 --browsers 1 {extra} --output-subdir '{subdir}' > 'logs/{sess_name}-vps{vid}.log' 2>&1"
sleep 1
tmux list-sessions -F '#{{session_name}}' 2>/dev/null | grep -E '^{sess_name}$' || echo EXITED
"""
        ok, out = ssh_run(ip, pw, cmd, timeout=30)
        return vid, ok, out

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        results = sorted(ex.map(deploy, use_vids))
    return results


def merge_and_write_final(date_str: str, isbns: list):
    out_dir = ROOT / f"output/manual-search/{date_str}"
    out_dir.mkdir(parents=True, exist_ok=True)
    isbn_set = set(isbns)
    stats = {
        "date": date_str,
        "generated_at": now_iso(),
        "input_count": len(isbns),
        "unique_input_count": len(isbn_set),
        "files": {},
    }

    for platform in ALL_PLATFORMS:
        fname = OUTPUT_FILENAMES[platform]
        records = collect_platform_records(date_str, platform)
        out_file = out_dir / fname
        counts = collections.Counter()
        written = 0
        with open(out_file, "w") as out:
            for isbn in isbns:
                if isbn in records:
                    r = records[isbn]
                    out.write(json.dumps(r, ensure_ascii=False) + "\n")
                    written += 1
                    counts[classify_record(r)] += 1
        pend = len(isbn_set) - written
        stats["files"][fname] = {
            "platform": platform,
            "path": str(out_file),
            "rows": written,
            "pending": pend,
            "coverage_pct": round(100.0 * written / max(1, len(isbn_set)), 2),
            "in_stock": counts["in_stock"],
            "out_of_stock": counts["out_of_stock"],
            "not_found": counts["not_found"],
            "mismatch": counts["mismatch"],
            "unknown": counts["unknown"],
            "error": counts["error"],
            "blocked": counts["blocked"],
            "size_bytes": out_file.stat().st_size,
        }

    stats_path = out_dir / "stats.json"
    stats_path.write_text(json.dumps(stats, indent=2) + "\n")
    write_html_report(out_dir / "final-stats.html", stats)
    return stats


def write_html_report(html_path: Path, stats: dict):
    embedded = json.dumps(stats)
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Manual Search Stats — {stats['date']}</title>
<style>
  :root {{ --bg:#0f172a; --panel:#111827; --card:#1e293b; --border:#334155; --text:#f1f5f9; --muted:#94a3b8; --accent:#38bdf8; --green:#22c55e; --amber:#f59e0b; --slate:#64748b; --purple:#a855f7; --cyan:#06b6d4; --red:#ef4444; }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; padding:28px 24px 64px; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); }}
  .container {{ max-width:1320px; margin:0 auto; }}
  h1 {{ margin:0 0 6px; font-size:1.55rem; }}
  .sub {{ color:var(--muted); font-size:0.9rem; margin-bottom:20px; }}
  .kpis {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:20px; }}
  .kpi {{ background:var(--card); border:1px solid var(--border); border-radius:10px; padding:12px 14px; }}
  .kpi-l {{ font-size:0.75rem; color:var(--muted); text-transform:uppercase; }}
  .kpi-v {{ font-size:1.45rem; font-weight:700; margin-top:4px; }}
  .panel {{ background:var(--panel); border:1px solid var(--border); border-radius:12px; overflow:hidden; }}
  table {{ width:100%; border-collapse:collapse; font-size:0.86rem; font-variant-numeric:tabular-nums; }}
  th, td {{ padding:10px 12px; text-align:right; border-bottom:1px solid rgba(51,65,85,0.6); }}
  th {{ background:var(--card); color:var(--muted); font-size:0.76rem; text-transform:uppercase; }}
  th:first-child, td:first-child {{ text-align:left; font-weight:600; }}
  a {{ color:var(--accent); text-decoration:none; }} a:hover {{ text-decoration:underline; }}
  .in {{ color:#4ade80; font-weight:600; }} .oos {{ color:#fbbf24; }} .err {{ color:#f87171; }}
  .bar {{ width:150px; height:10px; background:#1e293b; border-radius:999px; overflow:hidden; display:flex; }}
  .bar span {{ display:block; height:100%; }}
</style>
</head>
<body>
<div class="container">
  <h1>Manual Search Scrapers Report — {stats['date']}</h1>
  <div class="sub">Input ISBNs: <strong>{stats['input_count']:,}</strong> &bull; Generated: {stats['generated_at']}</div>
  <div class="kpis" id="kpis"></div>
  <div class="panel"><table><thead><tr>
    <th>Scraper File</th><th>Coverage</th><th>Rows</th><th>In Stock</th><th>Out of Stock</th>
    <th>Not Found</th><th>Mismatch</th><th>Unknown</th><th>Error</th><th>Blocked</th><th>Pending</th><th>Size</th><th>Distribution</th>
  </tr></thead><tbody id="tbody"></tbody></table></div>
</div>
<script>
const S = {embedded};
const fmt = n => n.toLocaleString("en-US");
const mb = b => (b / 1e6).toFixed(2) + " MB";
const rows = Object.entries(S.files).map(([fn, r]) => ({{ fn, ...r }}));
const tot = rows.reduce((a, r) => {{
  for (const k of ["rows","in_stock","out_of_stock","not_found","mismatch","unknown","error","blocked","pending","size_bytes"]) a[k] = (a[k]||0) + r[k];
  return a;
}}, {{}});
document.getElementById("kpis").innerHTML = [
  ["Input ISBNs", fmt(S.input_count)],
  ["Total Rows", fmt(tot.rows)],
  ["In Stock", fmt(tot.in_stock)],
  ["Out of Stock", fmt(tot.out_of_stock)],
  ["Not Found", fmt(tot.not_found)],
  ["Errors", fmt(tot.error)],
  ["Blocked", fmt(tot.blocked)],
  ["Pending", fmt(tot.pending)]
].map(([l,v]) => `<div class="kpi"><div class="kpi-l">${{l}}</div><div class="kpi-v">${{v}}</div></div>`).join("");
const pct = (x, d) => ((x / Math.max(1, d)) * 100).toFixed(2) + "%";
document.getElementById("tbody").innerHTML = rows.map(r => `<tr>
  <td><a href="file://${{r.path}}">${{r.fn}}</a></td>
  <td>${{r.coverage_pct.toFixed(1)}}%</td>
  <td>${{fmt(r.rows)}}</td>
  <td class="in">${{fmt(r.in_stock)}}</td>
  <td class="oos">${{fmt(r.out_of_stock)}}</td>
  <td>${{fmt(r.not_found)}}</td>
  <td>${{fmt(r.mismatch)}}</td>
  <td>${{fmt(r.unknown)}}</td>
  <td class="${{r.error ? 'err' : ''}}">${{fmt(r.error)}}</td>
  <td class="${{r.blocked ? 'err' : ''}}">${{fmt(r.blocked)}}</td>
  <td>${{fmt(r.pending)}}</td>
  <td>${{mb(r.size_bytes)}}</td>
  <td><div class="bar">
    <span style="background:var(--green);width:${{pct(r.in_stock, S.input_count)}}"></span>
    <span style="background:var(--amber);width:${{pct(r.out_of_stock, S.input_count)}}"></span>
    <span style="background:var(--slate);width:${{pct(r.not_found, S.input_count)}}"></span>
    <span style="background:var(--purple);width:${{pct(r.mismatch, S.input_count)}}"></span>
    <span style="background:var(--cyan);width:${{pct(r.unknown, S.input_count)}}"></span>
    <span style="background:var(--red);width:${{pct(r.error + r.blocked, S.input_count)}}"></span>
  </div></td>
</tr>`).join("");
</script>
</body></html>
"""
    html_path.write_text(html)


def orchestrate_step(date_str: str, target_vids: list, state_path: Path):
    creds = load_vps_creds(ROOT / "VPSInfo.md")
    isbns = load_input_isbns(date_str)
    state = json.loads(state_path.read_text()) if state_path.exists() else {
        "date": date_str,
        "waves": {},
        "exhausted": [],
        "vps_blocked": {},
        "completed": False,
    }

    fleet = inspect_vps_fleet(creds, target_vids, date_str)
    reachable = [v for v, info in fleet.items() if info.get("reachable")]
    sync_outputs_from_vps(creds, reachable, date_str)

    shared_sess = f"shared-{date_str}"
    shared_active = [v for v, info in fleet.items() if shared_sess in info.get("sessions", [])]
    retry_active = collections.defaultdict(list)
    for v, info in fleet.items():
        for s in info.get("sessions", []):
            if s.startswith(f"retry-{date_str}-"):
                plat = s[len(f"retry-{date_str}-"):]
                retry_active[plat].append(v)

    summary = {}
    for plat in ALL_PLATFORMS:
        recs = collect_platform_records(date_str, plat)
        # Need retry if missing OR explicitly marked blocked
        need_retry = [i for i in isbns if (i not in recs) or is_blocked_record(recs[i])]
        summary[plat] = {
            "resolved": len(isbns) - len(need_retry),
            "pending_or_blocked": len(need_retry),
            "blocked_rows": sum(1 for i in isbns if i in recs and is_blocked_record(recs[i])),
            "retry_active_vps": retry_active.get(plat, []),
        }

    print(f"[{now_iso()}] shared_active={shared_active} retry_active={dict(retry_active)}")
    for p in RETRY_PRIORITY:
        s = summary[p]
        if s["pending_or_blocked"] > 0 or s["retry_active_vps"]:
            print(f"  {p:15s}: resolved={s['resolved']}/{len(isbns)} need_retry={s['pending_or_blocked']} (blocked={s['blocked_rows']}) active={s['retry_active_vps']}")

    if shared_active or len(reachable) < max(1, int(len(target_vids) * 0.7)):
        print(f"Waiting for {len(shared_active)} active VPSs (reachable={len(reachable)}/{len(target_vids)}) on {shared_sess} before launching auto-retries.")
        state["last_checked_at"] = now_iso()
        state["summary"] = summary
        state_path.write_text(json.dumps(state, indent=2) + "\n")
        return False

    # Shared batch complete across all VPSs! Check if any scraper needs auto-retry
    idle_vids = [v for v in reachable if not fleet[v].get("sessions")]
    for plat in RETRY_PRIORITY:
        s = summary[plat]
        if s["pending_or_blocked"] == 0:
            continue
        if s["retry_active_vps"]:
            continue
        if plat in state.get("exhausted", []):
            continue

        # Identify which VPSs already failed/blocked on this scraper in prior waves or paused
        blocked_set = set(state.get("vps_blocked", {}).get(plat, []))
        for v, info in fleet.items():
            for pf in info.get("paused_files", []):
                if f"/{plat}/" in pf:
                    blocked_set.add(v)

        non_blocked_pool = [
            v for v in reachable
            if v not in blocked_set and (plat not in HEADED_PLATFORMS or fleet[v].get("headed"))
        ]
        if not non_blocked_pool:
            print(f"[{plat}] All reachable servers blocked/ineligible (blocked_set={sorted(blocked_set)}). Marking exhausted.")
            state.setdefault("exhausted", []).append(plat)
            continue

        candidates = [v for v in idle_vids if v in non_blocked_pool]
        if not candidates:
            print(f"[{plat}] {len(non_blocked_pool)} non-blocked server(s) exist ({non_blocked_pool}) but all are currently busy; waiting for next tick.")
            continue

        print(f"[{plat}] {s['pending_or_blocked']} ISBNs pending/blocked. Probing {len(candidates)} idle VPSs: {candidates}")
        eligible, rejected = probe_platform_eligibility(creds, candidates, plat)
        print(f"[{plat}] Probe results -> eligible={eligible}, rejected={rejected}")

        if rejected:
            blocked_set.update(rejected.keys())
            state.setdefault("vps_blocked", {})[plat] = sorted(blocked_set)

        if not eligible:
            remaining_after = [v for v in non_blocked_pool if v not in blocked_set]
            if not remaining_after:
                print(f"[{plat}] All reachable servers blocked/ineligible after probe. Marking exhausted.")
                state.setdefault("exhausted", []).append(plat)
            else:
                print(f"[{plat}] Probed idle VPSs blocked; waiting for other non-blocked busy VPSs: {remaining_after}")
            continue

        wave_num = state.get("waves", {}).get(plat, 0) + 1
        state.setdefault("waves", {})[plat] = wave_num
        recs = collect_platform_records(date_str, plat)
        need_retry = [i for i in isbns if (i not in recs) or is_blocked_record(recs[i])]
        launched = launch_retry_wave(creds, eligible, date_str, plat, need_retry, wave_num)
        print(f"[{plat}] Wave {wave_num} launched on {len(launched)} VPSs: {launched}")
        # Mark those VPSs busy for this cycle so another platform doesn't overwrite in the same tick
        for vid, _, _ in launched:
            if vid in idle_vids:
                idle_vids.remove(vid)

    all_resolved_or_exhausted = all(
        (summary[p]["pending_or_blocked"] == 0 or p in state.get("exhausted", []))
        and not summary[p]["retry_active_vps"]
        for p in ALL_PLATFORMS
    )
    if all_resolved_or_exhausted:
        final_stats = merge_and_write_final(date_str, isbns)
        state["completed"] = True
        state["final_stats_path"] = str(ROOT / f"output/manual-search/{date_str}/final-stats.html")
        print(f"[{now_iso()}] ALL DONE! Combined output & HTML written to {state['final_stats_path']}")
    else:
        # Still merge partial progress so output folder stays up-to-date
        merge_and_write_final(date_str, isbns)

    state["last_checked_at"] = now_iso()
    state["summary"] = summary
    state_path.write_text(json.dumps(state, indent=2) + "\n")
    return state["completed"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="Manual-search date/subdir, e.g. 2026-11-19")
    ap.add_argument("--vps", default="3-25", help="Comma/range list of VPS IDs, e.g. 3-25")
    ap.add_argument("--watch", action="store_true", help="Poll until all scrapers complete or exhaust eligible VPSs")
    ap.add_argument("--interval", type=int, default=60, help="Polling interval seconds in --watch mode")
    ap.add_argument("--on-complete", default=None, help="Shell command to run once when batch completes")
    args = ap.parse_args()

    target_vids = []
    for part in args.vps.split(","):
        if "-" in part:
            a, b = map(int, part.split("-"))
            target_vids.extend(range(a, b + 1))
        else:
            target_vids.append(int(part))

    state_path = ROOT / f"output/manual-search/{args.date}/auto-orchestrator-state.json"
    state_path.parent.mkdir(parents=True, exist_ok=True)
    lock_fp = open(state_path.with_suffix(".lock"), "w")
    try:
        fcntl.flock(lock_fp, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        raise SystemExit(f"Another orchestrator instance is already running for --date {args.date}")
    lock_fp.write(str(os.getpid()) + "\n")
    lock_fp.flush()

    while True:
        try:
            done = orchestrate_step(args.date, target_vids, state_path)
        except Exception as exc:
            if not args.watch:
                raise
            print(f"[{now_iso()}] Transient orchestrator error (retrying in {args.interval}s): {exc}")
            time.sleep(args.interval)
            continue
        if done and args.on_complete:
            state = json.loads(state_path.read_text()) if state_path.exists() else {}
            if not state.get("on_complete_ran"):
                print(f"[{now_iso()}] Running --on-complete hook: {args.on_complete}")
                hook_res = subprocess.run(args.on_complete, shell=True, cwd=ROOT)
                state["on_complete_ran"] = True
                state["on_complete_rc"] = hook_res.returncode
                state["on_complete_at"] = now_iso()
                state_path.write_text(json.dumps(state, indent=2) + "\n")
                print(f"[{now_iso()}] --on-complete finished with rc={hook_res.returncode}")
        if not args.watch or done:
            break
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
