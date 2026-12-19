"""Offline checks. Never fetch a source or open a database."""
import unittest
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory

import ocr_january as ocr
from nara_release_review import digest


class January(unittest.TestCase):
    def test_shards(self):
        shards = ocr.groups()
        rows = [r for batch in shards for r in batch]
        self.assertEqual([len(shards[0]), len(rows), len(shards[-1])], [12, 140, 4])
        self.assertEqual(len({r["rif"] for r in rows}), 139)
        self.assertEqual(len({r["pdf_sha256"] for r in rows}), 140)
        self.assertEqual({r["match_status"] for r in shards[0]}, {"absent_rif"})
        self.assertTrue(all(r["match_status"] == "metadata_only" for s in shards[1:12] for r in s))
        self.assertEqual(sum(r["pages"] for r in shards[0]), 713)
        self.assertEqual(sum(r["pages"] for r in shards[-1]), 796)
        self.assertEqual(sum(r["pages"] for r in rows), 11022)

    @patch("ocr_january.download", return_value=b"%PDF-changed")
    def test_source_change(self, download):
        with TemporaryDirectory() as d:
            with self.assertRaises(ValueError):
                ocr.get_pdfs(ocr.groups()[0][:1], Path(d) / "pdf")

    @patch("ocr_january.cmd")
    def test_word_lines(self, cmd):
        cmd.return_value = (b"header\n5\t1\t1\t1\t1\t1\t0\t0\t0\t0\t90\tfirst\n"
                            b"5\t1\t1\t1\t1\t2\t0\t0\t0\t0\t80\tline\n"
                            b"5\t1\t1\t2\t1\t1\t0\t0\t0\t0\t70\tsecond\n")
        self.assertEqual(ocr.recognize(b"P5", 3), ("first line\nsecond", 3, 80.0))

    @patch("ocr_january.cmd", return_value=b"P5")
    @patch("ocr_january.recognize", return_value=("", 0, None))
    def test_blank_keeps_position(self, recognize, cmd):
        page = ocr.read_page((Path("."), ocr.groups()[0][0], 7))
        self.assertTrue(page["needs_review"])
        self.assertEqual(page["page_num"], 7)
        self.assertEqual(page["text_sha256"], digest(b""))

    @patch("ocr_january.cmd", return_value=b"P5")
    @patch("ocr_january.recognize", side_effect=[("", 0, None), ("Sparse page", 2, 87)])
    def test_sparse_fallback(self, recognize, cmd):
        page = ocr.read_page((Path("."), ocr.groups()[0][0], 2))
        self.assertTrue(page["needs_review"])
        self.assertEqual((page["page_text"], page["psm"]), ("Sparse page", 11))


if __name__ == "__main__":
    unittest.main()
