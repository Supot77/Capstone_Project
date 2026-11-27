import docx
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import zipfile

DOC_PATH = r"D:\THE LAST PROJECT\Doc\Draft\revised-261018\Proposal-AI-Driven-Workforce-Housing-Management-MK.docx"

def set_run_fonts(run, font_name, size_pt, bold=False, color_rgb="000000"):
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.color.rgb = RGBColor.from_string(color_rgb)
    
    pr = run._r.get_or_add_rPr()
    rf = pr.find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts')
        pr.append(rf)
    for a in ['ascii', 'hAnsi', 'eastAsia', 'cs']:
        rf.set(qn('w:' + a), font_name)
    for a in list(rf.attrib):
        if 'Theme' in a:
            del rf.attrib[a]
            
    sz = pr.find(qn('w:sz'))
    if sz is None:
        sz = OxmlElement('w:sz')
        pr.append(sz)
    sz.set(qn('w:val'), str(int(size_pt * 2)))
    
    szCs = pr.find(qn('w:szCs'))
    if szCs is None:
        szCs = OxmlElement('w:szCs')
        pr.append(szCs)
    szCs.set(qn('w:val'), str(int(size_pt * 2)))

def set_cell_content(cell, runs_spec, alignment=WD_ALIGN_PARAGRAPH.CENTER, line_spacing_pt=18):
    """
    runs_spec is a list of lines, where each line is a list of (text, font_name, size_pt, bold).
    """
    p0 = cell.paragraphs[0]
    p0.text = ""
    p0.alignment = alignment
    p0.paragraph_format.space_before = Pt(0)
    p0.paragraph_format.space_after = Pt(0)
    p0.paragraph_format.line_spacing = Pt(line_spacing_pt)
    
    for p in cell.paragraphs[1:]:
        p._p.getparent().remove(p._p)
        
    for line_idx, line in enumerate(runs_spec):
        if line_idx > 0:
            p = cell.add_paragraph()
            p.alignment = alignment
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = Pt(line_spacing_pt)
            target_p = p
        else:
            target_p = p0
            
        for text, font_name, size, bold in line:
            r = target_p.add_run(text)
            set_run_fonts(r, font_name, size, bold=bold)

def set_table_widths(t, widths_cm):
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    pr = t._tbl.tblPr
    
    tblW = pr.find(qn('w:tblW'))
    if tblW is not None:
        tblW.set(qn('w:w'), str(round(sum(widths_cm) * 1440 / 2.54)))
        tblW.set(qn('w:type'), 'dxa')
        
    tblGrid = t._tbl.tblGrid
    for gc, w in zip(tblGrid.gridCol_lst, widths_cm):
        gc.set(qn('w:w'), str(round(w * 1440 / 2.54)))
        
    for row in t.rows:
        for c, w in zip(row.cells, widths_cm):
            c.width = Cm(w)
            c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            tcPr = c._tc.get_or_add_tcPr()
            tcW = tcPr.find(qn('w:tcW'))
            if tcW is not None:
                tcW.set(qn('w:w'), str(round(w * 1440 / 2.54)))
                tcW.set(qn('w:type'), 'dxa')

def apply_checkboxes_to_proposal(doc_path=DOC_PATH):
    doc = docx.Document(doc_path)
    
    # ==========================================
    # 1. TABLE 0 (ข้อมูลโครงงาน)
    # Widths: [2.7, 2.2, 9.75] cm -> Total 14.65 cm
    # ==========================================
    t0 = doc.tables[0]
    set_table_widths(t0, [2.7, 2.2, 9.75])
    
    # Row 0 (Header)
    set_cell_content(t0.rows[0].cells[0], [[('จำนวนสมาชิก', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t0.rows[0].cells[1], [[('คะแนนที่ได้', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t0.rows[0].cells[2], [[('ด้านที่เกี่ยวข้อง', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 1 (Data)
    set_cell_content(t0.rows[1].cells[0], [[('3', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t0.rows[1].cells[1], [[('41', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    runs_t0_line1 = [
        ('หลัก  ', 'TH Sarabun New', 16, False),
        ('\u2611 ', 'Segoe UI Symbol', 14, False),
        ('Software   ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('IoT/Embedded   ', 'TH Sarabun New', 16, False),
        ('\u2611 ', 'Segoe UI Symbol', 14, False),
        ('AI', 'TH Sarabun New', 16, False),
    ]
    runs_t0_line2 = [
        ('รอง   ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('Software   ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('IoT/Embedded   ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('AI', 'TH Sarabun New', 16, False),
    ]
    set_cell_content(t0.rows[1].cells[2], [runs_t0_line1, runs_t0_line2], WD_ALIGN_PARAGRAPH.CENTER, line_spacing_pt=20)
    
    # ==========================================
    # 2. TABLE 3 (สรุปคะแนนตามด้านและตรวจเกณฑ์ขนาดกลุ่ม)
    # Widths: [2.6, 1.8, 3.25, 3.25, 3.75] cm -> Total 14.65 cm
    # Font size: 14pt (matches capstone table standard)
    # ==========================================
    t3 = doc.tables[3]
    set_table_widths(t3, [2.85, 2.05, 3.25, 3.25, 3.25])
    
    # Header row
    set_cell_content(t3.rows[0].cells[0], [[('รายการ', 'TH Sarabun New', 14, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[0].cells[1], [[('คะแนนที่ได้', 'TH Sarabun New', 14, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[0].cells[2], [[('เกณฑ์กลุ่ม 3 คน', 'TH Sarabun New', 14, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[0].cells[3], [[('เกณฑ์กลุ่ม 4 คน', 'TH Sarabun New', 14, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[0].cells[4], [[('ผล', 'TH Sarabun New', 14, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Checkbox spec for '☑ ผ่าน  ☐ ไม่ผ่าน'
    pass_checkbox = [
        ('\u2611 ', 'Segoe UI Symbol', 13, False),
        ('ผ่าน   ', 'TH Sarabun New', 14, False),
        ('\u2610 ', 'Segoe UI Symbol', 13, False),
        ('ไม่ผ่าน', 'TH Sarabun New', 14, False),
    ]
    
    # Data rows
    # Row 1: AI
    set_cell_content(t3.rows[1].cells[0], [[('AI', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[1].cells[1], [[('16', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[1].cells[2], [[('≥6 หากเป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[1].cells[3], [[('≥8 หากเป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[1].cells[4], [pass_checkbox], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 2: Software
    set_cell_content(t3.rows[2].cells[0], [[('Software', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[2].cells[1], [[('17', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[2].cells[2], [[('≥6 หากเป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[2].cells[3], [[('≥8 หากเป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[2].cells[4], [pass_checkbox], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 3: IoT/Embedded
    set_cell_content(t3.rows[3].cells[0], [[('IoT/Embedded', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[3].cells[1], [[('0', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[3].cells[2], [[('≥6 หากเป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[3].cells[3], [[('≥8 หากเป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[3].cells[4], [[('ไม่เป็นด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 4: Integration
    set_cell_content(t3.rows[4].cells[0], [[('Integration', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[4].cells[1], [[('8', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[4].cells[2], [[('≥6', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[4].cells[3], [[('≥8', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[4].cells[4], [pass_checkbox], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 5: จำนวนด้านหลัก
    set_cell_content(t3.rows[5].cells[0], [[('จำนวนด้านหลัก', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[5].cells[1], [[('2', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[5].cells[2], [[('อย่างน้อย 2', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[5].cells[3], [[('อย่างน้อย 2', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[5].cells[4], [pass_checkbox], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 6: คะแนนรวม
    set_cell_content(t3.rows[6].cells[0], [[('คะแนนรวม', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[6].cells[1], [[('41', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[6].cells[2], [[('≥30', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[6].cells[3], [[('≥40', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[6].cells[4], [pass_checkbox], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 7: คะแนนเฉลี่ยต่อคน
    set_cell_content(t3.rows[7].cells[0], [[('คะแนนเฉลี่ยต่อคน', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[7].cells[1], [[('13.66', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[7].cells[2], [[('≥10', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[7].cells[3], [[('≥10', 'TH Sarabun New', 14, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_content(t3.rows[7].cells[4], [pass_checkbox], WD_ALIGN_PARAGRAPH.CENTER)
    
    doc.save(doc_path)
    print("Successfully updated DOCX:", doc_path)
    
    # Also update the zip file in revised-261018
    zip_path = r"D:\THE LAST PROJECT\Doc\Draft\revised-261018\housing-proposal-revised-261018.zip"
    folder = r"D:\THE LAST PROJECT\Doc\Draft\revised-261018"
    files_to_zip = [
        "Proposal-AI-Driven-Workforce-Housing-Management-MK.docx",
        "architecture-revised.drawio",
        "architecture-revised.png",
        "architecture-revised.svg",
        "README.md"
    ]
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for fname in files_to_zip:
            fpath = f"{folder}\\{fname}"
            z.write(fpath, arcname=fname)
    print("Updated ZIP archive:", zip_path)

if __name__ == '__main__':
    apply_checkboxes_to_proposal()
