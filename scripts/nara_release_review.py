#!/usr/bin/env python3
"""Build a local release review bundle. No cloud credentials or database writes."""
import argparse
from collections import Counter
import csv
import datetime as dt
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import os
import subprocess
from urllib.parse import quote, unquote, urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / "data/nara/release-2025.tsv"
INDEX = "https://www.archives.gov/research/jfk/release-2025"
PREFIX = "/files/research/jfk/releases/"
NAME = re.compile(r"\d{3}-\d{5}-\d{5}(?=[ ._])[-A-Za-z0-9_ ().]*[.]pdf", re.I | re.ASCII)
SAMPLES = ("104-10003-10041.pdf", "104-10004-10143 (C06932208).pdf",
           "104-10326-10014 (c06931192).pdf")


def baseline():
    with BASELINE.open(encoding="utf8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    result = {}
    for row in rows:
        name, batch = row["file_name"], row["candidate_batch"]
        if not NAME.fullmatch(name) or name in result:
            raise ValueError("Invalid or duplicated reviewed filename")
        if batch not in ("unassigned", "2026-01-30"):
            raise ValueError("Unreviewed batch")
        result[name] = (row["displayed_date"], None if batch == "unassigned" else batch)
    return result


class Table(HTMLParser):
    """Keep each filename, date and href in their own row, including case."""
    def __init__(self):
        super().__init__()
        self.rows = []
        self.cells = None
        self.cell = None
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.cells, self.links, self.cell = [], [], None
        elif self.cells is not None:
            if tag in ("th", "td"):
                self.cell = []
            if tag == "a":
                self.links.append(dict(attrs).get("href") or "")

    def handle_data(self, text):
        if self.cell is not None:
            self.cell.append(text)

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.cells.append("".join(self.cell).strip())
            self.cell = None
        if tag == "tr" and self.cells is not None:
            if ".pdf" in " ".join(self.cells + self.links).lower():
                if len(self.cells) != 2 or len(self.links) != 1:
                    raise ValueError("Unexpected PDF table structure")
                self.rows.append((*self.cells, self.links[0]))
            self.cells = None


def pdf_url(name, href):
    parts = urlsplit(urljoin(INDEX, href.strip()))
    path = unquote(parts.path, errors="strict")
    if (parts.scheme != "https" or parts.netloc.lower() != "www.archives.gov"
            or parts.query or parts.fragment or not path.startswith(PREFIX)
            or "\\" in path or ".." in path.split("/") or "%" in path
            or path.rsplit("/", 1)[-1] != name or not NAME.fullmatch(name)):
        raise ValueError("Unverified filename or PDF origin")
    return "https://www.archives.gov" + quote(path, safe="/-_.()")


def parse(html):
    parser = Table()
    parser.feed(html.decode("utf-8-sig"))
    parser.close()
    rows = {}
    for name, date, href in parser.rows:
        if name in rows:
            raise ValueError("Duplicate case-sensitive PDF label")
        dt.datetime.strptime(date, "%m/%d/%Y")
        rows[name] = (date, pdf_url(name, href))
    if not rows:
        raise ValueError("No release table")
    return rows


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(url, limit):
    request = Request(url, headers={"User-Agent": "JFK-Research-Center/1.0 (release inventory)"})
    with build_opener(NoRedirect).open(request, timeout=45) as response:
        data = response.read(limit + 1)
    if not data or len(data) > limit:
        raise ValueError("Empty or oversized response")
    return data


def digest(data):
    return hashlib.sha256(data).hexdigest()


MIRROR = "https://media.githubusercontent.com/media/abbyy/JFK-OCR/main/Data/"


def run(cmd, data):
    return subprocess.run(cmd, input=data, stdout=subprocess.PIPE, check=True, timeout=40,
                          env={**os.environ, "OMP_THREAD_LIMIT": "1", "LC_ALL": "C"}).stdout


def read_pdf(url):
    data = fetch(url, 8 * 1024 * 1024)
    if not data.startswith(b"%PDF-"):
        raise ValueError("Expected a PDF")
    info = run(["pdfinfo", "-"], data)
    pages = int(re.search(rb"(?m)^Pages:\s+(\d+)", info)[1])
    if not 1 <= pages <= 10:
        raise ValueError("Sample page count outside review budget")
    text = run(["pdftotext", "-layout", "-", "-"], data).decode("utf8")
    return data, pages, text.replace("\r\n", "\n").replace("\r", "\n")


def text_hash(text):
    return digest(text.encode()) if text.strip() else None


def render(data, number):
    return run(["pdftoppm", "-gray", "-scale-to", "2100", "-f", str(number),
                "-l", str(number), "-singlefile", "-"], data)


def token_score(first, second):
    # Multiset Dice similarity is a triage signal, never proof of identity.
    def tokens(text):
        return Counter(re.findall(r"[a-z0-9]{3,}", text.lower()))
    a, b = tokens(first), tokens(second)
    if not a or not b:
        return None
    return round(2 * sum((a & b).values()) / (sum(a.values()) + sum(b.values())), 4)


def sample(name, url):
    if name not in SAMPLES:
        raise ValueError("Outside the fixed three-document pilot")
    data, pages, text = read_pdf(url)
    mirror_url = MIRROR + quote(name, safe="")
    mirror, mirror_pages, mirror_text = read_pdf(mirror_url)
    result = {"nara_url": url, "pdf_sha256": digest(data), "pages": pages,
              "text_sha256": text_hash(text), "mirror_url": mirror_url,
              "mirror_pdf_sha256": digest(mirror), "mirror_pages": mirror_pages,
              "mirror_text_sha256": text_hash(mirror_text), "page_checks": []}
    if pages != mirror_pages:
        result["status"] = "page_count_mismatch"
        return result
    mirror_texts = mirror_text.split("\f")
    for number in range(1, pages + 1):
        image = render(data, number)
        other = render(mirror, number)
        if not image.startswith(b"P5") or not other.startswith(b"P5"):
            raise ValueError("Expected a grayscale page")
        ocr = run(["tesseract", "stdin", "stdout", "-l", "eng", "--dpi", "180"], image)
        score = token_score(ocr.decode("utf8"), mirror_texts[number-1] if number <= len(mirror_texts) else "")
        result["page_checks"].append({"page": number, "same_raster": image == other,
                                      "ocr_token_overlap": score})
    result["status"] = ("matching_rasters" if all(x["same_raster"] for x in result["page_checks"])
                        else "visual_review")
    return result


def compare(current, reviewed):
    return {
        "added": sorted(current.keys() - reviewed.keys()),
        "removed": sorted(reviewed.keys() - current.keys()),
        "changed_dates": sorted(n for n in current.keys() & reviewed.keys()
                                if current[n][0] != reviewed[n][0]),
    }


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--baseline", action="store_true")
    src.add_argument("--fetch", action="store_true", help="Read the public NARA index")
    src.add_argument("--html", type=Path, help="Replay a saved index without network access")
    ap.add_argument("--samples", action="store_true", help="Also verify three small public PDFs")
    ap.add_argument("--out", required=True, type=Path)
    args = ap.parse_args()
    if args.samples and not args.fetch:
        ap.error("--samples requires --fetch")
    args.out.mkdir(parents=True, exist_ok=False)
    reviewed = baseline()
    html = None
    if args.baseline:
        current = {name: (date, None) for name, (date, _) in reviewed.items()}
    else:
        html = args.html.read_bytes() if args.html else fetch(INDEX, 8 * 1024 * 1024)
        (args.out / "source.html").write_bytes(html)
        current = parse(html)

    changes = compare(current, reviewed)
    report = {
        "source": INDEX, "run_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "mode": "baseline" if args.baseline else "live" if args.fetch else "replay",
        "html_sha256": digest(html) if html else None,
        "baseline_sha256": digest(BASELINE.read_bytes()),
        "files": len(current), "rifs": len({n[:15] for n in current}),
        "displayed_dates": dict(Counter(v[0] for v in current.values())),
        "changes": changes, "samples": {},
    }
    write_json(args.out / "inventory.json", current)
    write_json(args.out / "review.json", report)
    if any(changes.values()):
        raise SystemExit("Inventory changed. Review the diff before reassigning any batch.")
    if args.samples:
        for name in SAMPLES:
            report["samples"][name] = sample(name, current[name][1])
            print(json.dumps(report["samples"][name]), flush=True)
            write_json(args.out / "review.json", report)

    inventory = [[n, date, reviewed[n][1], url, report["samples"].get(n, {}).get("text_sha256"),
                  report["samples"].get(n, {}).get("mirror_text_sha256")]
                 for n, (date, url) in sorted(current.items())]
    # A hex literal keeps external data out of executable SQL syntax.
    template = (ROOT / "sql/94_nara_release_review.sql").read_text(encoding="utf8")
    payload = json.dumps(inventory, separators=(",", ":")).encode().hex()
    sql = template.replace("json_query_array(@inventory)",
                           "json_query_array(cast(from_hex('" + payload + "') as string))")
    if len(sql.encode()) > 1_000_000 or "json_query_array(@inventory)" in sql or payload not in sql:
        raise ValueError("SQL template or query size changed")
    (args.out / "review.sql").write_text(sql, encoding="utf8")
    print(json.dumps({k: report[k] for k in ("files", "rifs", "displayed_dates")}))


if __name__ == "__main__":
    main()
