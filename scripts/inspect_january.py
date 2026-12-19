"""Inspect the reviewed January candidates. No credentials or production writes."""
import argparse
import csv
import json
import re
import subprocess
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import unquote, urlsplit

from nara_release_review import INDEX, ROOT, baseline, digest, fetch, parse

BATCH = "2026-01-30"
QUEUE = ROOT / "data/nara/review-queue.tsv"
EXPECTED = Counter(absent_rif=12, metadata_only=124, other_transcript=1, different_abbyy_file=3)


def plan():
    reviewed = baseline()
    with QUEUE.open(encoding="utf8", newline="") as f:
        rows = [r for r in csv.DictReader(f, delimiter="\t") if r["candidate_batch"] == BATCH]
    names = {name for name, (_, batch) in reviewed.items() if batch == BATCH}
    if (len(names) != 140 or {r["file_name"] for r in rows} != names
            or Counter(r["match_status"] for r in rows) != EXPECTED
            or any(r["leading_rif"] != r["file_name"][:15] for r in rows)
            or len({r["leading_rif"] for r in rows}) != 139):
        raise ValueError("Review the candidate set before continuing")
    return sorted(rows, key=lambda r: (r["match_status"] != "absent_rif", r["file_name"]))


def download(url):
    for delay in (0, 5, 20):
        time.sleep(delay)
        try:
            data = fetch(url, 512 * 1024 * 1024)
            if not data.startswith(b"%PDF-"):
                raise ValueError("Expected a PDF")
            return data
        except OSError as exc:
            if delay == 20 or (isinstance(exc, HTTPError) and exc.code not in (408, 429, 500, 502, 503, 504)):
                raise


def inspect(row, live, root):
    name = row["file_name"]
    date, url = live[name]
    if not re.fullmatch(r"/files/research/jfk/releases/[\w/-]+/" + re.escape(name),
                        unquote(urlsplit(url).path)):
        raise ValueError("Unexpected URL path")
    data = download(url)
    sha = digest(data)
    path = root / (sha + ".pdf")
    path.write_bytes(data)
    info = subprocess.check_output(["pdfinfo", str(path)], timeout=90, stderr=subprocess.PIPE)
    pages = int(re.search(rb"(?m)^Pages:\s+(\d+)", info)[1])
    if not 1 <= pages <= 5000:
        raise ValueError("Unexpected page count")
    return dict(file_name=name, rif=row["leading_rif"], match_status=row["match_status"],
                displayed_date=date, pdf_url=url, pdf_sha256=sha, pdf_bytes=len(data), pages=pages)


def capture(root):
    rows = plan()
    raw = fetch(INDEX, 8 * 1024 * 1024)
    live = parse(raw)
    if {k: v[0] for k, v in live.items()} != {k: v[0] for k, v in baseline().items()}:
        raise ValueError("Source inventory changed")
    root.mkdir(parents=True, exist_ok=False)
    print("INDEX", digest(raw), flush=True)

    def check(r):
        try:
            return inspect(r, live, root)
        except Exception as exc:
            print("FAILED", r["file_name"], type(exc).__name__, getattr(exc, "code", ""), flush=True)
            return None

    entries = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(check, rows):
            if result:
                entries.append(result)
                print("MANIFEST", json.dumps(result, separators=(",", ":")), flush=True)
    pages = sum(r["pages"] for r in entries)
    print("TOTAL", len(entries), pages, len({r["pdf_sha256"] for r in entries}))
    manifest = dict(index_sha256=digest(raw), candidate_batch=BATCH, files=entries)
    (root / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    if len(entries) != len(rows):
        raise RuntimeError("Incomplete capture. Do not promote.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=Path)
    capture(parser.parse_args().out)
