"""Render only the selected public scans for comparison in private staging."""
import base64
import json
import sys
from pathlib import Path

from ocr_january import cmd, get_pdfs, groups

PAGES = {
  "f14d868b9932216a1e58a33a89d74734f0db7b251d611e80431c43fc1a96f557": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26],
  "3d1aa2114a4d24185be639cb95e27a6e4c58c28950b1652b954e6ff332bc6966": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
  "442fc658d76b67d53503e79049d1327bc1870f34030aac41e2f05281f15c7a60": [43],
  "330ea2730500fd2482c3d967be3b8f72e2793b565a04b7316b44f5c99a260042": [103],
  "79ca1a4831c9858b77d5a6744d6fde926c86c7608aa9a86f3405fd35698aa515": [2, 49, 127],
  "b6cfa5e23428d5dc7119b19fb0963b1b898189085fed5a4b901d07429c87bda5": [80],
  "02a4b616e8245e28fc3178b30ec3e5d82009f628a7f3fd84fd6f20abb044a671": [130],
  "ad4d499d19b0ee313507940b02cfcfc284bc424aed677c0bca982e981a4ef85a": [36, 92],
  "0add52007337858c6684d92fbb722107c2a279f9eaef8fccb1b543126d779c3f": [5],
  "312ff7f28663d113b40417875e9bfca5f8e3ad6627756ea87c65ed4f83af4c84": [140],
  "e9f51e64215dbcb48fafe925309c8c2831c21ab0e180f5eff55583833966c6b5": [61, 201],
  "9c42714f4edc2cabfc3302574cc426cc12c0df623d0dc51a5912e706d348470c": [246, 248],
  "91dad0ee6fc67535c676720b858b49f7d900c42e2e0489a4b07bb634caf233b3": [15],
  "00237d89ab09658ea257a4a388557bb6a549337ecae4aa22461a800a77c9619a": [65],
  "19b08ce59fe4fbfcb1ba821825ced45bf2a4cfa26761dbc9e8f079f5696c1e6d": [119],
  "e489624455ff69f83ca8959dd4a3b2d64ed49dc04c92d47ac9168ce6469406a3": [97],
  "c7a06b8b09d10342aeb5f2997d0c646e0d1a746e133dd8be5cffdddcf806471d": [107, 249, 306, 423],
  "72787eaa4e8189177a30e8e20de9d62fe0a1c3e3cbdf28cc1dd50ba0e99a4e82": [4, 7, 36, 220],
  "321d5b6df72e451c115998db4b8a3ec1fd07e81cfcb6f46c7cee3c53a1735d6f": [243],
  "f308e13a2602ee74a1787ffa67f5de0d03de170f75ec3ca3e573ee28c3673e3a": [51, 63, 71, 343]
}


def selection():
    files = [f for batch in groups() for f in batch if f["pdf_sha256"] in PAGES]
    if len(files) != 20 or sum(map(len, PAGES.values())) != 74:
        raise ValueError("Changed review scope")
    for row in files:
        numbers = PAGES[row["pdf_sha256"]]
        if (row["match_status"] != "metadata_only" or not row["rif"].startswith("124-")
                or numbers != sorted(set(numbers)) or not 1 <= numbers[0] <= numbers[-1] <= row["pages"]):
            raise ValueError("Invalid PDF selection")
    return files


def render(directory):
    for row in selection():
        sha = row["pdf_sha256"]
        for n in PAGES[sha]:
            data = cmd(["pdftoppm", "-jpeg", "-jpegopt", "quality=79", "-scale-to", "1550",
                        "-f", str(n), "-l", str(n), "-singlefile", str(directory / (sha + ".pdf"))])
            if not data.startswith(b"\xff\xd8"):
                raise ValueError("Missing render")
            print(json.dumps(dict(pdf_sha256=sha, page_num=n, detail=base64.b64encode(data).decode("ascii"))))


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        get_pdfs(selection(), Path(sys.argv[2]))
    elif sys.argv[1] == "render":
        render(Path(sys.argv[2]))
    elif sys.argv[1] == "check":
        selection()
    else:
        raise ValueError("Unexpected command")
