import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import nara_release_review as review


class InventoryTests(unittest.TestCase):
    def test_preserves_case_and_decodes_link(self):
        names = ["124-10185-10099.PDF", "124-10185-10099.pdf", "104-10004-10143 (C06932208).pdf"]
        html = "<table>" + "".join(
            f'<tr><td><a href="{review.PREFIX}2025/0318/{review.quote(n)}">{n}</a></td>'
            '<td><span>03/18/2025</span></td></tr>' for n in names) + "</table>"
        rows = review.parse(html.encode())
        self.assertEqual(list(rows), names)
        self.assertIn("%20", rows[names[2]][1])
        self.assertEqual(len({x[1] for x in rows.values()}), 3)
        with self.assertRaises(ValueError):
            review.parse((html + html).encode())

    def test_rejects_ambiguous_or_untrusted_input(self):
        name = "124-10185-10099.pdf"
        for path in ["//other.example/" + name, "/files/unrelated/" + name,
                     review.PREFIX + "../" + name, review.PREFIX + name.upper(),
                     review.PREFIX + name + "?part=1", review.PREFIX + "%2E%2E/" + name]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                review.pdf_url(name, path)
        for html in (b"", b"<tr><td>124-10185-10099.pdf</td></tr>"):
            with self.assertRaises(ValueError):
                review.parse(html)

    def test_image_only_is_not_a_text_match(self):
        self.assertIsNone(review.text_hash("\f\n"))
        self.assertIsNone(review.token_score("", "some text"))
        self.assertEqual(review.token_score("CIA file CIA", "CIA file"), 0.8)
        self.assertEqual(review.token_score("123 CIA", "cia 123"), 1)
        self.assertEqual(review.token_score("ABC", "DEF"), 0)

    def test_drift_is_independent_of_row_order(self):
        ref = {"a": ("date", None), "b": ("date", None)}
        self.assertFalse(any(review.compare(dict(reversed(list(ref.items()))), ref).values()))
        self.assertEqual(review.compare({"b": ("new", None), "c": ("date", None)}, ref),
                         {"added": ["c"], "removed": ["a"], "changed_dates": ["b"]})

    def test_checked_in_snapshot(self):
        rows = review.baseline()
        self.assertEqual(len(rows), 2709)
        self.assertEqual(len({name[:15] for name in rows}), 2688)
        self.assertEqual(sum(batch is not None for _, batch in rows.values()), 140)
        with (review.BASELINE.parent / "review-queue.tsv").open(encoding="utf8") as f:
            queue = list(csv.DictReader(f, delimiter="\t"))
        self.assertEqual(len(queue), 542)
        self.assertEqual(len({r["file_name"] for r in queue}), 542)
        for row in queue:
            name = row["file_name"]
            self.assertEqual(row["leading_rif"], name[:15])
            self.assertEqual(row["candidate_batch"], rows[name][1] or "unassigned")
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "bundle"
            subprocess.run([sys.executable, review.__file__, "--baseline", "--out", str(out)], check=True)
            summary = json.loads((out / "review.json").read_text())
            self.assertFalse(any(summary["changes"].values()))
            sql = (out / "review.sql").read_text()
            self.assertNotIn("json_query_array(@inventory)", sql)
            self.assertNotRegex(sql.lower(), r"\b(create|replace|update|delete|insert|truncate|merge|drop|execute)\b")
            self.assertEqual(sql.count(";"), 1)


if __name__ == "__main__":
    unittest.main()
