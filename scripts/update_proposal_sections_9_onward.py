"""Revise the working proposal from section 9 onward; preserve sections 1–8."""
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import json
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.text.paragraph import Paragraph

ROOT = Path(__file__).resolve().parents[1]
WORKING = ROOT / 'Doc/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx'
SOURCE = ROOT / 'Doc/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx'
QA = ROOT / 'tmp/teacher-alignment-qa/sections-9-onward'

def prefix_bytes(document):
    parts = []
    for el in document.element.body:
        if el.tag == qn('w:p') and ''.join(el.xpath('.//w:t/text()')).startswith('9 '):
            break
        parts.append(el.xml)
    return '\n'.join(parts).encode('utf-8')

def style_paragraph(paragraph, heading=False, cell=False):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    paragraph.paragraph_format.line_spacing = 1.05 if cell else 1.15
    paragraph.paragraph_format.space_after = Pt(3 if cell else 6)
    paragraph.paragraph_format.keep_together = True
    paragraph.paragraph_format.keep_with_next = heading
    for run in paragraph.runs:
        run.font.name = 'TH Sarabun New'
        run.font.size = Pt(14 if cell else 16)
        run.font.bold = heading
        if heading: run.font.color.rgb = RGBColor.from_string('1F4E79')
        fonts = run._r.get_or_add_rPr().get_or_add_rFonts()
        for attr in ('ascii','hAnsi','eastAsia','cs'):
            fonts.set(qn('w:'+attr), 'TH Sarabun New')

def set_paragraph(paragraph, text, heading=False):
    paragraph.clear()
    paragraph.add_run(text)
    # Use prose, not numbering inherited from unrelated list templates.
    if paragraph._p.pPr is not None:
        for node in list(paragraph._p.pPr):
            if node.tag in {qn('w:numPr'), qn('w:ind'), qn('w:pageBreakBefore')}:
                paragraph._p.pPr.remove(node)
    style_paragraph(paragraph, heading)

def add_before(anchor, text, heading=False):
    el = OxmlElement('w:p')
    anchor._p.addprevious(el)
    paragraph = Paragraph(el, anchor._parent)
    set_paragraph(paragraph, text, heading)
    return paragraph

def update():
    source_hash = sha256(SOURCE.read_bytes()).hexdigest()
    d = Document(WORKING)
    before_prefix = prefix_bytes(d)
    paragraphs = list(d.paragraphs)
    section9 = next(p for p in paragraphs if p.text.startswith('9 '))
    section10 = next(p for p in paragraphs if p.text.startswith('10 '))
    # Replace only section 9's body, including prior subsection paragraphs.
    node = section9._p.getnext()
    while node is not section10._p:
        following = node.getnext()
        node.getparent().remove(node)
        node = following
    architecture = [
      ('9.1 องค์ประกอบและข้อมูลหลัก', True),
      ('เว็บรองรับผู้ดูแล ผู้พักอาศัย และผู้ดูรายงานตามสิทธิ์ ส่วนหลังบ้านและ API ตรวจสิทธิ์และกฎธุรกิจก่อนอ่านหรือแก้ข้อมูล ฐานข้อมูลเชิงสัมพันธ์จัดเก็บอาคาร บ้าน ห้อง ความจุ ครัวเรือน ประวัติการพัก แผนกต้นทางและแผนกปัจจุบัน โควตา ตำแหน่งและหน่วยข้างเคียง รวมถึงคำร้อง งานตรวจ และประวัติการดำเนินงาน ข้อมูลเหล่านี้เป็นฐานร่วมของการจัดสรรและติดตามบำรุงรักษาตามหัวข้อ 6.1–6.3', False),
      ('9.2 กระบวนการแนะนำจัดสรรที่พัก', True),
      ('บริการ AI เตรียมคุณลักษณะครัวเรือนและใช้ Clustering จำแนกรูปแบบการใช้ชีวิต แล้วส่งผลกลุ่มร่วมกับสิทธิ์ โควตา ความจุ กะ ความต้องการ ระยะทางไปจุดทำงาน และผังหน่วยข้างเคียงเข้าอัลกอริทึม Multi-objective Optimization อัลกอริทึมสร้างทางเลือกที่ผ่านข้อจำกัดและแสดงคะแนนความเข้ากันได้ ระยะทาง และจำนวนการย้ายผู้พักเดิม โดยประเมินความเป็นธรรมระหว่างกลุ่มตามนิยามที่บริษัทรับรอง', False),
      ('ส่งทางเลือก คะแนนรายวัตถุประสงค์ ข้อจำกัด รุ่นข้อมูลและแบบจำลอง พร้อมเหตุผลที่ตรวจกลับไปยังข้อมูลจริงได้มายังเว็บ ผู้ดูแลเปรียบเทียบและยืนยันก่อนบันทึกการจัดสรร ระบบตรวจสิทธิ์ ความจุ และสถานะล่าสุดซ้ำในธุรกรรมเดียวกับการบันทึก หากข้อมูลเปลี่ยนจนทางเลือกเดิมใช้ไม่ได้ให้ประมวลผลใหม่ หากไม่มีคำตอบให้แสดงข้อจำกัดที่ทำให้จัดสรรไม่ได้ ไม่บันทึกการย้ายจากผลแนะนำโดยอัตโนมัติ', False),
      ('9.3 กระบวนการแจ้งซ่อมและคัดแยกความเร่งด่วน', True),
      ('ผู้พักส่งข้อความภาษาไทยผ่าน API ที่ตรวจสิทธิ์ ระบบเชื่อมหน่วยที่พักจากประวัติการพักและส่งเฉพาะข้อมูลจำเป็นให้ LLM ที่มีอยู่ สกัดประเภทปัญหา สถานที่ภายในหน่วยที่พัก ระดับความเร่งด่วน และรายละเอียด ตรวจรูปแบบผลก่อนแสดงให้ผู้พักแก้และยืนยัน แล้วบันทึกข้อความต้นทาง ผลสกัด และผลแก้ไขแยกกัน ผู้ดูแลเห็นเคสอันตรายเป็นลำดับแรก ตรวจยืนยันความเร่งด่วน และติดตามสถานะรับเรื่อง กำลังดำเนินการ รอดำเนินการ และเสร็จสิ้น พร้อมเหตุผลและประวัติ', False),
      ('หาก LLM ขัดข้อง หมดเวลาตอบ หรือให้ผลไม่ครบ ให้ใช้แบบฟอร์มกรอกเองได้ ไม่สรุปความเร่งด่วนว่าเป็นระดับต่ำเพียงเพราะโมเดลประมวลผลไม่สำเร็จ พนักงานเห็นเฉพาะคำร้องของตน ส่วนผู้ดูรายงานเห็นข้อมูลตามสิทธิ์ที่บริษัทมอบหมาย การทดลอง LLM ใช้ชุดข้อความและคำตอบมาตรฐานเดียวกันสำหรับอย่างน้อย 3 โมเดล ทั้ง zero-shot และ few-shot', False),
      ('9.4 การผสานข้อความกับตำแหน่งและการแสดงผลบนผัง', True),
      ('ส่วนวิเคราะห์ปัญหาซ้ำรับข้อความ ประเภทปัญหา เวลา และรหัสตำแหน่งจากคำร้องที่บันทึกแล้ว เปรียบเทียบความคล้ายของข้อความร่วมกับบ้าน ห้อง อาคาร หรือโซนตามหัวข้อ 6.5 แสดงกลุ่มคำร้องที่ควรตรวจสอบบนแผนผัง พร้อมรายการต้นทาง ระดับความเร่งด่วน และเหตุผลการจัดกลุ่ม ผู้ดูแลตรวจความหมายก่อนใช้ติดตาม ไม่รวมคำร้องหรือปิดงานจากผลวิเคราะห์เอง ผลแนะนำจัดสรร ผลกลุ่มครัวเรือน และสถานะซ่อมแสดงแยกกันตามหัวข้อ 6.3', False),
      ('9.5 งานตรวจเชิงป้องกันและงานตามเวลา', True),
      ('ส่วนงานตรวจคำนวณวันครั้งถัดไปจากวันตรวจเสร็จตามรอบเดือนที่บริษัทรับรอง จัดการวันปลายเดือนและการปิดซ้ำ ตัวเรียกงานตามเวลาทำงานผ่านส่วนหลังบ้านโดยไม่ต้องเปิดเว็บ อ่านรายการใกล้ถึงกำหนด เกินกำหนด และงานซ่อมไม่เปลี่ยนสถานะ จองสรุปรายวันด้วยคีย์ไม่ซ้ำก่อนส่งอีเมลไปกล่องกลางหนึ่งแห่ง แล้วบันทึกผล การลองใหม่แบบจำกัด และกรณีผลส่งไม่แน่ชัดตามหัวข้อ 6.6', False),
      ('9.6 เทคโนโลยีและการตรวจสอบผล', True),
      ('เทคโนโลยีเบื้องต้นคือเว็บเฟรมเวิร์กที่ทีมใช้ร่วมกัน PostgreSQL และบริการ Python สำหรับ Clustering กับการหาค่าเหมาะที่สุด เครื่องมือค้นหาและโมเดล LLM เลือกจากผลทดลอง ข้อจำกัดทรัพยากร งบประมาณ และสิทธิ์ใช้ข้อมูล องค์ความรู้หลักครอบคลุมฐานข้อมูลและธุรกรรม การตรวจสิทธิ์ Clustering การหาค่าเหมาะที่สุดหลายวัตถุประสงค์ ความเป็นธรรมและคำอธิบายผล Prompt Engineering การประเมินข้อความภาษาไทย การผสานข้อความกับตำแหน่ง และงานตามเวลา', False),
      ('แยกการประเมินคุณภาพกลุ่มออกจากการประเมินผลจัดสรร โดย Silhouette Score ใช้วัด Clustering ส่วนผลจัดสรรวัดข้อจำกัด ความเข้ากันได้ ความต่างคะแนนระหว่างกลุ่ม ระยะทาง การย้าย และเวลา สำหรับ LLM วัดความถูกต้องรายช่อง recall เคสอันตราย รูปแบบผล เวลาและค่าใช้จ่าย และประเมินปัญหาซ้ำกับตัวอย่างที่ผู้ดูแลรับรอง บันทึกชุดข้อมูล การตั้งค่า รุ่นบริการ และผลทดสอบให้ตรวจและทำซ้ำได้', False),
    ]
    for text, heading in architecture: add_before(section10, text, heading)

    updates = {
      'SW01': ('บัญชีและสิทธิ์ผู้ใช้', 'ข้อ 5 ตรวจสิทธิ์หน้าเว็บและ API ผู้พักเห็นคำร้องของตน ผู้ดูรายงานแก้ข้อมูลไม่ได้'),
      'SW02': ('ข้อมูลที่พักและประวัติการพัก', 'ข้อ 6.1 ตรวจบ้าน ห้อง ความจุ วันพักทับซ้อน และการบันทึกประวัติในธุรกรรมเดียวกัน'),
      'SW03': ('โควตาและยืนยันการจัดสรร', 'ข้อ 6.2 ตรวจสิทธิ์และโควตา แยกแผนกต้นทาง/ปัจจุบัน ยืนยันผลแนะนำและตรวจข้อมูลล่าสุดก่อนบันทึก'),
      'SW04': ('แผนผังและรายงาน', 'ข้อ 6.3 ตรวจตำแหน่ง/หน่วยข้างเคียง ยอดพักจริง ทางเลือกจัดสรร ความเร่งด่วนและกลุ่มปัญหาซ้ำบนผัง'),
      'SW05': ('คำร้องแจ้งซ่อมและสถานะ', 'ข้อ 6.5 ตรวจการแก้ผลสกัดก่อนส่ง กรอกเองเมื่อ LLM ไม่พร้อม ลำดับเคสอันตรายและประวัติ 4 สถานะ'),
      'SW06': ('รายการตรวจและกำหนดครั้งถัดไป', 'ข้อ 6.5 ตรวจรอบเดือน วันปลายเดือน งานเกินกำหนด การปรับวันพร้อมเหตุผล และปิดตรวจซ้ำ'),
      'SW07': ('อีเมลสรุปตามเวลา', 'ข้อ 6.6 ตรวจคีย์ไม่ซ้ำ การจองก่อนส่ง การลองใหม่ไม่เกิน 2 ครั้งเพิ่มเติม และผลส่งไม่แน่ชัด'),
      'AI01': ('เตรียมข้อมูลครัวเรือน', 'ข้อ 6.4 ตรวจค่าขาดหาย หมวดหมู่ สเกล และชุดข้อมูลที่อนุญาต บันทึกขั้นตอนและรุ่นข้อมูล'),
      'AI02': ('พัฒนาแบบจำลอง Clustering', 'ข้อ 6.4 ทดลองอัลกอริทึม จำนวนกลุ่ม และค่าเริ่มต้น ตีความรูปแบบชีวิตและส่งผลกลุ่มให้ส่วนจัดสรร'),
      'AI03': ('ประเมิน Clustering', 'ข้อ 6.4 วัด Silhouette ความคงที่ เทียบการแบ่งตามกฎและความเห็นผู้ดูแล ไม่ใช้แทนผลประเมินจัดสรร'),
      'AI04': ('จัดสรรหลายวัตถุประสงค์', 'ข้อ 6.4 เทียบลำดับคำขอภายใต้กฎเดียวกัน วัดข้อจำกัด คู่ข้างเคียง ระยะทาง การย้าย เวลา และกรณีไม่มีคำตอบ'),
      'AI05': ('ความเป็นธรรมและอธิบายผล', 'ข้อ 6.4 เปรียบเทียบคะแนนระหว่างกลุ่มและทางเลือก ตรวจเหตุผลกับข้อมูล/คะแนนจริงและผู้ดูแล'),
      'AI06': ('LLM สกัดและคัดแยกคำร้อง', 'ข้อ 6.5 เทียบ ≥3 โมเดล zero-shot/few-shot ด้วย 200–300 ข้อความ วัด 4 ช่อง recall อันตราย รูปแบบ เวลาและค่าใช้จ่าย'),
      'AI07': ('ปัญหาซ้ำจากข้อความและตำแหน่ง', 'ข้อ 6.5 ประเมินความคล้ายร่วมตำแหน่ง/เวลาเทียบตัวอย่างรับรอง แสดงคำร้องต้นทางให้ผู้ดูแลตรวจ'),
      'IN01': ('เชื่อมเว็บ ฐานข้อมูลและบริการ AI', 'ข้อ 9.2–9.4 ตรวจสัญญาข้อมูล รุ่นโมเดล ผลแนะนำ/ผลสกัด/ปัญหาซ้ำ และกรณีข้อมูลหรือบริการไม่พร้อม'),
      'IN02': ('ทดสอบกระบวนการร่วมกัน', 'ข้อ 9.2–9.5 ทดสอบยืนยันจัดสรรหลังข้อมูลเปลี่ยน สิทธิ์คำร้อง เคสอันตราย LLM ล้มเหลว งานซ้ำและเริ่มระบบใหม่'),
      'IN03': ('ติดตั้งและสาธิตต้นแบบ', 'ข้อ 9.1–9.6 สาธิตเว็บ ฐานข้อมูล บริการจัดสรร LLM ปัญหาซ้ำและตัวเรียกงาน พร้อมคู่มือและค่าตั้ง'),
    }
    functions = d.tables[2]
    for row in functions.rows[1:]:
        code = row.cells[0].text
        row.cells[2].text, row.cells[3].text = updates[code]
    for paragraph in d.paragraphs:
        if paragraph.text.startswith('คะแนนเป็นข้อเสนอเบื้องต้น'):
            set_paragraph(paragraph, 'ฟังก์ชันในตารางเชื่อมกับขอบเขตหัวข้อ 5–6 และกระบวนการหัวข้อ 9 โดย SW นับกฎธุรกิจและหน้าจอ AI นับการพัฒนาและประเมินวิธีคำนวณ และ IN นับการเชื่อมและทดสอบทั้งกระบวนการ หลักฐาน AI04–AI07 ต้องแยกจากผลทดสอบ IN02 เพื่อไม่อ้างงานเดียวกันซ้ำ คะแนนใช้ระดับงานเบื้องต้นตามตารางและยังต้องให้อาจารย์พิจารณา')
        if paragraph.text.startswith('คะแนนที่เสนอหลังปรับ'):
            set_paragraph(paragraph, 'ข้อเสนอประกอบด้วย Software 7 ฟังก์ชัน 18 คะแนน AI 7 ฟังก์ชัน 17 คะแนน และ Integration 3 ฟังก์ชัน 8 คะแนน รวม 17 ฟังก์ชัน 43 คะแนน เฉลี่ย 14.33 คะแนนต่อคน ด้านหลักคือ Software และ AI ไม่มี IoT/Embedded ตารางเกณฑ์ใช้สำหรับตรวจข้อเสนอของกลุ่ม 3 คน ส่วนผลรับรองให้เป็นการพิจารณาของอาจารย์ คะแนนไม่ใช้แทนการประเมินชั่วโมงงานและทรัพยากร')
    evidence = [
      'แบบข้อมูลและ API ผลตรวจสิทธิ์/ความจุ/โควตา ประวัติยืนยันจัดสรร โค้ด Optimization และผลเทียบลำดับคำขอพร้อมกรณีไม่มีคำตอบ',
      'โค้ดผังและรายงาน ชุดเตรียมข้อมูล ผล Clustering/Silhouette ผลความเป็นธรรมและคำอธิบาย ผลประเมินปัญหาซ้ำ และคู่มือติดตั้ง',
      'ชุดข้อความ 200–300 รายการพร้อมคำตอบมาตรฐาน ผล ≥3 LLM zero-shot/few-shot และ recall อันตราย โค้ดส่งอีเมล ผลทดสอบ API และทั้งกระบวนการ',
    ]
    for row, text in zip(d.tables[4].rows[1:], evidence): row.cells[3].text = text
    section13 = next(p for p in d.paragraphs if p.text.startswith('13 '))
    collaboration = 'คนที่ 1 รับผลกลุ่มจากคนที่ 2 เพื่อพัฒนา Optimization คนที่ 2 ใช้คะแนนและทางเลือกจากคนที่ 1 เพื่อวัดความเป็นธรรมและแสดงเหตุผล คนที่ 3 เชื่อมผลของทั้งสองส่วนกับเว็บและฐานข้อมูล พร้อมส่งคำร้องที่ผ่าน LLM ให้คนที่ 2 วิเคราะห์ปัญหาซ้ำ สมาชิกแต่ละคนส่งทั้งโค้ด ผลทดสอบ และข้อมูลรุ่นที่ใช้ตามฟังก์ชันของตน'
    previous = section13._p.getprevious()
    if previous.tag == qn('w:p') and ''.join(previous.xpath('.//w:t/text()')).startswith('คนที่ 1 รับผลกลุ่ม'):
        previous.getparent().remove(previous)
    add_before(section13, collaboration)
    months = {
      'เดือน 1': 'เดือน 1 ยืนยันข้อมูลบ้าน/ห้อง ความจุ โควตา กะ สิทธิ์และหน่วยข้างเคียง นิยามความเป็นธรรม ระดับอันตรายและผู้รับรองคำตอบ ส่งข้อกำหนดข้อมูลและกฎบริษัท พร้อมประมาณชั่วโมงงานใหม่โดยสมาชิกแต่ละคน',
      'เดือน 2': 'เดือน 2 ออกแบบฐานข้อมูล API รูปแบบผลแนะนำ/ผล LLM และผัง เตรียมข้อมูลสังเคราะห์และข้อความภาษาไทย กำหนดชุดเลือกวิธีกับชุดทดสอบแยกกัน ส่งแบบข้อมูล สัญญา API และแผนทดลองที่ตรวจร่วมกัน',
      'เดือน 3': 'เดือน 3 พัฒนาสิทธิ์ ข้อมูล การพัก โควตาและคำร้อง สร้าง Clustering และ Optimization รุ่นแรก ทดลอง prompt และการกรอกเองเมื่อ LLM ไม่พร้อม ส่งผลสาธิตรายโมดูลและผลเปรียบเทียบเบื้องต้น',
      'เดือน 4': 'เดือน 4 เชื่อมต้นแบบให้สาธิตตั้งแต่ผลกลุ่มถึงทางเลือกจัดสรรพร้อมเหตุผลและผู้ดูแลยืนยัน รวมการแจ้งซ่อมที่ผู้พักตรวจผลสกัด ส่งหลักฐานสาธิตและข้อเสนอแนะบริษัท งานนี้เป็นจุดตรวจต้นแบบ ไม่ใช่ผลทดสอบสุดท้าย',
      'เดือน 5': 'เดือน 5 ประเมิน Clustering แยกจากผลจัดสรร เปรียบเทียบ Optimization กับลำดับคำขอภายใต้ข้อจำกัดเดียวกัน วัดความเข้ากันได้ ความเป็นธรรม ระยะทาง การย้าย และเวลา ส่งผลทดลองหลายขนาดและกรณีไม่มีคำตอบ',
      'เดือน 6': 'เดือน 6 เปรียบเทียบ LLM อย่างน้อย 3 ตัว zero-shot และ few-shot บนชุดสุดท้ายประมาณ 200–300 ข้อความที่ผู้ดูแลรับรอง ส่งผลรายช่อง recall อันตราย รูปแบบ เวลา ค่าใช้จ่าย และผลประเมินปัญหาซ้ำจากข้อความร่วมตำแหน่ง',
      'เดือน 7': 'เดือน 7 เชื่อมรายการตรวจและอีเมลตามเวลา ทดสอบสิทธิ์ ข้อมูลเปลี่ยนก่อนยืนยันจัดสรร LLM ล้มเหลว เคสอันตราย การจองส่งซ้ำและเริ่มระบบใหม่ ส่งผลทดสอบกระบวนการร่วมกันและผลทดลองใช้โดยผู้ดูแล',
      'เดือน 8': 'เดือน 8 สรุปผลทุกตัวชี้วัด ข้อผิดพลาดและข้อจำกัด ส่งโค้ด ชุดข้อมูลที่เผยแพร่ได้ รายงานทดลอง คู่มือติดตั้ง/ใช้งาน และสาธิตต้นแบบครบกระบวนการตามหัวข้อ 8',
    }
    for paragraph in list(d.paragraphs):
        key = next((key for key in months if paragraph.text.startswith(key+' ')), None)
        if key: set_paragraph(paragraph, months[key])
        if paragraph.text.startswith('การประเมินแยกเป็นคุณภาพ'):
            set_paragraph(paragraph, 'กำหนดเกณฑ์ยอมรับร่วมกับบริษัทก่อนทดสอบ แยกข้อมูลเลือกวิธีกับข้อมูลทดสอบสุดท้าย รายงานจำนวนตัวอย่าง โดยเฉพาะเคสอันตราย วิธีตามลำดับคำขอใช้ข้อจำกัดเดียวกับ Optimization ผล Clustering ไม่ใช้รับรองการจัดสรร เก็บชุดข้อมูล ค่าเริ่มต้น prompt รุ่นโมเดลและการตั้งค่าทุกการทดลอง รายงานผลที่วัดได้พร้อมข้อจำกัดของข้อมูลสังเคราะห์หรือข้อมูลจริงและสิทธิ์เผยแพร่')
        if paragraph.text.startswith('ข้าพเจ้ารับรองว่าขอบเขต'):
            set_paragraph(paragraph, 'ข้าพเจ้ารับรองว่าขอบเขตและการแบ่งงานในหัวข้อ 9–13 สอดคล้องกับวัตถุประสงค์ ขอบเขต และสิ่งส่งมอบในหัวข้อ 4–8 สมาชิกทุกคนมีงานออกแบบ พัฒนา และทดสอบที่ตรวจสอบได้ การใช้ LLM เป็นการประยุกต์และประเมินโมเดลที่มีอยู่ ส่วน Clustering และอัลกอริทึมจัดสรรเป็นงานที่ทีมพัฒนา คะแนนรวม 43 คะแนนและแผน 8 เดือนเป็นข้อเสนอ การรับรองขอบเขต คะแนน และความเหมาะสมของภาระงานให้เป็นไปตามผลพิจารณาของอาจารย์ที่ปรึกษา')

    # Style only new/changed content from section 9 onward.
    active = False
    for paragraph in d.paragraphs:
        active = active or paragraph.text.startswith('9 ')
        if active:
            heading = bool(paragraph.text) and paragraph.text[0].isdigit() and len(paragraph.text) < 100
            style_paragraph(paragraph, heading)
    for table in d.tables[2:]:
        for i, row in enumerate(table.rows):
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    style_paragraph(paragraph, cell=True)
                    if i == 0:
                        for run in paragraph.runs:
                            run.font.bold = True
                            run.font.color.rgb = RGBColor(255,255,255)
    # Keep compact summary/signature tables together with their introduction.
    for table in (d.tables[3], d.tables[5]):
        for row_index, row in enumerate(table.rows):
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    paragraph.paragraph_format.keep_with_next = row_index < len(table.rows)-1
    for paragraph in d.paragraphs:
        if paragraph.text.startswith('ข้าพเจ้ารับรองว่า'):
            paragraph.paragraph_format.keep_with_next = True

    assert prefix_bytes(d) == before_prefix, 'Sections 1–8 changed'
    rows = [[c.text for c in r.cells] for r in functions.rows[1:]]
    totals = {kind: sum(int(r[6]) for r in rows if r[1] == kind) for kind in ('SW','AI','IN')}
    owners = {owner: sum(int(r[6]) for r in rows if r[7] == owner) for owner in ('คนที่ 1','คนที่ 2','คนที่ 3')}
    assert totals == {'SW':18,'AI':17,'IN':8}
    assert owners == {'คนที่ 1':13,'คนที่ 2':15,'คนที่ 3':15}
    for row in d.tables[4].rows[1:]:
        owner = row.cells[0].text
        codes = row.cells[1].text.split()
        assert set(codes) == {r[0] for r in rows if r[7] == owner}
        assert int(row.cells[4].text) == owners[owner]
    from add_architecture_diagram import insert_figure
    insert_figure(d)
    from add_activity_diagrams import insert_activity_figures
    insert_activity_figures(d)
    from refine_proposal_language import refine
    refine(d)
    d.save(WORKING)
    reloaded = Document(WORKING)
    assert prefix_bytes(reloaded) == before_prefix
    assert sha256(SOURCE.read_bytes()).hexdigest() == source_hash
    QA.mkdir(parents=True, exist_ok=True)
    report = {'sections_updated':'9–14','sections_1_8_xml_unchanged':True,'original_teacher_file_unchanged':True,'original_sha256':source_hash,'scores':totals,'owners':owners,'total':43,'functions':17,'work_assignment_codes_verified':True}
    (QA/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    (QA/'text.txt').write_text('\n'.join(p.text for p in reloaded.paragraphs)+'\n\n'+'\n'.join(' | '.join(r) for r in rows),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))

if __name__ == '__main__':
    update()
