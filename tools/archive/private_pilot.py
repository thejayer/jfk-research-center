"""Private test only. No publishing, cloud credentials or OCR access."""
import asyncio
from collections import Counter
import gzip
import http.client
import json
from pathlib import Path
import secrets
import socket
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from urllib.parse import urlsplit

from openpyxl import load_workbook
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from archive import Library, build, encode, digest, project

HERE = Path(__file__).resolve().parent
assert {name for _, name in socket.if_nameindex()} == {"lo"}
print("Isolated network verified: loopback only", flush=True)


def stage(work):
    # Independent checksums are for this local test only, never for publication.
    expected = set((HERE / "private-pilot.sha256").read_text().splitlines())
    assert len(expected) == 1000
    book = load_workbook("/tmp/nara.xlsx", read_only=True, data_only=True, keep_links=False)
    source = work / "candidates"
    permissions = work / "local-test-only"
    checked = {}
    for sheet in book.worksheets:
        headers = {}
        for row in sheet.iter_rows(values_only=True):
            if not headers:
                names = {str(v).strip(): i for i, v in enumerate(row)}
                if {"Record Num", "Title", "Originator"} <= names.keys():
                    headers = names
                continue
            doc, title, agency = [str(row[headers[k]] or "").strip()
                                  for k in ("Record Num", "Title", "Originator")]
            if not doc or not title or not agency or len(doc) != 15 or len(title) > 130 or len(agency) > 50:
                continue
            item = dict(document_id=doc, naid=doc, agency=agency, title=title)
            pin = digest(encode(project(item)))
            if pin in expected:
                checked[doc] = (item, pin)
    book.close()
    print("Verified exact public metadata projections:", len(checked), flush=True)
    assert len(checked) == 1000 and {h for _, h in checked.values()} == expected
    source.write_bytes(b"".join(encode(row) for row, _ in checked.values()))
    permissions.write_bytes(b"".join(encode(dict(id=doc, access="metadata", sha256=h))
                                     for doc, (_, h) in checked.items()))
    root = work / "release"
    manifest = build(source, permissions, root)
    assert manifest["records"] == 1000 and manifest["chunks"] == 0
    return root


async def compatibility(path, checksum, sample):
    params = StdioServerParameters(command=sys.executable, args=[
        str(HERE / "server.py"), str(path), checksum])
    async with stdio_client(params) as (reader, writer):
        async with ClientSession(reader, writer) as client:
            await client.initialize()
            tools = {t.name for t in (await client.list_tools()).tools}
            assert tools == {"search_archive", "read_passage"}
            for item in sample:
                for phrase in (item["title"], item["id"]):
                    response = await client.call_tool("search_archive", {"phrase": phrase})
                    assert not response.isError and item["url"] in str(response.content)
                none = await client.call_tool("read_passage", {"document_id": item["id"], "chunk": 0})
                assert not none.isError and "false" in str(none.content).lower()
    print("MCP client verified: title and ID searches, source URLs, missing text", len(sample))


def run(work):
    root = stage(work)
    files = {"/v1/" + f.relative_to(root).as_posix(): f.read_bytes()
             for f in root.rglob("*") if f.is_file()}
    assert len(files) == 1004
    token = secrets.token_hex(24)
    limited = secrets.token_hex(24)
    quotas = {token: 2000000, limited: 1024}
    remaining = [2000000]
    counters = Counter()

    class Private(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            key = self.headers.get("Authorization", "").removeprefix("Bearer ")
            body = files.get(urlsplit(self.path).path)
            if key not in quotas:
                status = 401
            elif body is None:
                status = 404
            elif self.headers.get("If-None-Match") == '"' + digest(body) + '"':
                status = 304
            elif len(body) > min(quotas[key], remaining[0]):
                status = 429
            else:
                status = 200
                remaining[0] -= len(body)
                quotas[key] -= len(body)
            counters[status] += 1
            self.send_response(status)
            self.send_header("Cache-Control", "private, max-age=0, must-revalidate")
            if status == 200:
                self.send_header("ETag", '"' + digest(body) + '"')
                self.send_header("Content-Type", "application/gzip" if self.path.endswith(".gz") else
                                 "text/plain" if self.path.endswith(".txt") else "application/json")
            else:
                body = b""
            if status != 304:
                self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if body:
                self.wfile.write(body)

    with HTTPServer(("127.0.0.1", 0), Private) as host:
        thread = Thread(target=host.serve_forever, daemon=True)
        thread.start()

        def get(path, status=200, key=token, etag=None):
            conn = http.client.HTTPConnection(*host.server_address, timeout=4)
            headers = {"Authorization": "Bearer " + key} if key else {}
            if etag:
                headers["If-None-Match"] = '"' + etag + '"'
            conn.request("GET", "/v1/" + path, headers=headers)
            response = conn.getresponse()
            payload = response.read()
            conn.close()
            assert response.status == status, (response.status, status)
            assert status == 200 or not payload
            return payload

        get("manifest.json", 401, "")
        get("archive.jsonl.gz", 401, "invalid")
        get("archive.jsonl.gz", 429, limited)
        for path in ["", "../candidates", "api/search", "records/absent", "../local-test-only"]:
            get(path, 404)
        discovery = get("llms.txt")
        raw = get("manifest.json")
        get("manifest.json?x=1", 304, etag=digest(raw))
        info = json.loads(raw)
        catalog = get("catalog.jsonl.gz")
        bulk = get("archive.jsonl.gz")
        for name, data in [("catalog.jsonl.gz", catalog), ("archive.jsonl.gz", bulk)]:
            assert info["files"][name] == {"sha256": digest(data), "bytes": len(data)}
        entries = [json.loads(line) for line in gzip.decompress(catalog).splitlines()]
        assert len(entries) == 1000
        sizes = []
        for item in entries:
            data = get(item["path"])
            sizes.append(len(data))
            assert len(data) == item["bytes"] and digest(data) == item["sha256"]
            record = json.loads(data)
            assert record["chunks"] == [] and record["title"] == item["title"]
            assert set(record) == {"id", "naid", "title", "url", "agency", "chunks"}
        transferred = 2000000 - remaining[0]
        remaining[0] = 0
        assert quotas[token] > len(bulk)
        get("archive.jsonl.gz", 429)
        before = counters.copy()
        path = work / "bulk.gz"
        path.write_bytes(bulk)
        library = Library(path, digest(bulk))
        matched = []
        for entry in entries:
            assert library.search(entry["id"])[0]["url"] == entry["url"]
            assert library.search(entry["agency"])
            results = library.search(entry["title"], 25)
            if any(row["url"] == entry["url"] for row in results[:10]):
                matched.append(entry)
            assert library.read(entry["id"], 0) is None
        assert len(matched) >= 990
        asyncio.run(compatibility(path, digest(bulk), matched[::50]))
        assert before == counters
        host.shutdown()
        thread.join()
        print("MEASURED", json.dumps(dict(records=len(entries), chunks=0, titles_top10=len(matched),
              agencies=len(set(e["agency"] for e in entries)), status=dict(counters),
              discovery=len(discovery), manifest=len(raw), catalog=len(catalog), bulk=len(bulk),
              single_total=sum(sizes), minimum=min(sizes), maximum=max(sizes),
              total_body_bytes=transferred, local_searches=3000, local_lookups=1000,
              extra_http=0, external_interfaces=0)))


with tempfile.TemporaryDirectory() as temp:
    run(Path(temp))
