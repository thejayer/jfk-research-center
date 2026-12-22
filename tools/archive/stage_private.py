"""Validate or stage the metadata-only bulk object. No upload by default."""
import argparse
import gzip
import io
import json
from pathlib import Path
import re
import subprocess
import tempfile

from archive import digest, encode, project, rows


def validate(data):
    if not 0 < len(data) <= 1048576:
        raise ValueError("unexpected compressed size")
    seen = set()
    pins = []
    canonical = io.BytesIO()
    with (gzip.GzipFile(fileobj=io.BytesIO(data)) as stream,
          gzip.GzipFile(filename="", fileobj=canonical, mode="wb", mtime=0) as output):
        for record in rows(stream):
            doc = record["id"]
            expected = project(dict(document_id=doc, title=record["title"],
                                    agency=record["agency"]))
            if record != expected or doc in seen or len(seen) >= 12530:
                raise ValueError("unexpected content or duplicate")
            seen.add(doc)
            if pins and doc <= previous:
                raise ValueError("unexpected record order")
            previous = doc
            line = encode(expected)
            output.write(line)
            pins.append(digest(line))
    # Reject extra fields hidden by JSON decoding and unreviewed gzip metadata.
    if canonical.getvalue() != data:
        raise ValueError("noncanonical archive, rebuild with the staging runtime")
    pins.sort()
    seals = [line.split()[1] for line in Path(__file__).with_name("selectors.txt").read_text().splitlines()]
    if len(pins) != 12530 or seals != [digest("".join(pins[i:i+100]).encode())
                                       for i in range(0, len(pins), 100)]:
        raise ValueError("snapshot does not match reviewed metadata")
    return digest(data)


def stage(data, bucket, approved):
    sha = validate(data)
    if approved != sha or not re.fullmatch(r"jfk-private-archive-[a-z0-9-]{3,40}", bucket):
        raise ValueError("check approval digest and dedicated bucket name")
    uri = "gs://" + bucket
    settings = json.loads(subprocess.check_output([
        "gcloud", "storage", "buckets", "describe", uri, "--raw", "--format=json",
        "--project=jfk-vault"]))
    policy = settings["iamConfiguration"]
    if (str(settings["projectNumber"]) != "690906762945" or
            policy["publicAccessPrevention"] != "enforced" or
            policy["uniformBucketLevelAccess"]["enabled"] is not True):
        raise ValueError("private bucket requirements not met")
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "archive.jsonl.gz"
        path.write_bytes(data)
        subprocess.run(["gcloud", "storage", "cp", "--if-generation-match=0",
                        "--content-type=application/gzip", "--cache-control=private,no-store",
                        str(path), uri + "/releases/" + sha + ".jsonl.gz"], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("bulk", type=Path)
    parser.add_argument("--bucket")
    parser.add_argument("--approved-sha256")
    args = parser.parse_args()
    blob = args.bulk.read_bytes()
    print("Validated metadata", validate(blob), len(blob), "bytes")
    if args.bucket or args.approved_sha256:
        stage(blob, args.bucket or "", args.approved_sha256)
