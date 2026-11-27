import docx
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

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

def set_cell_text(cell, runs_spec, alignment=WD_ALIGN_PARAGRAPH.CENTER):
    """
    runs_spec is a list of lines, where each line is a list of (text, font_name, size_pt, bold).
    """
    # Clear existing paragraphs in cell except the first
    p0 = cell.paragraphs[0]
    p0.text = ""
    p0.alignment = alignment
    p0.paragraph_format.space_before = Pt(0)
    p0.paragraph_format.space_after = Pt(0)
    p0.paragraph_format.line_spacing = Pt(20)
    
    # Remove extra paragraphs if any
    for p in cell.paragraphs[1:]:
        p._p.getparent().remove(p._p)
        
    for line_idx, line in enumerate(runs_spec):
        if line_idx > 0:
            p = cell.add_paragraph()
            p.alignment = alignment
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = Pt(20)
            target_p = p
        else:
            target_p = p0
            
        for text, font_name, size, bold in line:
            r = target_p.add_run(text)
            set_run_fonts(r, font_name, size, bold=bold)

def update_proposal_docx(doc_path=DOC_PATH):
    doc = docx.Document(doc_path)
    
    # ==========================================
    # 1. TABLE 0 (ข้อมูลโครงงาน)
    # ==========================================
    t0 = doc.tables[0]
    
    # Row 0 Col 1: Header 'คะแนนที่ได้'
    set_cell_text(t0.rows[0].cells[1], [[('คะแนนที่ได้', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 1 Col 2: ด้านที่เกี่ยวข้อง with checkboxes
    # Line 1: หลัก  ☑ Software  ☐ IoT/Embedded  ☑ AI
    # Line 2: รอง   ☐ Software  ☐ IoT/Embedded  ☐ AI
    runs_line1 = [
        ('หลัก ', 'TH Sarabun New', 16, False),
        ('\u2611 ', 'Segoe UI Symbol', 14, False),
        ('Software  ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('IoT/Embedded  ', 'TH Sarabun New', 16, False),
        ('\u2611 ', 'Segoe UI Symbol', 14, False),
        ('AI', 'TH Sarabun New', 16, False),
    ]
    runs_line2 = [
        ('รอง  ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('Software  ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('IoT/Embedded  ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('AI', 'TH Sarabun New', 16, False),
    ]
    set_cell_text(t0.rows[1].cells[2], [runs_line1, runs_line2], WD_ALIGN_PARAGRAPH.CENTER)
    
    # ==========================================
    # 2. TABLE 3 (สรุปคะแนนตามด้านและตรวจเกณฑ์ขนาดกลุ่ม)
    # ==========================================
    t3 = doc.tables[3]
    
    # Header row
    set_cell_text(t3.rows[0].cells[0], [[('รายการ', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[0].cells[1], [[('คะแนนที่ได้', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[0].cells[2], [[('เกณฑ์กลุ่ม 3 คน', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[0].cells[3], [[('เกณฑ์กลุ่ม 4 คน', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[0].cells[4], [[('ผล', 'TH Sarabun New', 16, True)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Checkbox spec for '☑ ผ่าน ☐ ไม่ผ่าน'
    pass_checkbox_runs = [
        ('\u2611 ', 'Segoe UI Symbol', 14, False),
        ('ผ่าน  ', 'TH Sarabun New', 16, False),
        ('\u2610 ', 'Segoe UI Symbol', 14, False),
        ('ไม่ผ่าน', 'TH Sarabun New', 16, False),
    ]
    
    # Rows 1-7
    # Row 1: AI
    set_cell_text(t3.rows[1].cells[0], [[('AI', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[1].cells[1], [[('16', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[1].cells[2], [[('≥6 หากเป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[1].cells[3], [[('≥8 หากเป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[1].cells[4], [pass_checkbox_runs], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 2: Software
    set_cell_text(t3.rows[2].cells[0], [[('Software', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[2].cells[1], [[('17', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[2].cells[2], [[('≥6 หากเป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[2].cells[3], [[('≥8 หากเป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[2].cells[4], [pass_checkbox_runs], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 3: IoT/Embedded
    set_cell_text(t3.rows[3].cells[0], [[('IoT/Embedded', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[3].cells[1], [[('0', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[3].cells[2], [[('≥6 หากเป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[3].cells[3], [[('≥8 หากเป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[3].cells[4], [[('ไม่เป็นด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 4: Integration
    set_cell_text(t3.rows[4].cells[0], [[('Integration', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[4].cells[1], [[('8', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[4].cells[2], [[('≥6', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[4].cells[3], [[('≥8', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[4].cells[4], [pass_checkbox_runs], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 5: จำนวนด้านหลัก
    set_cell_text(t3.rows[5].cells[0], [[('จำนวนด้านหลัก', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[5].cells[1], [[('2', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[5].cells[2], [[('อย่างน้อย 2', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[5].cells[3], [[('อย่างน้อย 2', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[5].cells[4], [pass_checkbox_runs], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 6: คะแนนรวม
    set_cell_text(t3.rows[6].cells[0], [[('คะแนนรวม', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[6].cells[1], [[('41', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[6].cells[2], [[('≥30', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[6].cells[3], [[('≥40', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[6].cells[4], [pass_checkbox_runs], WD_ALIGN_PARAGRAPH.CENTER)
    
    # Row 7: คะแนนเฉลี่ยต่อคน
    set_cell_text(t3.rows[7].cells[0], [[('คะแนนเฉลี่ยต่อคน', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[7].cells[1], [[('13.66', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[7].cells[2], [[('≥10', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[7].cells[3], [[('≥10', 'TH Sarabun New', 16, False)]], WD_ALIGN_PARAGRAPH.CENTER)
    set_cell_text(t3.rows[7].cells[4], [pass_checkbox_runs], WD_ALIGN_PARAGRAPH.CENTER)
    
    doc.save(doc_path)
    print("Updated:", doc_path)

if __name__ == '__main__':
    update_proposal_docx()
