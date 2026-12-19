"""Second-pass evidence only. Never overwrite the first reading or publish text."""
import argparse
import base64
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from ocr_january import ROOT, cmd, digest, get_pdfs, groups, recognize


def batches():
    manifest = {row["file_name"]: row for batch in groups() for row in batch}
    plan = json.loads((ROOT / "data/nara/january-retry.json").read_text())
    if len(plan) != 7:
        raise ValueError("Unexpected shard count")
    seen = set()
    count = 0
    for i, shard in enumerate(plan):
        for name, numbers in shard.items():
            row = manifest[name]
            pilot = row["match_status"] == "absent_rif"
            if (name in seen or i == 0 and numbers != list(range(1, row["pages"]+1))
                    or pilot != (i == 0) or row["match_status"] not in ("absent_rif", "metadata_only")
                    or row["rif"] in ("180-10142-10055", "180-10142-10194", "124-10273-10040")
                    or not numbers or sorted(set(numbers)) != numbers
                    or not 1 <= numbers[0] <= numbers[-1] <= row["pages"]):
                raise ValueError("Invalid retry selection")
            seen.add(name)
            count += len(numbers)
    if count != 1842 or sum(map(len, plan[0].values())) != 109:
        raise ValueError("Unreviewed selection")
    return [[(manifest[name], nums) for name, nums in shard.items()] for shard in plan]


def retry(task):
    path, row, page = task
    sha = row["pdf_sha256"]
    args = ["-f", str(page), "-l", str(page), "-singlefile", str(path / (sha + ".pdf"))]
    raster = cmd(["pdftoppm", "-gray", "-scale-to", "2450" if row["match_status"] == "absent_rif" else "2900", *args])
    if not raster.startswith(b"P5"):
        raise ValueError("Missing page")
    # A uniform block is often useful on typewritten memos and damaged layouts.
    mode = 6
    try:
        text, words, score = recognize(raster, mode)
    except subprocess.TimeoutExpired:
        mode = 3
        text, words, score = recognize(raster, mode)
    if row["match_status"] != "absent_rif" and (words < 12 or (score or 0) < 70):
        try:
            alt = recognize(raster, 11)
        except subprocess.TimeoutExpired:
            pass  # Keep the successful reading if the optional sparse pass times out.
        else:
            if alt[1] >= max(8, words * .6) and (alt[2] or 0) > (score or 0):
                text, words, score = alt
                mode = 11
    out = dict(pdf_sha256=sha, page_num=page, alt_text=text, alt_sha256=digest(text.encode()),
               alt_words=words, alt_confidence=score, alt_mode=mode)
    if row["match_status"] == "absent_rif":
        for key, size in (("small", "360"), ("detail", "1550")):
            data = cmd(["pdftoppm", "-jpeg", "-jpegopt", "quality=78", "-scale-to", size, *args])
            if not data.startswith(b"\xff\xd8"):
                raise ValueError("Failed to render preview")
            out[key] = base64.b64encode(data).decode("ascii")
    return out


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("action", choices=("fetch", "ocr"))
    cli.add_argument("shard", type=int, choices=range(7))
    cli.add_argument("path", type=Path)
    args = cli.parse_args()
    batch = batches()[args.shard]
    if args.action == "fetch":
        get_pdfs([r for r, _ in batch], args.path)
    else:
        os.environ["OMP_THREAD_LIMIT"] = "1"
        tasks = [(args.path, r, n) for r, nums in batch for n in nums]
        with ThreadPoolExecutor(max_workers=4) as pool:
            for item in pool.map(retry, tasks):
                print(json.dumps(item))
