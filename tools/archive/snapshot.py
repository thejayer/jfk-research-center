"""Build the private metadata candidate from public spreadsheets. No cloud client."""
from pathlib import Path
from tempfile import TemporaryDirectory

from openpyxl import load_workbook
from archive import build, digest, encode, project


def snapshot(inputs, destination):
    # Short prefixes only select candidates. Validate every group against its
    # independent SHA-256 over ordered, full canonical record digests.
    groups = []
    selectors = set()
    for line in Path(__file__).with_name("selectors.txt").read_text().splitlines():
        prefixes, seal = line.split()
        assert len(prefixes) % 10 == 0
        group = [prefixes[i:i+10] for i in range(0, len(prefixes), 10)]
        groups.append((group, seal))
        selectors.update(group)
    if len(selectors) != 12530:
        raise ValueError("unexpected selector count")
    found = {}
    for batch in ("2017-2018", "2021", "2022", "2023"):
        book = load_workbook(inputs / f"nara-{batch}.xlsx", read_only=True, data_only=True, keep_links=False)
        try:
            for sheet in book.worksheets:
                headers = {}
                for row in sheet.iter_rows(values_only=True):
                    if not headers:
                        names = {str(v).strip(): i for i, v in enumerate(row)}
                        if "Record Number" in names:
                            names["Record Num"] = names["Record Number"]
                        if {"Record Num", "Title", "Originator"} <= names.keys():
                            headers = names
                        continue
                    doc, title, agency = [str(row[headers[k]] or "").strip()
                                          for k in ("Record Num", "Title", "Originator")]
                    if len(doc) != 15 or not title or len(title) > 130 or not agency or len(agency) > 50:
                        continue
                    item = dict(document_id=doc, naid=doc, agency=agency, title=title)
                    pin = digest(encode(project(item)))
                    if pin[:10] in selectors:
                        if pin[:10] in found and found[pin[:10]][0] != pin:
                            raise ValueError("ambiguous candidate")
                        found[pin[:10]] = (pin, item)
        finally:
            book.close()
        print(batch, "cumulative matches", len(found), flush=True)
    if set(found) != selectors:
        raise ValueError("missing candidates, review spreadsheet changes")
    for group, seal in groups:
        if digest("".join(found[k][0] for k in group).encode()) != seal:
            raise ValueError("metadata has changed")
    # Test inputs only. Keep outside the published file tree.
    with TemporaryDirectory() as tmp:
        source = Path(tmp) / "source"
        approvals = Path(tmp) / "test-approvals"
        source.write_bytes(b"".join(encode(item) for _, item in found.values()))
        approvals.write_bytes(b"".join(encode(dict(id=item["document_id"], access="metadata", sha256=h))
                                       for h, item in found.values()))
        return build(source, approvals, destination)


if __name__ == "__main__":
    import sys
    print(snapshot(Path(sys.argv[1]), Path(sys.argv[2])))
