import asyncio
import gzip
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from archive import Library, build, digest, encode, project


class ArchiveTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.source = self.root / "source"
        self.approvals = self.root / "approved"
        self.release = self.root / "release"
        self.rows = [
            {"document_id": "demo/a", "naid": "777", "title": "Synthetic memo",
             "internal": "DO-NOT-SHIP", "chunks": [
                 {"chunk_order": 0, "chunk_text": "A   B\nPilot phrase"},
                 {"chunk_order": -1, "chunk_text": "Cover", "private": "DO-NOT-SHIP"}]},
            {"document_id": "b", "agency": "Example", "title": "Metadata only", "start_date": "1963-11-22"},
        ]
        self.allow = [{"id": r["document_id"], "access": scope,
                       "sha256": digest(encode(project(r)))}
                      for r, scope in zip(self.rows, ["transcript", "metadata"])]

    def package(self, destination=None):
        self.source.write_bytes(b"".join(map(encode, self.rows)))
        self.approvals.write_bytes(b"".join(map(encode, self.allow)))
        return build(self.source, self.approvals, destination or self.release)

    def library(self):
        manifest = self.package()
        return Library(self.release / "archive.jsonl.gz", manifest["files"]["archive.jsonl.gz"]["sha256"])

    def test_static_release(self):
        manifest = self.package()
        self.assertEqual((manifest["records"], manifest["chunks"]), (2, 2))
        index = gzip.decompress((self.release / "catalog.jsonl.gz").read_bytes())
        self.assertNotIn(b"Pilot phrase", index)
        for row in map(json.loads, index.splitlines()):
            record = (self.release / row["path"]).read_bytes()
            self.assertEqual(digest(record), row["sha256"])
            self.assertNotIn(b"DO-NOT-SHIP", record)
        self.rows.reverse()
        self.assertEqual(manifest, self.package(self.root / "second"))
        with self.assertRaises(ValueError):
            self.package()

    def test_fail_closed(self):
        for scope in ["metadata", "other"]:
            self.allow[0]["access"] = scope
            with self.assertRaises(ValueError):
                self.package()
        self.allow[0]["access"] = "transcript"
        self.rows[0]["chunks"][0]["chunk_text"] = "changed"
        with self.assertRaises(ValueError):
            self.package()
        self.rows.pop(0)
        with self.assertRaises(ValueError):
            self.package()
        self.assertFalse(self.release.exists())

    def test_reject_duplicate_chunk_and_bad_checksum(self):
        self.rows[0]["chunks"].append(self.rows[0]["chunks"][0])
        with self.assertRaises(ValueError):
            self.package()
        self.rows[0]["chunks"].pop()
        self.package()
        with self.assertRaises(ValueError):
            Library(self.release / "archive.jsonl.gz", "wrong")

    @patch("socket.socket.connect", side_effect=AssertionError("unexpected network"))
    def test_local(self, _):
        db = self.library()
        self.assertEqual(db.search("pilot phrase")[0]["url"],
                         "https://researchjfk.ai/document/demo%2Fa?chunk=0#chunk-0")
        self.assertEqual(db.read("demo/a", 0)["text"], "A   B\nPilot phrase")
        self.assertEqual(db.read("demo/a", -1)["text"], "Cover")
        self.assertIsNone(db.read("demo/a", 1))
        self.assertIsNone(db.search("Metadata only")[0]["chunk"])
        self.assertEqual(db.search("777")[0]["id"], "demo/a")
        self.assertEqual(db.search("1963-11-22")[0]["id"], "b")
        self.assertEqual(db.search("absent"), [])
        with self.assertRaises(ValueError):
            db.search("pilot", 26)

    @unittest.skipUnless(os.getenv("TEST_ARCHIVE_MCP") == "1", "optional MCP adapter")
    def test_stdio(self):
        from mcp import ClientSession, StdioServerParameters
        from mcp.client.stdio import stdio_client
        import sys
        checksum = self.package()["files"]["archive.jsonl.gz"]["sha256"]

        async def run():
            params = StdioServerParameters(command=sys.executable, args=[
                str(Path(__file__).with_name("server.py")),
                str(self.release / "archive.jsonl.gz"), checksum])
            async with stdio_client(params) as (reader, writer):
                async with ClientSession(reader, writer) as client:
                    await client.initialize()
                    self.assertEqual({t.name for t in (await client.list_tools()).tools},
                                     {"search_archive", "read_passage"})
                    results = await client.call_tool("search_archive", {"phrase": "pilot phrase"})
                    self.assertFalse(results.isError)
                    self.assertIn("chunk=0#chunk-0", str(results.content))
                    for phrase, expected in [("777", "demo/a"), ("1963-11-22", "Metadata only")]:
                        match = await client.call_tool("search_archive", {"phrase": phrase})
                        self.assertFalse(match.isError)
                        self.assertIn(expected, str(match.content))
                    result = await client.call_tool("read_passage", {"document_id": "demo/a", "chunk": 0})
                    self.assertFalse(result.isError)
                    self.assertIn("Pilot phrase", str(result.content))
        asyncio.run(run())


if __name__ == "__main__":
    unittest.main()
