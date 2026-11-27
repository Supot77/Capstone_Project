from pathlib import Path
from copy import deepcopy
from hashlib import sha256
import json
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import RGBColor

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'Doc/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx'
OUTPUT = ROOT / 'Doc/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx'
QA = ROOT / 'tmp/teacher-alignment-qa'
QA.mkdir(parents=True, exist_ok=True)
source_hash = sha256(SOURCE.read_bytes()).hexdigest()
d = Document(SOURCE)

# Read the teacher's final text, including tracked insertions, before editing.
for element in list(d.element.iter()):
    if element.tag in {qn('w:del'), qn('w:moveFrom')}:
        element.getparent().remove(element)
for element in list(d.element.iter()):
    if element.tag in {qn('w:ins'), qn('w:moveTo')}:
        parent = element.getparent()
        at = parent.index(element)
        for child in list(element):
            parent.insert(at, child)
            at += 1
        parent.remove(element)
for element in list(d.element.iter()):
    if element.tag in {qn('w:pPrChange'), qn('w:rPrChange'), qn('w:tblPrChange'), qn('w:trPrChange'), qn('w:tcPrChange'), qn('w:sectPrChange'), qn('w:commentRangeStart'), qn('w:commentRangeEnd'), qn('w:commentReference')}:
        element.getparent().remove(element)
for element in list(d.settings.element):
    if element.tag == qn('w:trackRevisions'):
        d.settings.element.remove(element)

p = list(d.paragraphs)
original_text = [x.text for x in p]

def replace(index, text):
    paragraph = p[index]
    run_properties = next((deepcopy(r._r.rPr) for r in paragraph.runs if r._r.rPr is not None), None)
    paragraph.clear()
    run = paragraph.add_run(text)
    if run_properties is not None:
        run._r.insert(0, run_properties)

def insert_after(anchor, text, heading=False):
    element = OxmlElement('w:p')
    anchor._p.addnext(element)
    from docx.text.paragraph import Paragraph
    paragraph = Paragraph(element, anchor._parent)
    template = p[35] if heading else p[38]
    if template._p.pPr is not None:
        element.append(deepcopy(template._p.pPr))
    # New sections flow naturally instead of inheriting a forced page break.
    for node in list(element.iter(qn('w:pageBreakBefore'))):
        node.getparent().remove(node)
    paragraph.add_run(text)
    return paragraph

replace(36, 'พัฒนาต้นแบบสำหรับพื้นที่บ้านพักของบริษัท ปูนซีเมนต์ไทย (ทุ่งสง) หนึ่งพื้นที่ ครอบคลุมบ้านเดี่ยวและหอพัก โดยกำหนดหน่วยจัดสรรเป็นบ้านหรือห้องตามรูปแบบจริงและความจุที่บริษัทรับรอง รองรับผู้ดูแล พนักงานผู้พัก และผู้ดูรายงาน ใช้แผนผังคงที่เชื่อมตำแหน่งอาคาร บ้าน ห้อง และความสัมพันธ์ของหน่วยที่อยู่ข้างเคียง ขอบเขตประกอบด้วยการจัดการข้อมูล การแนะนำจัดสรรที่พักอย่างเป็นธรรมและอธิบายได้ การคัดแยกงานซ่อมที่คำนึงถึงความปลอดภัย การตรวจปัญหาซ้ำจากข้อความร่วมกับตำแหน่ง และงานตรวจบำรุงรักษาตามรอบ วางแผนพัฒนาโดยทีม 3 คนในระยะเวลา 8 เดือน และประเมินภาระงานใหม่ตามขอบเขตนี้ในเดือนแรก')
replace(37, '6.1 ข้อมูลที่พัก ครัวเรือน และประวัติการพัก')
replace(38, 'จัดเก็บรหัสอาคาร รหัสบ้านหรือห้อง รูปแบบที่พัก ความจุ ตำแหน่งบนผัง หน่วยที่อยู่ข้างเคียง และระยะทางไปยังจุดทำงานตามข้อมูลที่บริษัทอนุญาต เชื่อมข้อมูลพนักงานหลัก สมาชิกครัวเรือน จำนวนสมาชิก เด็กเล็ก สัตว์เลี้ยง กะทำงาน และความต้องการที่พัก เก็บข้อมูลส่วนบุคคลเท่าที่จำเป็นและกำหนดสิทธิ์เข้าถึง')
replace(40, 'ตรวจการพักทับซ้อนและจำนวนผู้พักไม่เกินความจุของหน่วยจัดสรรตามกฎบริษัท บันทึกข้อมูลการพัก การใช้สิทธิ์ และประวัติที่เกี่ยวข้องร่วมกันเพื่อป้องกันข้อมูลไม่สอดคล้อง')
replace(43, 'จัดเก็บโควตาที่แต่ละแผนกได้รับตามรูปแบบที่พัก โดยระบุหน่วยนับบ้าน ห้อง และจำนวนผู้พักให้ชัดเจน ใช้โควตาและสิทธิ์ที่บริษัทรับรองเป็นข้อจำกัดของการแนะนำจัดสรร')
replace(46, 'ตรวจเงื่อนไขการใช้สิทธิ์ ความจุ และสถานะที่พักตามกฎบริษัท แสดงโควตาเทียบกับการพักจริง แยกหน่วยนับบ้าน ห้อง และคน ผลแนะนำต้องให้ผู้ดูแลตรวจและยืนยันก่อนบันทึกการจัดสรรหรือการย้าย พร้อมเก็บเหตุผลและประวัติ')
replace(48, 'แสดงตำแหน่งบ้าน อาคาร และห้องตามผังที่เตรียมไว้ เชื่อมกับรหัสหน่วยจัดสรรในฐานข้อมูล เลือกดูรายละเอียดและกรองตามแผนก รูปแบบที่พัก หรือสถานะ แสดงความสัมพันธ์ของหน่วยข้างเคียงสำหรับตรวจผลแนะนำจัดสรร')
replace(49, 'แสดงรายงานโควตาและการพักจริง ที่พักว่าง งานซ่อมค้าง และรายการตรวจถึงกำหนด รวมถึงผลเปรียบเทียบทางเลือกจัดสรร ความแตกต่างของคะแนนระหว่างกลุ่ม และคำอธิบายเหตุผลภายใต้สิทธิ์เข้าถึง')
replace(51, 'แสดงงานซ่อมที่ยังไม่ปิดบนแผนผัง แยกสีตามความเร่งด่วน และแสดงกลุ่มปัญหาที่เกิดซ้ำในบ้าน อาคาร หรือโซนเดียวกันจากข้อความร่วมกับตำแหน่ง เพื่อให้ผู้ดูแลตรวจสอบจุดที่ควรติดตาม')
replace(52, '6.4 การจัดกลุ่มและแนะนำจัดสรรที่พักด้วยปัญญาประดิษฐ์')
replace(53, 'กำหนดข้อมูลการจัดกลุ่มเป็นระดับครัวเรือน ใช้คุณลักษณะที่บริษัทอนุญาต จัดการค่าขาดหาย แปลงหมวดหมู่ และปรับสเกล ทดลองอัลกอริทึม Clustering จำนวนกลุ่ม และการตั้งค่าเพื่อจำแนกรูปแบบการใช้ชีวิต บันทึกข้อมูล รุ่นแบบจำลอง และขั้นตอนให้ทำซ้ำได้')
replace(55, 'ประเมินอัลกอริทึมแนะนำจัดสรรด้วยข้อมูลสังเคราะห์ที่สอดคล้องกับข้อมูลที่บริษัทอนุญาต และข้อมูลจริงเฉพาะที่ได้รับอนุญาต เปรียบเทียบกับวิธีตามลำดับคำขอภายใต้ข้อจำกัดเดียวกัน ตัวชี้วัด ได้แก่ จำนวนคู่หน่วยข้างเคียงที่ไม่เข้ากัน จำนวนการละเมิดข้อจำกัด ความแตกต่างของคะแนนความเหมาะสมระหว่างกลุ่ม ระยะทางไปจุดทำงาน จำนวนการย้ายผู้พักเดิม และเวลาประมวลผล ทดสอบหลายขนาดข้อมูลและหลายค่าเริ่มต้น รวมทั้งสถานการณ์ที่ไม่มีคำตอบที่เป็นไปได้')
a = insert_after(p[54], 'พัฒนาอัลกอริทึม Multi-objective Optimization โดยใช้ผล Clustering ร่วมกับข้อมูลรายครัวเรือนและผังหน่วยข้างเคียง พิจารณาความสอดคล้องของกะ ความต้องการส่วนบุคคล ระยะทางไปจุดทำงาน และการลดการย้ายผู้พักเดิม กำหนดสิทธิ์ โควตา ความจุ และสถานะที่พักเป็นข้อจำกัดที่ต้องผ่าน กำหนดวิธีค้นหาและเกณฑ์หยุดที่เหมาะกับขนาดข้อมูล โดยไม่อ้างว่าได้คำตอบที่ดีที่สุดเสมอ')
insert_after(a, 'กำหนดกลุ่มและตัวชี้วัดความเป็นธรรมร่วมกับบริษัท ตรวจความแตกต่างของคะแนนความเหมาะสมระหว่างกลุ่ม และรายงานผลที่ต้องแลกเปลี่ยนระหว่างแต่ละวัตถุประสงค์ แสดงทางเลือกที่ผ่านข้อจำกัดพร้อมเหตุผลจากข้อมูลและคะแนนที่ใช้จริง ผู้ดูแลเป็นผู้ตัดสินใจยืนยันหรือปรับทางเลือก พร้อมบันทึกเหตุผล หากไม่มีทางเลือกที่ผ่านข้อจำกัดให้แสดงสาเหตุแทนการฝืนจัดสรร')
a = insert_after(p[61], 'แบ่งข้อมูลสำหรับเลือก prompt และข้อมูลทดสอบสุดท้ายแยกกัน ป้องกันข้อความซ้ำข้ามชุด รายงานจำนวนเคสแต่ละระดับความเร่งด่วน โดยเฉพาะเคสอันตราย พร้อม confusion matrix และตัวอย่างที่พลาด เปรียบเทียบโมเดลด้วยชุดทดสอบเดียวกัน ไม่ใช้ข้อความที่สร้างขึ้นแทนหลักฐานผลการใช้งานจริง')
a = insert_after(a, 'ใช้ข้อความ ประเภทปัญหา เวลา และตำแหน่งบ้านหรือห้องร่วมกันเพื่อตรวจกลุ่มปัญหาที่เกิดซ้ำในพื้นที่เดียวกัน กำหนดวิธีวัดความคล้ายและช่วงเวลาที่ตรวจร่วมกับผู้ดูแล แล้วประเมินกับตัวอย่างที่ผู้ดูแลระบุว่าเป็นปัญหาซ้ำ ผลใช้เป็นข้อมูลติดตามและไม่รวมคำร้องโดยอัตโนมัติ')
insert_after(a, 'ให้เคสอันตรายมีลำดับความสำคัญสูงสุดในการแสดงผลและให้ผู้ดูแลตรวจยืนยันความเร่งด่วน บันทึกผลเดิมของโมเดลกับผลที่คนแก้แยกกัน หากบริการไม่พร้อมหรือผลไม่ครบ ให้กรอกแบบฟอร์มเองและส่งคำร้องได้ โดยไม่ทำให้คำร้องสูญหาย')
insert_after(p[62], 'การตรวจบำรุงรักษาเชิงป้องกัน', heading=True)
replace(69, 'บัญชีและหน้าจอเฉพาะช่าง การแนบภาพหรือเสียงในคำร้อง การมอบหมายงานผ่านบัญชีช่าง และขั้นตอนอนุมัติหลายระดับ โดยยังรองรับการแสดงคำร้องเรียงตามความเร่งด่วนสำหรับผู้ดูแล')
replace(70, 'การอนุมัติจัดสรรหรือโยกย้ายผู้พักโดยไม่มีผู้ดูแลยืนยัน รวมถึงการรับรองว่าผลการค้นหาเป็นคำตอบเหมาะที่สุดในทุกกรณี การแนะนำที่พักและวิเคราะห์หน่วยข้างเคียงเป็นงานที่รวมอยู่ในโครงงาน')
replace(72, 'การฝึกสอนหรือปรับแต่ง (fine-tune) แบบจำลองภาษาใหม่ การคัดแยกจากภาพหรือเสียง การพยากรณ์ความเสียหาย และการติดตั้ง IoT โดยการคัดแยกและตรวจปัญหาซ้ำใช้ข้อความร่วมกับตำแหน่งที่พัก')
replace(74, 'การรองรับหลายพื้นที่ เครื่องมือแก้ไขแผนผังหรือ GIS ระบบสร้างรายงานเอง การแจ้งเตือนหลายช่องทาง และเครื่องมือออกแบบงานอัตโนมัติทั่วไป ใช้ผังคงที่แสดงงานซ่อมตามระดับความเร่งด่วนและกลุ่มปัญหาซ้ำตามขอบเขตข้อ 6.3 และ 6.5')
replace(76, 'เว็บแอปพลิเคชันต้นแบบสำหรับผู้ดูแล ผู้พักอาศัย และผู้ดูรายงาน พร้อมฐานข้อมูลอาคาร บ้าน ห้อง ความจุ ครัวเรือน โควตา การจัดสรร ประวัติการพัก คำร้องแจ้งซ่อม และรายการตรวจ รวมทั้งประวัติการยืนยันผลแนะนำและแก้ข้อมูลจาก AI')
replace(77, 'แผนผังที่พักเชื่อมฐานข้อมูลและความสัมพันธ์หน่วยข้างเคียง รายงานตามแผนกและรูปแบบที่พัก ผลเปรียบเทียบและคำอธิบายการจัดสรร พร้อมงานซ่อมที่แยกความเร่งด่วน กลุ่มปัญหาซ้ำ และหน้าติดตามกำหนดตรวจ')
replace(78, 'แบบจำลอง Clustering และอัลกอริทึม Multi-objective Optimization ที่ทีมพัฒนาเอง พร้อมขั้นตอนเตรียมข้อมูล ชุดข้อมูลสังเคราะห์ ผลเปรียบเทียบกับวิธีตามลำดับคำขอ รายงานข้อจำกัด ความเข้ากันได้ ความเป็นธรรม เวลา และคำอธิบายทางเลือก รวมถึงส่วนเชื่อมผลกับเว็บ')
replace(79, 'ส่วนแจ้งซ่อมด้วยภาษาธรรมชาติและคัดแยกความเร่งด่วน ชุดข้อความภาษาไทยประมาณ 200–300 ข้อความพร้อมคำตอบมาตรฐานที่ผู้ดูแลรับรอง รายงานเปรียบเทียบ LLM อย่างน้อย 3 ตัวทั้ง zero-shot และ few-shot และผลประเมินปัญหาซ้ำจากข้อความร่วมกับตำแหน่ง')
replace(84, 'ระบบประกอบด้วยเว็บ ส่วนหลังบ้านและ API ฐานข้อมูลเชิงสัมพันธ์ บริการ Clustering และ Multi-objective Optimization บริการ LLM สำหรับสกัดและคัดแยกคำร้อง ส่วนวิเคราะห์ปัญหาซ้ำจากข้อความร่วมกับตำแหน่ง และตัวเรียกงานตามเวลา เทคโนโลยีที่คาดว่าจะใช้คือเว็บเฟรมเวิร์กที่ทีมมีพื้นฐานร่วมกัน PostgreSQL และ Python ร่วมกับ scikit-learn กับเครื่องมือหาค่าเหมาะที่สุดที่เลือกจากผลทดลอง รองรับการเปรียบเทียบ LLM ที่ติดตั้งในองค์กรได้และผ่าน API การเลือกบริการจริงขึ้นกับสิทธิ์ใช้ข้อมูล ทรัพยากร และงบประมาณที่บริษัทอนุญาต')
replace(85, 'ข้อมูลครัวเรือน สิทธิ์ โควตา ความจุ ตำแหน่งและหน่วยข้างเคียงส่งจากส่วนหลังบ้านไปยังบริการจัดกลุ่มและแนะนำจัดสรร ส่งทางเลือก คะแนน ข้อจำกัด รุ่นแบบจำลอง และเหตุผลกลับมาแสดงผล ผู้ดูแลตรวจและยืนยันก่อนบันทึกการจัดสรรผ่านธุรกรรมฐานข้อมูล ส่วนการแจ้งซ่อมรับข้อความภาษาไทยผ่าน API ที่ตรวจสิทธิ์ ส่งเฉพาะข้อมูลจำเป็นให้ LLM ตรวจรูปแบบผลและแสดงให้พนักงานแก้ก่อนส่ง บันทึกคำร้องร่วมกับตำแหน่งและผลการคัดแยกเพื่อให้ผู้ดูแลติดตามและตรวจปัญหาซ้ำ หากบริการ AI ไม่พร้อม งานจัดการข้อมูลและการแจ้งซ่อมด้วยแบบฟอร์มยังทำงานได้')
replace(87, 'องค์ความรู้ที่ใช้ ได้แก่ ฐานข้อมูลเชิงสัมพันธ์และธุรกรรม สิทธิ์ API ประวัติข้อมูล การเตรียมและประเมิน Clustering การหาค่าเหมาะที่สุดแบบหลายวัตถุประสงค์ การวัดความเป็นธรรมและอธิบายผล Prompt Engineering และการประเมิน LLM ภาษาไทย การผสานข้อความกับตำแหน่ง การจัดการงานตามเวลาและการทำงานซ้ำ และการทดสอบระบบร่วมกัน')

# Expand the score table rather than retaining the old clustering-only scope.
t = d.tables[2]
updates = {
 'SW02': ('ข้อมูลที่พักและประวัติการพัก', 'ตรวจบ้านและห้อง ความจุ การพักทับซ้อน และธุรกรรมข้อมูล'),
 'SW03': ('โควตาและยืนยันการจัดสรร', 'ตรวจสิทธิ์ แผนกต้นทางและปัจจุบัน ยืนยันผลแนะนำ และประวัติเปลี่ยนสิทธิ์'),
 'SW04': ('แผนผังและรายงาน', 'ตรวจตำแหน่ง หน่วยข้างเคียง ผลแนะนำ คะแนนระหว่างกลุ่ม และงานซ่อมตามความเร่งด่วน'),
 'SW05': ('คำร้องแจ้งซ่อมและสถานะ', 'ตรวจสิทธิ์ แบบฟอร์มแก้ผลสกัด ความเร่งด่วน สถานะและประวัติปิดงาน'),
 'AI03': ('ประเมิน Clustering', 'ตรวจคุณภาพและความคงที่ของกลุ่ม เทียบกฎและความเห็นผู้ดูแล'),
 'IN01': ('เชื่อมเว็บ ฐานข้อมูล และ AI', 'ตรวจผลจัดสรร LLM และปัญหาซ้ำ รวมสิทธิ์และกรณีบริการไม่พร้อม'),
 'IN02': ('ทดสอบการทำงานร่วมกัน', 'ตรวจความจุ สิทธิ์ ยืนยันผลจัดสรร เคสอันตราย การแก้ผล AI และการเรียกงานซ้ำ'),
 'IN03': ('ติดตั้งและสาธิตระบบ', 'ตรวจเว็บ ฐานข้อมูล บริการ AI และตัวเรียกงาน พร้อมคู่มือติดตั้ง'),
}
for row in t.rows[1:]:
    code = row.cells[0].text
    if code in updates:
        row.cells[2].text, row.cells[3].text = updates[code]
extra = [
 ['AI04','AI','แนะนำจัดสรรหลายวัตถุประสงค์','ตรวจข้อจำกัด ความเข้ากันได้ ระยะทาง การย้าย และเวลา เทียบลำดับคำขอ','ซับซ้อน','1','3','คนที่ 1'],
 ['AI05','AI','ความเป็นธรรมและคำอธิบายผล','ตรวจคะแนนระหว่างกลุ่ม ทางเลือก และเหตุผลที่ตรงกับข้อมูลและคะแนนจริง','ปานกลาง','1','2','คนที่ 2'],
 ['AI06','AI','LLM สกัดและคัดแยกคำร้อง','เทียบอย่างน้อย 3 โมเดล zero-shot และ few-shot วัดรายช่อง recall อันตราย รูปแบบ เวลาและค่าใช้จ่าย','ซับซ้อน','1','3','คนที่ 3'],
 ['AI07','AI','ตรวจปัญหาซ้ำจากข้อความและตำแหน่ง','ประเมินกลุ่มปัญหาซ้ำกับตัวอย่างที่ผู้ดูแลรับรองและแสดงผลบนผัง','ปานกลาง','1','2','คนที่ 2'],
]
anchor = next(r._tr for r in t.rows if r.cells[0].text == 'AI03')
for values in extra:
    row = t.add_row()
    for cell, value in zip(row.cells, values):
        cell.text = value
    anchor.addnext(row._tr)
    anchor = row._tr
replace(89, 'คะแนนเป็นข้อเสนอเบื้องต้นตามระดับงานเดิมเพื่อให้อาจารย์พิจารณา งาน AI04 นับอัลกอริทึมจัดสรร AI05 นับการวัดความเป็นธรรมและอธิบายผล AI06 นับการทดลอง LLM และ AI07 นับการตรวจปัญหาซ้ำ ส่วน SW นับหน้าจอและกฎธุรกิจ และ IN นับการเชื่อมกับการทดสอบร่วมกัน ไม่ใช้ผลทดลองชิ้นเดียวอ้างคะแนนซ้ำ การเพิ่มฟังก์ชันต้องประเมินเวลาทำงานใหม่ก่อนเริ่มพัฒนา')
replace(91, 'คะแนนที่เสนอหลังปรับให้รองรับแนวทางอาจารย์ประกอบด้วย Software 18 คะแนน AI 17 คะแนน และ Integration 8 คะแนน รวม 43 คะแนน เฉลี่ย 14.33 คะแนนต่อคน มีด้านหลัก Software และ AI และไม่มี IoT/Embedded คะแนนดังกล่าวยังต้องได้รับการพิจารณาจากอาจารย์ ไม่ใช่ผลรับรองขอบเขตหรือภาระงาน')
d.tables[0].cell(1,1).text = '43'
summary = d.tables[3]
for row in summary.rows[1:]:
    if row.cells[0].text == 'AI': row.cells[1].text = '17'
    if row.cells[0].text == 'คะแนนรวม': row.cells[1].text = '43'
    if row.cells[0].text == 'คะแนนเฉลี่ยต่อคน': row.cells[1].text = '14.33'
roles = [
 ['คนที่ 1','SW01 SW02 SW03 SW06 AI04','ฐานข้อมูล สิทธิ์ ประวัติการพัก โควตา รายการตรวจ และอัลกอริทึมจัดสรรหลายวัตถุประสงค์','แบบข้อมูล โค้ด API ผลตรวจสิทธิ์และความจุ โค้ดจัดสรรและผลเทียบลำดับคำขอ','13'],
 ['คนที่ 2','SW04 AI01 AI02 AI03 AI05 AI07 IN03','แผนผัง รายงาน Clustering ความเป็นธรรม คำอธิบายผล ปัญหาซ้ำ และติดตั้งระบบ','โค้ดผังและรายงาน แบบจำลอง ผลทดลองกลุ่ม ความเป็นธรรมและปัญหาซ้ำ คู่มือติดตั้ง','15'],
 ['คนที่ 3','SW05 SW07 AI06 IN01 IN02','แจ้งซ่อมภาษาธรรมชาติ ประเมิน LLM งานตามเวลา การเชื่อมบริการและทดสอบระบบ','ชุดทดสอบภาษาไทย ผลเทียบ LLM และ recall อันตราย โค้ดงานตามเวลาและผลทดสอบร่วมกัน','15'],
]
for row, values in zip(d.tables[4].rows[1:], roles):
    for cell, value in zip(row.cells, values): cell.text = value
for row, role in zip(d.tables[1].rows[1:], roles):
    row.cells[4].text = role[2]

# Keep teacher objectives and key problem framing; correct a misplaced citation.
text = original_text[9].replace('(Mahamood et al., 2023; Mohammed et al., 2026)', '(Mohammed et al., 2026)')
text = text.replace('และอาจถูกมองว่าไม่เป็นธรรมต่อบางกลุ่ม', 'และอาจถูกมองว่าไม่เป็นธรรมต่อบางกลุ่ม ข้อมูลผู้ขอที่พักที่ไม่ครบถ้วนยังเป็นประเด็นที่ต้องตรวจสอบก่อนจัดสรร (Mahamood et al., 2023)')
replace(9, text)
for index in (15,16,17,18,19,20,25,26,27,28,29,34,71,81,82):
    if p[index]._p.getparent() is not None:
        p[index]._p.getparent().remove(p[index]._p)

replace(93, '14 การรับรองของนักศึกษาและอาจารย์ที่ปรึกษา')
# Insert schedule immediately before the signature section, after work allocation table.
from docx.text.paragraph import Paragraph
element = OxmlElement('w:p')
p[93]._p.addprevious(element)
a = Paragraph(element, p[93]._parent)
a.text = '13 แผนดำเนินงานและการประเมินผล 8 เดือน'
a.style = p[35].style
a.paragraph_format.keep_with_next = True
schedule = [
 'เดือน 1 ยืนยันข้อมูลบ้านและหอพัก หน่วยจัดสรร ความจุ โควตา กะและข้อจำกัด สิทธิ์ใช้ข้อมูล นิยามกลุ่มและความเป็นธรรม และผู้รับรองคำตอบมาตรฐาน ประเมินชั่วโมงงานและทรัพยากรตามขอบเขตใหม่',
 'เดือน 2 ออกแบบฐานข้อมูล API ผังหน่วยข้างเคียง สถานะและสิทธิ์ พร้อมสร้างข้อมูลสังเคราะห์และชุดข้อความแจ้งซ่อม กำหนดวิธีแบ่งชุดข้อมูลและวิธีฐานสำหรับเปรียบเทียบ',
 'เดือน 3 พัฒนาระบบข้อมูล การพัก โควตา และคำร้อง ทดลอง Clustering วิธีค้นหาการจัดสรรและ LLM เบื้องต้น รวมระบบกรอกเองเมื่อบริการไม่พร้อม',
 'เดือน 4 เชื่อมต้นแบบครบกระบวนการให้สาธิตข้อมูลที่พัก ผลแนะนำพร้อมเหตุผล การยืนยันโดยผู้ดูแล และแจ้งซ่อมพร้อมตรวจผลสกัด เก็บข้อเสนอแนะบริษัท',
 'เดือน 5 ปรับอัลกอริทึมจัดสรร ประเมินข้อจำกัด ความเข้ากันได้ ความเป็นธรรม และเวลา เปรียบเทียบวิธีตามลำดับคำขอ รวมทดสอบกรณีไม่มีคำตอบ',
 'เดือน 6 เปรียบเทียบ LLM อย่างน้อย 3 ตัวด้วย zero-shot และ few-shot บนชุดทดสอบเดียวกัน ตรวจ recall เคสอันตราย และประเมินปัญหาซ้ำจากข้อความร่วมกับตำแหน่ง',
 'เดือน 7 เชื่อมรายการตรวจและอีเมลตามเวลา ทดสอบสิทธิ์ ธุรกรรม บริการ AI ขัดข้อง การทำงานซ้ำและเริ่มระบบใหม่ ให้ผู้ดูแลทดลองและปรับจากผลจริง',
 'เดือน 8 สรุปผลทดลองและข้อจำกัด จัดทำคู่มือติดตั้งและใช้งาน รายงาน โค้ดและชุดข้อมูลที่เผยแพร่ได้ เตรียมสาธิตและส่งมอบต้นแบบ',
 'การประเมินแยกเป็นคุณภาพ Clustering ผลจัดสรรและความเป็นธรรม ความสามารถ LLM โดยเน้น recall ของเคสอันตราย ความถูกต้องของกลุ่มปัญหาซ้ำ และการทำงานร่วมกันของระบบ เกณฑ์ยอมรับและจำนวนข้อมูลจริงให้ตกลงกับบริษัทก่อนทดสอบ รายงานค่าที่วัดได้พร้อมข้อจำกัดโดยไม่แสดงเป้าหมายเป็นผลสำเร็จ',
]
for text in schedule:
    a = insert_after(a, text)

d.add_heading('15 เอกสารอ้างอิง', level=1)
references = [
 'Mahamood, N. M., MacGregor, B., Schulz, R., Ab Majid, R., & Wan Rodi, W. N. (2023). Social housing allocation in Scotland: The adverse selection issues. Planning Malaysia, 21(26). https://doi.org/10.21837/pm.v21i26.1269',
 'Mbazor, D., Aigbavboa, C., & Thwala, W. (2024). A review of adequate residential housing provision for enhanced occupants’ work performance. International Journal of Real Estate Studies, 18(1), 66–75. https://doi.org/10.11113/intrest.v18n1.357',
 'Mohammed, A., Senses, S., Simmons, R., & Kumral, M. (2026). Mitigation of health and safety risks to employees at remote locations through shift scheduling. Safety Science, 201, 107261. https://doi.org/10.1016/j.ssci.2026.107261',
]
for text in references:
    ref = d.add_paragraph(text)
    ref.paragraph_format.keep_together = True

# Apply consistent readable Thai typography to accepted revisions and new cells.
all_paragraphs = list(d.paragraphs)
for table in d.tables:
    for row in table.rows:
        for cell in row.cells:
            all_paragraphs.extend(cell.paragraphs)
    for row in table.rows:
        trpr = row._tr.get_or_add_trPr()
        node = OxmlElement('w:cantSplit')
        trpr.append(node)
    header = OxmlElement('w:tblHeader')
    table.rows[0]._tr.get_or_add_trPr().append(header)
for paragraph in all_paragraphs:
    in_table = bool(paragraph._p.xpath('ancestor::w:tbl'))
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    paragraph.paragraph_format.line_spacing = 1.05 if in_table else 1.15
    paragraph.paragraph_format.space_after = Pt(3 if in_table else 6)
    for run in paragraph.runs:
        run.font.name = 'TH Sarabun New'
        fonts = run._r.get_or_add_rPr().get_or_add_rFonts()
        fonts.set(qn('w:eastAsia'), 'TH Sarabun New')
        fonts.set(qn('w:cs'), 'TH Sarabun New')
        run.font.size = Pt(16 if not paragraph._p.xpath('ancestor::w:tbl') else 14)
        # Remove inherited character spreading from the teacher's tracked runs.
        for node in list(run._r.rPr):
            if node.tag in {qn('w:spacing'), qn('w:w'), qn('w:szCs')}:
                run._r.rPr.remove(node)
for paragraph in d.paragraphs:
    if paragraph.text and (paragraph.text[0].isdigit() and len(paragraph.text) < 100):
        paragraph.paragraph_format.keep_with_next = True
        for run in paragraph.runs: run.bold = True
title = d.paragraphs[0]
title.style = 'Title'
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
for run in title.runs:
    run.font.color.rgb = RGBColor(0, 0, 0)
    run.font.size = Pt(22)
    run.bold = True
for node in list(title._p.pPr):
    if node.tag == qn('w:pBdr'): title._p.pPr.remove(node)
for style in d.styles:
    for node in list(style.element.iter(qn('w:pBdr'))):
        node.getparent().remove(node)
for paragraph in d.paragraphs:
    if paragraph.text == '15 เอกสารอ้างอิง':
        paragraph.paragraph_format.page_break_before = True
# Give added function rows the same cell borders and geometry as existing rows.
template_row = d.tables[2].rows[1]
for row in d.tables[2].rows:
    if row.cells[0].text in {'AI04','AI05','AI06','AI07'}:
        for cell, template_cell in zip(row.cells, template_row.cells):
            if cell._tc.tcPr is not None: cell._tc.remove(cell._tc.tcPr)
            cell._tc.insert(0, deepcopy(template_cell._tc.tcPr))
d.core_properties.title = 'ระบบบริหารที่พักอาศัยสวัสดิการด้วยปัญญาประดิษฐ์'
d.core_properties.comments = 'ปรับส่วนเดิมให้สอดคล้องกับฉบับอาจารย์ วันที่ 14 ตุลาคม 2026 คะแนนและแผนเป็นข้อเสนอรอพิจารณา'
d.save(OUTPUT)

rows = [[c.text for c in r.cells] for r in d.tables[2].rows[1:]]
totals = {kind: sum(int(r[6]) for r in rows if r[1] == kind) for kind in ('SW','AI','IN')}
owners = {owner: sum(int(r[6]) for r in rows if r[7] == owner) for owner in ('คนที่ 1','คนที่ 2','คนที่ 3')}
assert totals == {'SW':18,'AI':17,'IN':8}, totals
assert owners == {'คนที่ 1':13,'คนที่ 2':15,'คนที่ 3':15}, owners
assert sha256(SOURCE.read_bytes()).hexdigest() == source_hash
check = Document(OUTPUT)
assert all(check.paragraphs[[x.text for x in check.paragraphs].index(original_text[i])].text == original_text[i] for i in (2,3,22,23,24))
assert not list(check.element.iter(qn('w:ins'))) and not list(check.element.iter(qn('w:del')))
text = '\n'.join(x.text for x in check.paragraphs)
assert '632' not in text
assert 'การจัดอันดับหรือแนะนำบ้านรายหลัง การวิเคราะห์' not in text
assert 'การจัดกลุ่มปัญหาซ่อมซ้ำ การพยากรณ์' not in text
assert [x.text for x in check.paragraphs][-4] == '15 เอกสารอ้างอิง'
(QA/'validation.json').write_text(json.dumps({'source_sha256':source_hash,'source_unchanged':True,'teacher_titles_and_objectives_preserved':True,'scores':totals,'owners':owners,'total':sum(totals.values()),'function_count':len(rows),'tracked_changes_remaining':False},ensure_ascii=False,indent=2), encoding='utf-8')
(QA/'aligned-text.txt').write_text(text+'\n\n'+'\n'.join(' | '.join(row) for row in rows),encoding='utf-8')
print(json.dumps({'output':str(OUTPUT),'scores':totals,'owners':owners,'source_unchanged':True},ensure_ascii=False))
from update_proposal_sections_9_onward import update
update()
