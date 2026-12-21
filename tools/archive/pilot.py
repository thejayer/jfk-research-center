"""One-shot metadata smoke test. Only the loopback device is available."""
from archive import build, digest, encode, Library
import gzip
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import socket
import tempfile
from threading import Thread
from urllib.parse import urlsplit

assert {device for _, device in socket.if_nameindex()} == {"lo"}
print("Network interfaces: loopback only", flush=True)
fixtures = json.loads(Path(__file__).with_name("pilot-ids.json").read_bytes())
assert len(fixtures) == len(set(row[0] for row in fixtures)) == 100

with tempfile.TemporaryDirectory() as temp:
    base = Path(temp)
    source = base / "source"
    allow = base / "allow"
    release = base / "static"
    source.write_bytes(b"".join(encode(dict(document_id=i, naid=i, agency=a,
        start_date=d, title="JFK record " + i)) for i, a, d, _ in fixtures))
    allow.write_bytes(b"".join(encode(dict(id=i, access="metadata", sha256=h))
        for i, _, _, h in fixtures))
    info = build(source, allow, release)
    assert info["records"] == 100 and info["chunks"] == 0
    assets = {"/" + f.relative_to(release).as_posix(): f.read_bytes()
              for f in release.rglob("*") if f.is_file()}
    assert len(assets) == 104
    assert set(assets) == {"/llms.txt", "/manifest.json", "/catalog.jsonl.gz", "/archive.jsonl.gz"} | {
        "/records/" + row[3] + ".json" for row in fixtures}
    counters = {"bytes": 0, "requests": 0, "limit": 250000}

    class Static(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            counters["requests"] += 1
            body = assets.get(urlsplit(self.path).path)
            if body is None:
                self.send_response(404)
            elif self.headers.get("If-None-Match") == '"' + digest(body) + '"':
                self.send_response(304)
                body = None
            elif counters["bytes"] + len(body) > counters["limit"]:
                self.send_response(429)
                body = None
            else:
                self.send_response(200)
                self.send_header("ETag", '"' + digest(body) + '"')
                self.send_header("Content-Type", "application/gzip" if self.path.endswith(".gz") else
                                 "text/plain" if self.path.endswith(".txt") else "application/json")
                counters["bytes"] += len(body)
            self.send_header("Content-Length", str(len(body or b"")))
            self.end_headers()
            if body:
                self.wfile.write(body)

    with HTTPServer(("127.0.0.1", 0), Static) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()

        def get(path, expected=200, headers=None):
            conn = HTTPConnection(*server.server_address, timeout=3)
            conn.request("GET", path, headers=headers or {})
            response = conn.getresponse()
            data = response.read()
            conn.close()
            assert response.status == expected, (path, response.status)
            if expected != 200:
                assert not data
            return data

        discovery = get("/llms.txt")
        raw = get("/manifest.json")
        manifest = json.loads(raw)
        assert manifest == info
        get("/manifest.json?v=1", 304, {"If-None-Match": '"' + digest(raw) + '"'})
        for missing in ("/", "/api/search?q=test", "/records/unknown.json", "/../source", "/allow"):
            get(missing, 404)
        catalog = get("/catalog.jsonl.gz")
        assert digest(catalog) == info["files"]["catalog.jsonl.gz"]["sha256"]
        rows = [json.loads(line) for line in gzip.decompress(catalog).splitlines()]
        assert len(rows) == 100
        sizes = []
        for entry in rows:
            payload = get("/" + entry["path"])
            sizes.append(len(payload))
            assert digest(payload) == entry["sha256"]
            doc = json.loads(payload)
            assert doc["id"] == entry["id"] and doc["chunks"] == []
            assert set(doc) == {"id", "title", "agency", "naid", "start_date", "url", "chunks"}
        download = base / "download.gz"
        archive = get("/archive.jsonl.gz")
        download.write_bytes(archive)
        before = counters.copy()
        library = Library(download, info["files"]["archive.jsonl.gz"]["sha256"])
        for doc, agency, day, _ in fixtures:
            assert library.search(doc)[0]["url"] == "https://researchjfk.ai/document/" + doc
            assert library.search(agency) and library.search(day)
            assert library.read(doc, 0) is None
        assert before == counters
        counters["limit"] = counters["bytes"]
        get("/archive.jsonl.gz", 429)
        server.shutdown()
        thread.join()
        print("PILOT", json.dumps(dict(records=len(sizes), chunks=0, manifest=len(raw),
              discovery=len(discovery), catalog=len(catalog), bulk=len(archive),
              records_total=sum(sizes), min_record=min(sizes), max_record=max(sizes),
              local_searches=300, local_reads=100, local_http_calls=0,
              total_body_bytes=counters["bytes"], requests=counters["requests"],
              status_checks=[200,304,404,429], external_interfaces=0)))
