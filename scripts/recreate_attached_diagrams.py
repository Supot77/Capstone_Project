"""Recreate the six supplied screenshots as editable, uncompressed mxGraph XML."""
from pathlib import Path
import xml.etree.ElementTree as E
from html import escape
import json

OUT = Path(__file__).resolve().parents[1] / 'Doc/diagrams/attached-diagrams'
OUT.mkdir(parents=True, exist_ok=True)
INK='#1e293b'; LINE='#475569'; PALE='#f8fafc'
book=E.Element('mxfile',host='app.diagrams.net',version='24.7.17',type='device')
pages=[]

class Page:
    def __init__(self,name,w,h,title,subtitle,mono=False):
        self.name=name; self.w=w; self.h=h; self.mono=mono; self.n=0
        self.diagram=E.SubElement(book,'diagram',id=f'page-{len(pages)+1}',name=name)
        model=E.SubElement(self.diagram,'mxGraphModel',dx=str(w),dy=str(h),grid='1',gridSize='10',guides='1',tooltips='1',connect='1',arrows='1',fold='1',page='1',pageScale='1',pageWidth=str(w),pageHeight=str(h),math='0',shadow='0',background='#ffffff')
        self.root=E.SubElement(model,'root'); E.SubElement(self.root,'mxCell',id='0'); E.SubElement(self.root,'mxCell',id='1',parent='0')
        self.nodes={}; self.edges=[]
        self.node('title',20,5,w-40,36,[title],kind='text',size=23)
        self.node('subtitle',20,42,w-40,28,[subtitle],kind='text',size=18,color='#64748b',bold=False)
        pages.append(self)
    def node(self,id,x,y,w,h,lines,kind='box',size=20,color=None,bold=True):
        stroke='#111111' if self.mono else LINE
        fill='#ffffff' if self.mono else PALE
        shape={'box':'rounded=1;arcSize=10;','rect':'rounded=0;','diamond':'shape=rhombus;','start':'ellipse;','end':'shape=doubleEllipse;','open':'ellipse;','text':'text;strokeColor=none;fillColor=none;'}[kind]
        if kind in ('start','end'): fill=INK if not self.mono else '#ffffff'
        if kind=='start': fill=INK
        if kind=='open': fill='#ffffff'
        if id=='backend': fill=INK; color='#ffffff'
        label=''
        if lines:
            label=('<b>'+escape(lines[0])+'</b>' if bold else escape(lines[0]))
            if len(lines)>1: label+='<br><span style="font-size:'+str(size-2)+'px">'+'<br>'.join(escape(s) for s in lines[1:])+'</span>'
        style=f'{shape}html=1;whiteSpace=wrap;fontFamily=Tahoma;fontSize={size};fontColor={color or INK};strokeColor={stroke};strokeWidth=1.5;fillColor={fill};spacing=9;verticalAlign=middle;'
        if kind=='text': style+='strokeColor=none;fillColor=none;'
        c=E.SubElement(self.root,'mxCell',id=id,value=label,style=style,vertex='1',parent='1')
        E.SubElement(c,'mxGeometry',x=str(x),y=str(y),width=str(w),height=str(h),attrib={'as':'geometry'})
        self.nodes[id]=(x,y,w,h,lines,kind)
        return id
    def edge(self,a,b,label='',side=False,points=None,dashed=False,exitx=None,entryx=None):
        id=f'e{self.n}'; self.n+=1
        ports='exitX=1;exitY=0.5;entryX=0;entryY=0.5;' if side else 'exitX=0.5;exitY=1;entryX=0.5;entryY=0;'
        if points: ports='exitX=1;exitY=0.5;entryX=1;entryY=0.5;'
        if exitx is not None: ports=f'exitX={exitx};exitY=1;entryX={entryx if entryx is not None else 0.5};entryY=0;'
        style=f'edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=classic;endFill=1;strokeColor={"#111111" if self.mono else LINE};strokeWidth=1.5;fontFamily=Tahoma;fontSize=17;fontColor={INK};labelBackgroundColor=#ffffff;{ports}'
        if dashed: style+='dashed=1;'
        c=E.SubElement(self.root,'mxCell',id=id,value=label,style=style,edge='1',parent='1',source=a,target=b)
        g=E.SubElement(c,'mxGeometry',relative='1',attrib={'as':'geometry'})
        if label: E.SubElement(g,'mxPoint',x='0',y='-10',attrib={'as':'offset'})
        if points:
            arr=E.SubElement(g,'Array',attrib={'as':'points'})
            for x,y in points: E.SubElement(arr,'mxPoint',x=str(x),y=str(y))
        self.edges.append((a,b,label))

p=Page('01 สถาปัตยกรรมระบบ',1320,1000,'สถาปัตยกรรมระบบบริหารที่พักอาศัยสวัสดิการ','(Workforce housing system architecture)')
p.node('users',280,90,760,75,['ผู้ใช้งาน (Users)','ผู้ดูแลระบบ / ผู้พักอาศัย / ผู้ดูรายงาน'],kind='rect')
p.node('web',280,220,760,75,['เว็บแอปพลิเคชัน (Web application)','ข้อมูลที่พัก, แผนผัง, ตรวจทานการจัดสรร และแดชบอร์ดงานซ่อมบำรุง'],kind='rect')
p.node('backend',280,355,760,105,['ส่วนหลังบ้าน + API (Backend + API)','การควบคุมการเข้าถึง, กฎทางธุรกิจ และการยืนยันโดยผู้ดูแลระบบ','ตรวจสอบสิทธิ์และความจุของบ้านพักก่อนบันทึกการจัดสรร'],kind='rect')
modules=[('allocation',['ปัญญาประดิษฐ์แนะนำการจัดสรร','(Allocation AI)','จัดกลุ่มวิถีชีวิตครัวเรือน','การหาค่าเหมาะที่สุดหลายวัตถุประสงค์','ความเป็นธรรม + คำอธิบายผล','ส่งคืนทางเลือกการจัดสรร']),('llm',['โมเดลภาษาสำหรับงานซ่อม','(Maintenance LLM)','โมเดลที่มีอยู่ + Prompting','สกัดข้อมูลงานซ่อม 4 ช่อง','ประเมินความเร่งด่วนตามความปลอดภัย','ระบบสำรองให้กรอกเอง']),('recurring',['ปัญหาเกิดซ้ำ','(Recurring issues)','ข้อความแจ้งซ่อม + ตำแหน่ง','วิเคราะห์เวลาและความคล้ายคลึง','ส่งคืนรายการคำร้องที่เกี่ยวข้อง','ผู้ดูแลระบบตรวจทานการจัดกลุ่ม']),('jobs',['งานตามเวลา','(Scheduled jobs)','รายการตรวจบำรุงรักษาเชิงป้องกัน','สรุปอีเมลประจำวัน','จองรายการก่อนส่ง','จำกัดรอบลองใหม่ + บันทึก Log'])]
for i,(id,lines) in enumerate(modules): p.node(id,40+i*320,560,285,185,lines,kind='rect',size=17)
p.node('db',40,835,1245,105,['ฐานข้อมูลเชิงสัมพันธ์ (Relational database)','บ้าน / ห้อง, ความจุ, ครัวเรือน, การพักอาศัย, โควตา และหน่วยข้างเคียง','คำร้อง, ความเร่งด่วน, ผลลัพธ์ AI, ประวัติตรวจทาน, การตรวจเช็ก และ Log อีเมล'],kind='rect')
p.node('note',20,950,1280,45,['การตรวจสอบโดยมนุษย์: ผู้ดูแลยืนยันการจัดสรร; ผู้พักตรวจสอบข้อมูลแจ้งซ่อม','ลูกศรแสดงการแลกเปลี่ยนข้อมูล เส้นประแสดงการเรียกงานตามเวลา บริการ AI ใช้งานข้อมูลผ่านส่วนหลังบ้าน'],kind='text',size=16)
p.edge('users','web','การกระทำ / การดูข้อมูล'); p.edge('web','backend','API ตรวจสอบสิทธิ์')
for i,(id,_) in enumerate(modules): p.edge('backend',id,['คุณลักษณะ + กฎเกณฑ์','ข้อความแจ้งซ่อมภาษาไทย','ข้อความ + ตำแหน่ง','เรียก API ตามกำหนดเวลา'][i],dashed=i==3,exitx=(i+1)/5)
c=E.SubElement(p.root,'mxCell',id='database-link',edge='1',parent='1',source='backend',target='db',style=f'edgeStyle=orthogonalEdgeStyle;exitX=0;exitY=0.5;entryX=0;entryY=0.5;endArrow=classic;strokeColor={LINE};strokeWidth=2;')
g=E.SubElement(c,'mxGeometry',relative='1',attrib={'as':'geometry'}); arr=E.SubElement(g,'Array',attrib={'as':'points'})
for x,y in [(15,407),(15,887)]: E.SubElement(arr,'mxPoint',x=str(x),y=str(y))

def allocation(name,mono):
    p=Page(name,1320,1500,'กระบวนการแนะนำจัดสรรที่พัก','(Housing allocation activity)',mono)
    p.node('start',340,90,45,45,[],kind='start' if not mono else 'text')
    p.node('input',40,180,650,95,[('' if mono else '[หลังบ้าน] ')+'โหลดข้อมูลบ้านพักที่ได้รับอนุมัติ','ครัวเรือน, สิทธิ์, โควตา, ความจุ และหน่วยข้างเคียง'])
    p.node('cluster',40,330,650,90,['[AI] จัดกลุ่มวิถีชีวิตครัวเรือน','เตรียมคุณลักษณะและตีความกลุ่มพฤติกรรม'])
    p.node('opt',40,470,650,95,['[AI] การหาค่าเหมาะที่สุดหลายวัตถุประสงค์','ความเข้ากันได้, ระยะทาง, การย้ายผู้พัก และความเป็นธรรม'])
    p.node('feasible',65,620,600,125,['มีทางเลือกจัดสรร','ที่ผ่านข้อจำกัดหรือไม่?'],kind='diamond')
    p.node('none',845,635,410,95,['อธิบายสาเหตุของข้อจำกัด','ไม่มีการบันทึกการจัดสรร'])
    p.node('none_end',1028,780,45,45,[],kind='open' if mono else 'end')
    p.node('approve',65,820,600,140,['ตรวจทานทางเลือก + เหตุผลประกอบ','ยืนยันการจัดสรรหรือไม่?'],kind='diamond')
    p.node('revise',845,842,410,95,['ปรับข้อมูลนำเข้า','หรือกฎเกณฑ์ แล้วประมวลผลใหม่'])
    p.node('valid',65,1030,600,145,['ตรวจสอบข้อมูลล่าสุดซ้ำ','สิทธิ์, ความจุ และโควตา','ยังถูกต้องหรือไม่?'],kind='diamond')
    p.node('refresh',845,1055,410,95,['รีเฟรชข้อมูล','และคำนวณทางเลือกใหม่'])
    p.node('save',40,1250,650,95,[('[หลังบ้าน] ' if mono else '')+'บันทึกการจัดสรรที่ได้รับการยืนยัน','บันทึกในธุรกรรมเดียว + ประวัติการตัดสินใจ'])
    p.node('end',340,1405,45,45,[],kind='open' if mono else 'end')
    for a,b in [('start','input'),('input','cluster'),('cluster','opt'),('opt','feasible'),('none','none_end'),('save','end')]: p.edge(a,b)
    for a,b,label in [('feasible','approve','[ใช่ / Yes]'),('approve','valid','[ยืนยัน / Confirm]'),('valid','save','[ถูกต้อง / Valid]')]: p.edge(a,b,label)
    for a,b,label in [('feasible','none','[ไม่ใช่ / No]'),('approve','revise','[ปรับแก้ / Revise]'),('valid','refresh','[ข้อมูลเปลี่ยน / Changed]')]: p.edge(a,b,label,side=True)
    p.edge('revise','input',points=[(1300,890),(1300,227)])
    p.edge('refresh','opt',points=[(1275,1102),(1275,517)])
allocation('02 จัดสรรที่พัก (ภาพ 2)',False)
p=Page('03 แจ้งซ่อมและคัดแยกความเร่งด่วน',1680,2220,'ภาพที่ 9.3 Activity Diagram กระบวนการแจ้งซ่อมและคัดแยกความเร่งด่วน','(Maintenance reporting & urgency triage activity)')
p.node('start',397,85,45,45,[],kind='start')
p.node('input',70,170,700,85,['[ผู้พักอาศัย] พิมพ์ปัญหาด้วยภาษาไทยผ่านเว็บ','ระบุอาการหรือรายละเอียดปัญหาที่พบในที่พัก'])
p.node('auth',130,310,580,130,['[หลังบ้าน] ตรวจสอบสิทธิ์','และประวัติการพัก','มีสิทธิ์แจ้งซ่อมสำหรับหน่วยที่พักนี้หรือไม่?'],kind='diamond')
p.node('denied',1060,330,540,90,['แจ้งว่าไม่มีสิทธิ์และไม่สร้างคำร้อง','ให้ตรวจสอบสิทธิ์หรือข้อมูลประวัติการพัก'])
p.node('denied_end',1307,470,45,45,[],kind='end')
p.node('link',70,500,700,85,['[หลังบ้าน] เชื่อมคำร้องกับหน่วยที่พักตามประวัติ','ส่งเฉพาะข้อมูลที่จำเป็นให้ LLM'])
p.node('extract',70,640,700,105,['[LLM] สกัดข้อมูลเชิงโครงสร้าง 4 ช่อง','ประเภทปัญหา • สถานที่ภายในที่พัก','ระดับความเร่งด่วน • รายละเอียดของปัญหา'])
p.node('valid',130,805,580,150,['[หลังบ้าน] ตรวจสอบผลการสกัด','ตอบทันเวลา รูปแบบถูกต้อง','และข้อมูลครบทั้ง 4 ช่องหรือไม่?'],kind='diamond')
p.node('manual',1060,825,540,110,['[ผู้พักอาศัย] กรอกแบบฟอร์มด้วยตนเอง','เมื่อ LLM ขัดข้อง หมดเวลา หรือข้อมูลไม่ครบ','ความล้มเหลวไม่ใช้เป็นเหตุลดระดับความเร่งด่วน'])
p.node('merge',408,1020,24,24,[],kind='start')
p.node('review',70,1100,700,95,['[ผู้พักอาศัย] ตรวจสอบและแก้ไขข้อมูลก่อนส่ง','แสดงผลสกัดที่ผ่านการตรวจรูปแบบ หรือข้อมูลที่กรอกเอง'])
p.node('confirm',150,1255,540,130,['[ผู้พักอาศัย]','ยืนยันส่งคำร้องหรือไม่?'],kind='diamond')
p.node('edit',1060,1275,540,90,['[ผู้พักอาศัย] แก้ไขข้อมูล','กลับไปตรวจสอบก่อนยืนยันส่งคำร้อง'])
p.node('save',70,1450,700,110,['[หลังบ้าน] บันทึกคำร้องที่ผู้พักยืนยัน','แยกเก็บข้อความต้นทาง ผลการสกัด และข้อมูลที่แก้ไข','กรณีกรอกเอง ระบุว่าไม่มีผลสกัดจาก LLM'])
p.node('danger',130,1620,580,130,['คำร้องอาจเป็นอันตรายหรือไม่?'],kind='diamond')
p.node('priority',1060,1640,540,90,['แสดงคำร้องที่อาจเป็นอันตรายเป็นลำดับแรก','ให้ผู้ดูแลตรวจสอบความเร่งด่วนก่อน'])
p.node('admin',70,1825,700,90,['[ผู้ดูแล] ตรวจสอบความเร่งด่วนและดำเนินงาน','ติดตามคำร้องตามลำดับที่เหมาะสม'])
p.node('status',70,1970,700,110,['[ผู้ดูแล] ติดตามสถานะพร้อมเหตุผลและประวัติ','รับเรื่อง → กำลังดำเนินการ / รอดำเนินการ → เสร็จสิ้น','บันทึกเหตุผลและประวัติการดำเนินงานทุกครั้งที่เปลี่ยนสถานะ'])
p.node('end',397,2140,45,45,[],kind='end')
p.node('access_note',1050,1880,560,110,['ขอบเขตการเข้าถึงข้อมูล','ผู้พักเข้าถึงเฉพาะคำร้องของตน','ผู้ดูรายงานเข้าถึงข้อมูลตามสิทธิ์ที่บริษัทมอบหมาย'],kind='rect',size=18)
p.node('model_note',1050,2030,560,140,['แนวทางเลือกแบบจำลอง (แยกจากการส่งคำร้อง)','เปรียบเทียบ LLM อย่างน้อย 3 ตัว','ทั้ง zero-shot และ few-shot','ใช้ชุดข้อความและคำตอบมาตรฐานเดียวกัน'],kind='rect',size=18)
for a,b in [('start','input'),('input','auth'),('link','extract'),('extract','valid'),('merge','review'),('review','confirm'),('save','danger'),('admin','status'),('status','end'),('denied','denied_end')]: p.edge(a,b)
p.edge('auth','link','[มีสิทธิ์ / Yes]')
p.edge('auth','denied','[ไม่มีสิทธิ์ / No]',side=True)
p.edge('valid','merge','[ผ่าน / Valid]')
p.edge('valid','manual','[ขัดข้อง / หมดเวลา / ไม่ครบ]',side=True)
# Side routes join the main flow at explicit points, without crossing the notes.
def routed(a,b,label,ports,points):
    id=f'e{p.n}'; p.n+=1
    c=E.SubElement(p.root,'mxCell',id=id,value=label,edge='1',parent='1',source=a,target=b,style=f'edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=classic;strokeColor={LINE};strokeWidth=1.5;fontFamily=Tahoma;fontSize=17;labelBackgroundColor=#ffffff;{ports}')
    g=E.SubElement(c,'mxGeometry',relative='1',attrib={'as':'geometry'})
    if label: E.SubElement(g,'mxPoint',x='0',y='-10',attrib={'as':'offset'})
    arr=E.SubElement(g,'Array',attrib={'as':'points'})
    for x,y in points: E.SubElement(arr,'mxPoint',x=str(x),y=str(y))
    p.edges.append((a,b,label))
routed('manual','merge','','exitX=0.5;exitY=1;entryX=1;entryY=0.5;',[(1330,1032)])
p.edge('confirm','save','[ยืนยัน / Confirm]')
p.edge('confirm','edit','[ยังไม่ยืนยัน / แก้ไข]',side=True)
routed('edit','review','','exitX=1;exitY=0.5;entryX=1;entryY=0.5;',[(1640,1320),(1640,1147)])
p.edge('danger','admin','[ไม่พบข้อบ่งชี้อันตราย]')
p.edge('danger','priority','[อาจเป็นอันตราย]',side=True)
routed('priority','admin','','exitX=0.5;exitY=1;entryX=1;entryY=0.5;',[(1330,1785),(930,1785),(930,1870)])

p=Page('04 ปัญหาเกิดซ้ำและแผนผัง',1380,1250,'ภาพที่ 9.4 Activity Diagram กระบวนการผสานข้อความกับตำแหน่งและการแสดงผลบนผัง','(Recurring issue detection & spatial-text fusion activity)')
p.node('start',357,90,45,45,[],kind='start')
p.node('collect',40,185,680,95,['รวบรวมข้อมูลคำร้องแจ้งซ่อม','ข้อความแจ้งซ่อม, ประเภทปัญหา, เวลา และตำแหน่ง (บ้านหรือโซน)'])
p.node('analyse',40,335,680,95,['วิเคราะห์ความคล้ายของข้อความร่วมกับตำแหน่งและเวลา','ตรวจวัดความคล้ายคลึงเชิงข้อความ + ความใกล้ชิดของพื้นที่และช่วงเวลา'])
p.node('decision',90,485,580,135,['พบกลุ่มปัญหา','ที่เกิดซ้ำในพื้นที่เดียวกันหรือไม่?'],kind='diamond')
p.node('normal',910,505,430,95,['แสดงคำร้องตามสถานะปกติ','แสดงบนแผนผังโดยไม่มีการจัดกลุ่มปัญหาซ้ำ'])
p.node('normal_end',1103,660,45,45,[],kind='end')
p.node('group',40,700,680,95,['จัดกลุ่มปัญหาเกิดซ้ำและระบุเหตุผล','ระบุรายการต้นทาง, ระดับความเร่งด่วน และเหตุผลการจัดกลุ่ม'])
p.node('map',40,860,680,100,['แสดงกลุ่มปัญหาที่ควรติดตามบนแผนผัง','แสดงแยกจากผลการจัดสรรและกลุ่มครัวเรือน เพื่อความชัดเจนในการตีความ'])
p.node('review',40,1030,680,100,['ตรวจสอบความสัมพันธ์ของปัญหาก่อนนำไปใช้','ไม่มีการรวมคำร้องหรือปิดงานอัตโนมัติ (การตัดสินใจขึ้นกับผู้ดูแล)'])
p.node('end',357,1180,45,45,[],kind='end')
for a,b in [('start','collect'),('collect','analyse'),('analyse','decision'),('normal','normal_end'),('group','map'),('map','review'),('review','end')]: p.edge(a,b)
p.edge('decision','normal','[ไม่พบ / No]',side=True); p.edge('decision','group','[พบ / Yes]')

p=Page('05 ตรวจเชิงป้องกันและงานตามเวลา',1380,1420,'ภาพที่ 9.5 Activity Diagram กระบวนการตรวจเชิงป้องกันและงานตามเวลา','(Preventive maintenance & scheduled job activity)')
p.node('start',357,90,45,45,[],kind='start')
p.node('begin',40,185,680,95,['เริ่มทำงานตามรอบที่กำหนด','ทำงานอัตโนมัติร่วมกับส่วนหลังบ้านโดยไม่ต้องเปิดเว็บ'])
p.node('query',40,335,680,95,['ค้นหารายการจากฐานข้อมูล','รวมงานตรวจใกล้/เกินกำหนด และงานซ่อมที่ไม่เปลี่ยนสถานะเกินเกณฑ์'])
p.node('has',100,480,560,135,['มีรายการตรวจหรือ','งานซ่อมที่ต้องสรุปหรือไม่?'],kind='diamond')
p.node('skip',890,500,445,95,['ข้ามการส่งและบันทึกผล','ไม่มีรายการต้องส่ง รายการค้างยกไปสรุปวันถัดไป'])
p.node('side_end',1090,650,45,45,[],kind='end')
p.node('reserve',40,690,680,95,['ตรวจสอบอีเมลซ้ำ และ "จองงานก่อนส่ง"','กำหนดคีย์ตามประเภท/ผู้รับ/วัน ป้องกันตัวเรียกงานส่งซ้ำซ้อน'])
p.node('email',40,840,680,95,['จัดทำสรุปประจำวัน และเรียกบริการส่งอีเมล','ส่งอีเมลสรุปแบบเดียวไปยังกล่องอีเมลกลางของผู้ดูแล'])
p.node('success',140,985,480,135,['การส่งอีเมล','สำเร็จหรือไม่?'],kind='diamond')
p.node('retry',850,1005,510,95,['ลองส่งใหม่ (ไม่เกิน 2 ครั้งเพิ่มเติม)','หากผลไม่แน่ชัด ให้พักงานและบันทึก Error Log ให้ผู้ดูแลตรวจ'])
p.node('save',40,1190,680,95,['[หลังบ้าน] บันทึกผลสำเร็จและประวัติการส่ง','บันทึกสถานะ, เวลา และแยกหลักฐานยืนยันการส่งลงฐานข้อมูล'])
p.node('end',357,1340,45,45,[],kind='end')
for a,b in [('start','begin'),('begin','query'),('query','has'),('skip','side_end'),('reserve','email'),('email','success'),('save','end')]: p.edge(a,b)
p.edge('has','skip','[ไม่มี / No]',side=True); p.edge('has','reserve','[มี / Yes]')
p.edge('success','retry','[ล้มเหลว / ไม่แน่ชัด]',side=True); p.edge('success','save','[สำเร็จ / Success]')
# Retry exits upward to the same final marker, as drawn in the supplied image.
c=E.SubElement(p.root,'mxCell',id='retry-end',edge='1',parent='1',source='retry',target='side_end',style=f'edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=0;entryX=0.5;entryY=1;endArrow=classic;strokeColor={LINE};strokeWidth=1.5;')
E.SubElement(c,'mxGeometry',relative='1',attrib={'as':'geometry'})

p=Page('06 กรอบการประเมินผล',1680,860,'ภาพที่ 9.6 แผนภาพกรอบการประเมินผลและการตรวจสอบระบบ','(System Evaluation and Verification Framework)')
p.node('data',170,100,1340,85,['ชุดข้อมูลทดสอบและการตั้งค่า (Test Datasets & Configurations)','ชุดข้อมูลสังเคราะห์ / ข้อมูลจริงที่ได้รับอนุญาต / ชุดข้อความภาษาไทย 200–300 ข้อความพร้อมคำตอบมาตรฐานที่ผู้ดูแลรับรอง'],size=19)
columns=[
['1. การจัดกลุ่มครัวเรือน','(Clustering Evaluation)','','วิธีทดสอบ:','• ทดลองหลายอัลกอริทึม/K','• เปรียบเทียบกับการแบ่งตามกฎ','','ตัวชี้วัด (Metrics):','• ค่า Silhouette Score','• ความคงที่เมื่อเปลี่ยนค่าเริ่มต้น','• ความหมายของกลุ่มตามที่ผู้ดูแลรับรอง'],
['2. การจัดสรรหลายวัตถุประสงค์','(Allocation Optimization)','','วิธีทดสอบ:','• เปรียบเทียบกับวิธีฐานลำดับคำขอ','• ทดสอบหลายขนาดข้อมูล/ค่าเริ่มต้น','','ตัวชี้วัด (Metrics):','• การละเมิดข้อจำกัด','• คะแนนความเข้ากันได้','• ความเป็นธรรมระหว่างกลุ่ม','• ระยะทาง / จำนวนการย้าย','• เวลาประมวลผล'],
['3. แบบจำลองภาษาแจ้งซ่อม','(LLM Evaluation)','','วิธีทดสอบ:','• เปรียบเทียบ LLM อย่างน้อย 3 ตัว','• ทั้ง Zero-shot และ Few-shot','','ตัวชี้วัด (Metrics):','• ความถูกต้องรายช่องข้อมูล 4 ช่อง','• ค่าเรียกคืน (Recall) เคสอันตราย','• สัดส่วนผลลัพธ์ในรูปแบบถูกต้อง','• เวลาตอบสนอง','• ค่าใช้จ่ายต่อข้อความ'],
['4. การตรวจปัญหาเกิดซ้ำ','(Recurring Issues)','','วิธีทดสอบ:','• ผสานข้อความ + ตำแหน่ง + เวลา','• ทดสอบกับข้อมูลในพื้นที่เดียวกัน','','ตัวชี้วัด (Metrics):','• เปรียบเทียบกับชุดตัวอย่าง','  ที่ผู้ดูแลรับรอง (Ground truth)','• ความแม่นยำในการจัดกลุ่มปัญหาซ้ำ']]
for i,lines in enumerate(columns):
    id=f'eval{i}'; p.node(id,20+i*420,265,395,420,lines,size=18)
    cell=p.root.find(f"mxCell[@id='{id}']"); cell.set('style',cell.get('style')+'align=left;verticalAlign=top;spacingTop=20;spacingLeft=22;arcSize=22;')
    p.edge('data',id,exitx=(i+0.5)/4)
p.node('audit',170,770,1340,75,['การจัดเก็บผลเพื่อตรวจสอบและทำซ้ำได้ (Auditability & Reproducibility)','บันทึกชุดข้อมูลที่ใช้ทดสอบ, ค่าเริ่มต้น/พารามิเตอร์, รุ่นแบบจำลอง/บริการ (Model Version) และผลการทดลองทั้งหมดอย่างเป็นระบบ'],size=18)
for i in range(4): p.edge(f'eval{i}','audit',exitx=0.5,entryx=(i+0.5)/4)

E.indent(book)
target=OUT/'workforce-housing-six-diagrams.drawio'
E.ElementTree(book).write(target,encoding='utf-8',xml_declaration=True)
report=[]
for i,p in enumerate(pages,1):
    single=E.Element('mxfile',host='app.diagrams.net',type='device'); single.append(p.diagram)
    E.ElementTree(single).write(OUT/f'{i:02d}-diagram.drawio',encoding='utf-8',xml_declaration=True)
    cells=p.root.findall('mxCell'); ids=[c.get('id') for c in cells]
    assert len(ids)==len(set(ids)),p.name
    for c in cells:
        assert 'image=' not in c.get('style','')
        if c.get('edge')=='1': assert c.get('source') in ids and c.get('target') in ids
        if c.get('vertex')=='1':
            g=c.find('mxGeometry'); x,y,w,h=[float(g.get(k)) for k in ('x','y','width','height')]
            assert min(x,y)>=0 and x+w<=p.w and y+h<=p.h,(p.name,c.get('id'))
    report.append(dict(page=p.name,vertices=sum(c.get('vertex')=='1' for c in cells),edges=sum(c.get('edge')=='1' for c in cells),native_editable=True))
assert len(E.parse(target).findall('diagram'))==6
(OUT/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
print(target)
