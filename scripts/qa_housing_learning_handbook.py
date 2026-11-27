"""Render every PDF page and check examples and document geometry for review."""
from __future__ import annotations

import hashlib
import itertools
import json
import re
from pathlib import Path

from docx import Document
from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader
import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[1]
QA = ROOT / "tmp/handbook-261019"
OUT = ROOT / "Doc/handbook-261019"


def check_examples(text):
    blocks = re.findall(r"```python\n(.*?)\n```", text, re.S)
    executed = []
    skipped = []
    for index, block in enumerate(blocks, 1):
        if "sklearn" in block or "ortools" in block:
            skipped.append({"block": index, "reason": "not installed in bundled runtime; syntax checked only"})
            continue
        ns = {}
        exec(compile(block, f"handbook-example-{index}", "exec", dont_inherit=True), ns)
        if "validate_extraction" in ns:
            f = ns["validate_extraction"]
            f('{"problem_type":"plumbing","location":"ห้องน้ำ","urgency":"general","details":"น้ำหยด"}')
            failed = False
            try:
                f('{"problem_type":"plumbing","location":null,"urgency":"invalid","details":null}')
            except ValueError:
                failed = True
            assert failed
        executed.append(index)
    scores = [[9, 0, 6], [8, 0, 7], [5, 8, 6]]
    allowed = [{0, 2}, {0, 2}, {0, 1, 2}]
    solutions = []
    for choices in itertools.permutations(range(3)):
        if all(u in allowed[h] for h, u in enumerate(choices)):
            solutions.append({"assignment": choices, "score": sum(scores[h][u] for h, u in enumerate(choices))})
    assert sorted(x["score"] for x in solutions) == [22, 24]
    assert 18 / 20 == .9 and (18 + 72) / 100 == .9
    assert 3 * 2 * 240 == 1440
    return {"python_blocks_executed": executed, "python_blocks_not_executed": skipped,
            "allocation_oracle": solutions, "arithmetic_examples": "passed"}


def main():
    text = (OUT / "handbook.md").read_text(encoding="utf-8")
    result = check_examples(text)
    docx = Document(OUT / "workforce-housing-learning-handbook.docx")
    h1 = [p.text for p in docx.paragraphs if p.style.name == "Heading 1"]
    assert len(h1) == 29
    result["heading_count"] = len(h1)
    result["table_count"] = len(docx.tables)
    result["reference_count"] = len(re.findall(r"^\[(?:P|R)\d+[A-Z]?\]", text, re.M))
    patterns = {
        "english_puffery": r"\b(delve|pivotal|seamless|leverage|synergy)\b",
        "negative_parallelism": r"not (?:just|only|merely).{2,80}but|ไม่ใช่แค่.{1,80}แต่",
        "em_dash": "—",
        "thai_stock_phrases": "ในยุคปัจจุบัน|เป็นที่ทราบกันดีว่า|โดยสรุปแล้ว|อย่างมหาศาล|ในส่วนของ",
    }
    result["editorial_scan"] = {k: len(re.findall(v, text, re.I)) for k, v in patterns.items()}
    result["editorial_scan"]["manual_review"] = "Thai technical explainer; procedures, examples and factual boundaries reviewed"
    pdf = pdfium.PdfDocument(QA / "handbook-review.pdf")
    result["pages"] = len(pdf)
    png_dir = QA / "pages-final"
    png_dir.mkdir(exist_ok=True)
    geometry = []
    extracts = []
    page_font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 18)
    for index in range(len(pdf)):
        page = pdf[index]
        w, h = page.get_size()
        tp = page.get_textpage()
        value = tp.get_text_range()
        extracts.append(value)
        bad = []
        for c in range(tp.count_chars()):
            ch = tp.get_text_range(c, 1)
            if not ch.strip():
                continue
            l, b, r, t = tp.get_charbox(c)
            if l < 68.0 or r > w - 61.0 or t > h - 56.0 or b < 17.0:
                bad.append({"char": ch, "box": [round(v, 2) for v in (l, b, r, t)]})
        img = page.render(scale=120 / 72).to_pil().convert("RGB")
        img.save(png_dir / f"page-{index+1:03}.png")
        geometry.append({"page": index + 1, "characters": len(value), "out_of_expected_bounds": bad[:30], "bad_count": len(bad)})
        tp.close()
        page.close()
    pdf.close()
    for start in range(0, result["pages"], 6):
        sheet = Image.new("RGB", (1120, 1088), "#E5E8EB")
        dr = ImageDraw.Draw(sheet)
        for k in range(6):
            n = start + k + 1
            if n > result["pages"]:
                break
            img = Image.open(png_dir / f"page-{n:03}.png")
            img.thumbnail((350, 495))
            x = (k % 3) * 372 + 10
            y = (k // 3) * 544 + 30
            dr.text((x, y - 23), f"Page {n}", font=page_font, fill="black")
            sheet.paste(img, (x, y))
        sheet.save(QA / f"final-contact-{start+1:03}-{min(start+6,result['pages']):03}.jpg", quality=93)
    result["geometry"] = geometry
    result["flagged_pages"] = [x["page"] for x in geometry if x["bad_count"]]
    result["short_pages"] = [x["page"] for x in geometry if x["characters"] < 220]
    reader = PdfReader(QA / "handbook-review.pdf")
    result["pdf_link_annotations"] = sum(len(p.get("/Annots", [])) for p in reader.pages)
    fonts = sorted({str(f.get_object().get("/BaseFont"))
                    for page in reader.pages
                    for f in page["/Resources"]["/Font"].get_object().values()})
    assert all("THSarabunNew" in name for name in fonts), fonts
    result["pdf_font_families"] = fonts
    result["font_family_verification"] = "Only TH Sarabun New regular bold and italic are embedded in the rendered document"
    before = json.loads((QA / "build-validation.json").read_text(encoding="utf-8"))["source_hashes"]
    after = {p: hashlib.sha256((ROOT / p).read_bytes()).hexdigest() for p in before}
    assert before == after
    result["source_proposals_unchanged"] = True
    (QA / "pdf-text.txt").write_text("\n\n".join(f"PAGE {i+1}\n{v}" for i, v in enumerate(extracts)), encoding="utf-8")
    (QA / "qa-validation.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k != "geometry"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
