"""Create an editable Thai learning handbook from the task's Markdown sources.

This builds documentation only; it does not create or configure the housing app.
Run using the Python runtime returned by load_workspace_dependencies.
"""
from __future__ import annotations

import ast
import csv
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "Doc/handbook-261019"
QA = ROOT / "tmp/handbook-261019"
FINAL = OUT / "workforce-housing-learning-handbook.docx"
FONT = "TH Sarabun New"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def child(parent, name, attrs=None):
    e = parent.find(qn("w:" + name))
    if e is None:
        e = OxmlElement("w:" + name)
        parent.append(e)
    for k, v in (attrs or {}).items():
        e.set(qn("w:" + k), str(v))
    return e


def set_font(run, size=None, bold=None, color="000000", code=False):
    run.font.name = FONT
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    run.font.color.rgb = RGBColor.from_string(color)
    rpr = run._r.get_or_add_rPr()
    rf = child(rpr, "rFonts", {
        "ascii": FONT,
        "hAnsi": FONT,
        "eastAsia": FONT, "cs": FONT,
    })
    for attr in list(rf.attrib):
        if "theme" in attr.lower():
            del rf.attrib[attr]
    if size is not None:
        child(rpr, "szCs", {"val": round(size * 2)})
    child(rpr, "lang", {"val": "th-TH", "eastAsia": "th-TH"})


def field(paragraph, code, display=""):
    r = paragraph.add_run()
    set_font(r)
    b = OxmlElement("w:fldChar")
    b.set(qn("w:fldCharType"), "begin")
    ins = OxmlElement("w:instrText")
    ins.set(qn("xml:space"), "preserve")
    ins.text = " " + code + " "
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    t = OxmlElement("w:t")
    t.text = display
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for e in (b, ins, sep, t, end):
        r._r.append(e)


def add_link(p, label, url):
    rel = p.part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), rel)
    r = OxmlElement("w:r")
    pr = OxmlElement("w:rPr")
    child(pr, "rFonts", {"ascii": FONT, "hAnsi": FONT, "cs": FONT})
    child(pr, "color", {"val": "000000"})
    child(pr, "u", {"val": "single"})
    child(pr, "sz", {"val": "26"})
    r.append(pr)
    t = OxmlElement("w:t")
    t.text = label
    r.append(t)
    h.append(r)
    p._p.append(h)


def inline(p, text, size=None, bold=False):
    parts = re.split(r"(https?://\S+)", text)
    for part in parts:
        if part.startswith(("https://", "http://")):
            add_link(p, part, part)
        elif part:
            set_font(p.add_run(part), size, bold)


def style(doc, name, size, bold=False):
    s = doc.styles[name] if name in doc.styles else doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    s.font.name = FONT
    s.font.size = Pt(size)
    s.font.bold = bold
    s.font.color.rgb = RGBColor(0, 0, 0)
    pr = s.element.get_or_add_rPr()
    rf = child(pr, "rFonts", {"ascii": FONT, "hAnsi": FONT, "eastAsia": FONT, "cs": FONT})
    for attr in list(rf.attrib):
        if "theme" in attr.lower():
            del rf.attrib[attr]
    child(pr, "szCs", {"val": round(size * 2)})
    ppr = s.element.get_or_add_pPr()
    for border in list(ppr.findall(qn("w:pBdr"))):
        ppr.remove(border)
    child(pr, "lang", {"val": "th-TH", "eastAsia": "th-TH"})
    return s


def setup(doc):
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin, sec.right_margin = Cm(2.5), Cm(2.25)
    sec.top_margin, sec.bottom_margin = Cm(2.1), Cm(2.0)
    sec.footer_distance = Cm(0.8)
    sec.different_first_page_header_footer = True
    normal = style(doc, "Normal", 16)
    normal.paragraph_format.line_spacing = 1.03
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.widow_control = True
    for name, size in (("Title", 25), ("Subtitle", 18), ("Heading 1", 20), ("Heading 2", 17), ("Heading 3", 16)):
        s = style(doc, name, size, name != "Subtitle")
        s.paragraph_format.keep_with_next = True
        s.paragraph_format.space_before = Pt(8)
        s.paragraph_format.space_after = Pt(5)
        s.paragraph_format.line_spacing = 1.05
    doc.styles["Heading 1"].paragraph_format.page_break_before = True
    style(doc, "FrontMatter", 20, True).paragraph_format.space_after = Pt(10)
    style(doc, "Reference", 13).paragraph_format.space_after = Pt(6)
    code = style(doc, "Code Sample", 14)
    code.paragraph_format.line_spacing = Pt(16)
    code.paragraph_format.left_indent = Cm(0.25)
    code.paragraph_format.right_indent = Cm(0.1)
    code.paragraph_format.space_after = Pt(6)
    style(doc, "Caption", 13).paragraph_format.keep_with_next = True
    for name in ("TOC 1", "TOC 2", "TOC Heading"):
        s = style(doc, name, 15 if name != "TOC Heading" else 20, name == "TOC Heading")
        s.paragraph_format.space_after = Pt(3)
        s.paragraph_format.line_spacing = 1.02
    for name in ("Header", "Footer"):
        style(doc, name, 12)
    p = sec.footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    inline(p, "คู่มือพัฒนาโครงการบ้านพักพนักงาน  ", 12)
    field(p, "PAGE", "1")
    settings = doc.settings.element
    child(settings, "updateFields", {"val": "true"})
    # Long Thai paragraphs must remain ragged-right, with no forced justification.
    doc.core_properties.title = "คู่มือเตรียมความรู้และฝึกพัฒนาโครงการบ้านพักพนักงาน"
    doc.core_properties.subject = "SCG Thung Song workforce housing learning and practice manual"
    doc.core_properties.author = ""
    doc.core_properties.keywords = "workforce housing, Thai, learning handbook, CP-SAT, LLM"


def cover(doc):
    doc.add_paragraph().paragraph_format.space_after = Pt(28)
    p = doc.add_paragraph(style="Title")
    pb = child(p._p.get_or_add_pPr(), "pBdr")
    for edge in ("top", "bottom", "left", "right", "between"):
        child(pb, edge, {"val": "nil"})
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    inline(p, "คู่มือเตรียมความรู้และฝึกพัฒนาโครงการบ้านพักพนักงาน", 25, True)
    p = doc.add_paragraph(style="Subtitle")
    inline(p, "ระบบบริหารจัดการที่พักอาศัยสวัสดิการพนักงานด้วยปัญญาประดิษฐ์", 18)
    p = doc.add_paragraph()
    inline(p, "กรณีศึกษา SCG ทุ่งสง", 18, True)
    p.paragraph_format.space_after = Pt(22)
    for txt in (
        "เริ่มจากกฎและข้อมูล ไปสู่เว็บ ฐานข้อมูล การจัดกลุ่ม การจัดสรรหลายวัตถุประสงค์ และการสกัดข้อความแจ้งซ่อม",
        "มีตัวเลือกเครื่องมือและอุปกรณ์ตามลักษณะงาน พร้อมตัวอย่างคำนวณ แล็บต่อเนื่อง และเกณฑ์ตรวจความพร้อม",
        "24 บท 18 แล็บ และภาคผนวกสำหรับใช้อ้างอิงระหว่างพัฒนา",
    ):
        doc.add_paragraph(txt)
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(22)
    inline(p, "อ้างอิงข้อเสนอฉบับแก้ไขวันที่ 18 ตุลาคม 2569", 15)
    doc.add_paragraph("จัดทำวันที่ 19 ตุลาคม 2569")
    doc.add_page_break()
    doc.add_paragraph("สารบัญ", style="FrontMatter")
    doc.add_paragraph("เลือกหัวข้อในสารบัญเพื่อไปยังบทที่ต้องการ ใน Word ใช้แถบนำทางเพื่อดูหัวข้อย่อยและแล็บได้")
    p = doc.add_paragraph()
    field(p, 'TOC \\o "1-1" \\h \\z', "สารบัญจะปรับเลขหน้าจากเอกสารฉบับจัดหน้า")


def table(doc, data, num):
    header = data[0]
    cols = len(header)
    p = doc.add_paragraph(f"ตารางที่ {num}", style="Caption")
    p.paragraph_format.space_before = Pt(3)
    t = doc.add_table(rows=1, cols=cols)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    width = 16.25
    if cols == 2:
        fractions = [.29, .71]
    elif cols == 4 and header[-1] == "ระดับ":
        fractions = [.23, .31, .36, .10]
    elif cols == 4 and header[0] == "ช่วง":
        fractions = [.08, .24, .29, .39]
    elif cols == 4:
        fractions = [.20, .28, .29, .23]
    elif cols == 3 and header[0] == "รหัส":
        fractions = [.10, .31, .59]
    else:
        fractions = [.25, .36, .39]
    widths = [width * f for f in fractions]
    for col, w in zip(t.columns, widths):
        col.width = Cm(w)
    borders = child(t._tbl.tblPr, "tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        child(borders, edge, {"val": "single", "sz": "4", "color": "D9D9D9"})
    glossary = header[0] == "คำ"
    margins = child(t._tbl.tblPr, "tblCellMar")
    for edge, val in (("top", 45 if glossary else 75), ("bottom", 45 if glossary else 75), ("left", 95), ("right", 95)):
        child(margins, edge, {"w": val, "type": "dxa"})
    for ri, values in enumerate(data):
        cells = t.rows[0].cells if ri == 0 else t.add_row().cells
        row = t.rows[ri]
        trpr = row._tr.get_or_add_trPr()
        child(trpr, "cantSplit")
        if ri == 0:
            child(trpr, "tblHeader")
        for ci, (cell, value) in enumerate(zip(cells, values)):
            cell.width = Cm(widths[ci])
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            fill = "24435B" if ri == 0 else ("F3F6F8" if ri % 2 == 0 else "FFFFFF")
            child(cell._tc.get_or_add_tcPr(), "shd", {"fill": fill, "val": "clear"})
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.0 if glossary else 1.05
            p.paragraph_format.keep_with_next = ri == 0
            if (cols == 4 and header[-1] == "ระดับ" and ci == 3) or (ci == 0 and header[0] in ("รหัส", "ช่วง")):
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            font_size = 13.5 if glossary else 14
            inline(p, value, font_size, ri == 0)
            for r in p.runs:
                set_font(r, font_size, ri == 0, "FFFFFF" if ri == 0 else "000000")
    after = doc.add_paragraph()
    after.paragraph_format.space_after = Pt(2)
    after.paragraph_format.space_before = Pt(0)
    after.paragraph_format.line_spacing = .5
    set_font(after.add_run(""), 3)


def parse(doc, text):
    lines = text.splitlines()
    i = 0
    table_num = 0
    compact_chapter = False
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("```"):
            lang = line[3:].strip()
            block = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                block.append(lines[i])
                i += 1
            p = doc.add_paragraph(style="Code Sample")
            p.paragraph_format.keep_together = len(block) <= 15
            for j, value in enumerate(block):
                r = p.add_run(value)
                set_font(r, 14, code=True)
                if j < len(block) - 1:
                    r.add_break()
            i += 1
            continue
        if line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                values = [x.strip() for x in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-+:?", x) for x in values):
                    rows.append(values)
                i += 1
            table_num += 1
            table(doc, rows, table_num)
            continue
        h = re.match(r"^(#{1,3}) (.+)$", line)
        if h:
            if len(h[1]) == 1:
                number_match = re.match(r"(\d+) ", h[2])
                compact_chapter = bool(number_match and int(number_match[1]) in (6, 12))
            p = doc.add_paragraph(h[2], style=f"Heading {len(h[1])}")
            p.paragraph_format.keep_with_next = True
            i += 1
            continue
        number = re.match(r"^(\d+)\. (.+)$", line)
        ref = re.match(r"^\[(P\d+|R\d+[A-Z]?)\]", line)
        p = doc.add_paragraph(style="Reference" if ref else None)
        if compact_chapter:
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.0
        if number:
            p.paragraph_format.left_indent = Cm(.55)
            p.paragraph_format.first_line_indent = Cm(-.5)
            p.paragraph_format.space_after = Pt(3)
        inline(p, line, 13 if ref else None)
        i += 1
    return table_num


def checks(text):
    chapters = re.findall(r"^# (\d+) ", text, re.M)
    labs = re.findall(r"^## (L\d\d) ", text, re.M)
    assert chapters == [str(i) for i in range(1, 25)], chapters
    assert labs == [f"L{i:02}" for i in range(1, 19)], labs
    assert len(re.findall(r"^# ภาคผนวก ", text, re.M)) == 5
    required = [f"SW{i:02}" for i in range(1, 8)] + [f"AI{i:02}" for i in range(1, 7)] + [f"IN{i:02}" for i in range(1, 4)]
    assert all(re.search(r"\| " + code + r" \|", text) for code in required)
    pending = []
    for n, line in enumerate(text.splitlines(), 1):
        if line.startswith("|"):
            count = len(line.split("|")) - 2
            if pending and n == pending[-1][0] + 1:
                assert count == pending[-1][1], (n, count, pending[-1])
            pending.append((n, count))
        else:
            pending = []
    defs = set(re.findall(r"^\[((?:R|P)\d+[A-Z]?)\]", text, re.M))
    uses = set(re.findall(r"\[((?:R|P)\d+[A-Z]?)\]", text))
    assert uses <= defs, uses - defs
    code_blocks = re.findall(r"```(\w*)\n(.*?)\n```", text, re.S)
    for lang, block in code_blocks:
        if lang == "python":
            ast.parse(block)
        elif lang == "json":
            json.loads(block)
        elif lang == "csv":
            data = list(csv.reader(io.StringIO(block)))
            assert all(len(row) == len(data[0]) for row in data)
    assert not re.search(r"TODO|TBD|\[ADD:|turn\d+(search|view)|", text)
    assert len(re.findall(r"^\| (SW\d\d|AI\d\d|IN\d\d) \|", text, re.M)) == 16
    return {"chapters": 24, "labs": 18, "appendices": 5, "function_rows": 16,
            "references": len(defs), "code_blocks": len(code_blocks), "characters": len(text)}


def main():
    QA.mkdir(parents=True, exist_ok=True)
    source_paths = [
        ROOT / "Doc/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx",
        ROOT / "Doc/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx",
        ROOT / "Doc/Draft/revised-261018/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx",
        ROOT / "Doc/Draft/Proposal-AI-Driven-Workforce-Housing-Management-MK_261018_164819.pdf",
    ]
    hashes = {str(p.relative_to(ROOT)): sha(p) for p in source_paths}
    text = "\n\n".join(p.read_text(encoding="utf-8") for p in sorted((OUT / "source").glob("*.md")))
    result = checks(text)
    (OUT / "handbook.md").write_text(text, encoding="utf-8")
    doc = Document()
    setup(doc)
    cover(doc)
    result["tables"] = parse(doc, text)
    doc.save(FINAL)
    with ZipFile(FINAL) as z:
        xml = z.read("word/document.xml").decode("utf-8")
        assert xml.count("<w:tblHeader") == result["tables"]
        assert "TOC" in xml and "PAGE" not in xml  # PAGE is in the footer part.
    assert hashes == {str(p.relative_to(ROOT)): sha(p) for p in source_paths}
    result.update({"output": str(FINAL), "source_hashes": hashes,
                   "verified": "structure, references, code syntax and source preservation; render pending"})
    (QA / "build-validation.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k != "source_hashes"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
