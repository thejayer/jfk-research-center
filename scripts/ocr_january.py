"""OCR the pinned public PDFs. No cloud SDK or credentials in the worker."""
import argparse
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import subprocess

from inspect_january import download, plan
from nara_release_review import ROOT, digest, pdf_url

MANIFEST = ROOT / "data/nara/january-candidates.json"


def groups():
    records = json.loads(MANIFEST.read_text())["files"]
    remaining = {row["file_name"]: row for row in plan()}
    if len({r["pdf_sha256"] for r in records}) != 140 or sum(r["pages"] for r in records) != 11022:
        raise ValueError("Changed document set")
    batches = [[] for _ in range(13)]
    for r in sorted(records, key=lambda r: -r["pages"]):
        row = remaining.pop(r["file_name"])
        if (r["match_status"] != row["match_status"] or r["rif"] != row["leading_rif"]
                or not re.fullmatch("[a-f0-9]{64}", r["pdf_sha256"])
                or pdf_url(r["file_name"], r["pdf_url"]) != r["pdf_url"]
                or not 1 <= r["pages"] <= 604):
            raise ValueError("Manifest does not agree with reviewed inventory")
        if r["match_status"] == "absent_rif":
            i = 0
        elif r["match_status"] == "metadata_only":
            i = min(range(1, 12), key=lambda k: sum(f["pages"] for f in batches[k]))
        else:
            i = 12
        batches[i].append(r)
    if remaining:
        raise ValueError("Incomplete manifest")
    return batches


def get_pdfs(entries, root):
    root.mkdir(exist_ok=False)
    for r in entries:
        data = download(r["pdf_url"])
        if len(data) != r["pdf_bytes"] or digest(data) != r["pdf_sha256"]:
            raise ValueError("Source changed. Repeat inspection before OCR.")
        (root / (r["pdf_sha256"] + ".pdf")).write_bytes(data)


def cmd(args, data=None):
    return subprocess.run(args, input=data, check=True, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=90).stdout


def recognize(image, mode):
    tsv = cmd(["tesseract", "stdin", "stdout", "-l", "eng", "--dpi", "200",
               "--psm", str(mode), "tsv"], image).decode("utf8")
    lines = {}
    scores = []
    for row in tsv.splitlines()[1:]:
        fields = row.split("\t", 11)
        if len(fields) == 12 and fields[0] == "5" and fields[11].strip():
            lines.setdefault(tuple(fields[1:5]), []).append(fields[11].strip())
            scores.append(float(fields[10]))
    text = "\n".join(" ".join(line) for line in lines.values())
    return text, len(scores), round(sum(scores) / len(scores), 2) if scores else None


def read_page(task):
    root, row, n = task
    sha = row["pdf_sha256"]
    image = cmd(["pdftoppm", "-gray", "-scale-to", "2200", "-f", str(n), "-l",
                 str(n), "-singlefile", str(root / (sha + ".pdf"))])
    if not image.startswith(b"P5"):
        raise ValueError("No page image")
    mode = 3
    text, words, score = recognize(image, mode)
    if words < 8:
        other = recognize(image, 11)
        if other[1] > words and (other[2] or 0) >= 50:
            mode, (text, words, score) = 11, other
    return dict(pdf_sha256=sha, page_num=n, page_text=text, text_sha256=digest(text.encode()),
                raster_sha256=digest(image), word_count=words, mean_word_confidence=score,
                psm=mode, needs_review=words < 8 or (score or 0) < 70)


def process(entries, root):
    os.environ["OMP_THREAD_LIMIT"] = "1"
    engine = cmd(["tesseract", "--version"]).decode().splitlines()[0]
    tasks = [(root, row, n) for row in entries for n in range(1, row["pages"] + 1)]
    with ThreadPoolExecutor(max_workers=min(os.cpu_count() or 1, 4)) as workers:
        for result in workers.map(read_page, tasks):
            print(json.dumps(dict(result, engine=engine), ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["fetch", "ocr"])
    parser.add_argument("shard", type=int, choices=range(13))
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    batch = groups()[args.shard]
    if args.action == "fetch":
        get_pdfs(batch, args.folder)
    else:
        process(batch, args.folder)
