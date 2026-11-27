"""Create the editable revision from the reviewed PDF, without changing its sources."""
from pathlib import Path
from copy import deepcopy
import re, json, hashlib, sys, zipfile
import xml.etree.ElementTree as E
from html import escape
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION_START, WD_ORIENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
TMP=ROOT/'tmp/draft4-review'
OUT=ROOT/'Doc/Draft/revised-261018'
sys.path.insert(0,str(TMP/'python-packages'))
import pymupdf
PDF=next((ROOT/'Doc/Draft').glob('*.pdf'))
SOURCE=TMP/'01-Teacher-reviewed-converted.docx'
BASE=Document(SOURCE)
FUNCTIONS=[[c.text.strip() for c in r.cells] for t in BASE.tables[2:4] for r in t.rows]
FUNCTION_NAMES=['บัญชีและสิทธิ์ผู้ใช้','ข้อมูลที่พักและประวัติการพัก','โควตาและยืนยันการจัดสรร','แผนผังที่พักและรายงาน','คำร้องแจ้งซ่อมและสถานะ','รายการตรวจตามรอบ','อีเมลสรุปและแจ้งเตือนเคสอันตราย','เตรียมข้อมูลครัวเรือน','จัดกลุ่มครัวเรือนด้วย K-Means','ประเมินการจัดกลุ่ม','จัดสรรหลายวัตถุประสงค์','ความเป็นธรรมและอธิบายผล','LLM สกัดและจัดลำดับคำร้อง','เชื่อมเว็บ ฐานข้อมูล และบริการ AI','ทดสอบกระบวนการร่วมกัน','ติดตั้งและสาธิตต้นแบบ']
for row,name in zip([r for r in FUNCTIONS if re.match(r'^(SW|AI|IN)\d',r[0])],FUNCTION_NAMES):row[2]=name
DISPLAY_NAMES={'SW02':'ข้อมูลที่พัก\nและประวัติการพัก','SW03':'โควตาและยืนยัน\nการจัดสรร','SW07':'อีเมลสรุปและแจ้งเตือน\nเคสอันตราย','AI02':'จัดกลุ่มครัวเรือน\nด้วย K-Means','AI05':'ความเป็นธรรม\nและอธิบายผล','AI06':'LLM สกัดและ\nจัดลำดับคำร้อง'}
for row in FUNCTIONS:
    if row[0] in DISPLAY_NAMES:row[2]=DISPLAY_NAMES[row[0]]
    if row[0]=='AI05':row[3]='วัดความแตกต่างของคะแนนระหว่างกลุ่ม\nแสดงทางเลือกพร้อมเหตุผล\nที่ตรวจสอบกับข้อมูลได้'
MEMBERS=[[c.text.strip() for c in r.cells] for r in BASE.tables[1].rows]
OWNERS=[[c.text.strip().replace('โคด','โค้ด') for c in r.cells] for r in BASE.tables[6].rows]
PAGES=[(TMP/f'page-{i}.txt').read_text(encoding='utf-8').split('\n',1)[1] for i in range(1,11)]

def clean(t):
    t=re.sub(r'([–-])\s*\n\s*',r'\1',t)
    for _ in range(3):t=re.sub(r'([ก-๙])[^\S\n]*\n\s*([ก-๙])',r'\1\2',t)
    return re.sub(r'\s+',' ',t).strip()

def font(r,size=16,bold=False,color='000000'):
    r.font.name='TH Sarabun New';r.font.size=Pt(size);r.font.bold=bold;r.font.color.rgb=RGBColor.from_string(color)
    pr=r._element.get_or_add_rPr();fs=pr.rFonts
    if fs is not None:
        for a in ['ascii','hAnsi','eastAsia','cs']:fs.set(qn('w:'+a),'TH Sarabun New')
    sz=OxmlElement('w:szCs');sz.set(qn('w:val'),str(int(size*2)));pr.append(sz)

def field(p):
    r=p.add_run();f=OxmlElement('w:fldSimple');f.set(qn('w:instr'),'PAGE');r._r.addnext(f)

def setup(d):
    s=d.sections[0];s.page_width=Inches(8.5);s.page_height=Inches(11)
    s.top_margin=Inches(.65);s.bottom_margin=Inches(.65);s.left_margin=Inches(.72);s.right_margin=Inches(.72)
    s.footer_distance=Inches(.28)
    for name in ['Normal','Title','Heading 1','Heading 2','Caption']:
        st=d.styles[name];st.font.name='TH Sarabun New';st.font.color.rgb=RGBColor(0,0,0)
        st.font.size=Pt(16 if name=='Normal' else 18)
        for border in st.element.xpath('.//w:pBdr'):border.getparent().remove(border)
    d.styles['Normal'].paragraph_format.line_spacing=Pt(18)
    d.styles['Normal'].paragraph_format.space_after=Pt(3)
    footer=s.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
    font(footer.add_run('หน้า '),14);field(footer)

def para(d,text='',kind='body'):
    p=d.add_paragraph();p.paragraph_format.widow_control=True
    if kind in ['heading','subheading']:
        p.style='Heading 1' if kind=='heading' else 'Heading 2'
        p.paragraph_format.space_before=Pt(9 if kind=='heading' else 6)
        p.paragraph_format.space_after=Pt(3);p.paragraph_format.keep_with_next=True
        font(p.add_run(text),18 if kind=='heading' else 16,True)
    else:
        p.paragraph_format.line_spacing=Pt(18);p.paragraph_format.space_after=Pt(3)
        if kind=='body':p.paragraph_format.first_line_indent=Inches(.30)
        if re.match(r'^\(?\d+\)',text):
            p.paragraph_format.left_indent=Inches(.25);p.paragraph_format.first_line_indent=Inches(-.25)
        font(p.add_run(text))
    return p

def table(d,rows,widths,size=14):
    t=d.add_table(rows=0, cols=len(rows[0]));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
    for c,w in zip(t.columns,widths):c.width=Inches(w)
    for ri,row in enumerate(rows):
        cells=t.add_row().cells
        for ci,(c,txt) in enumerate(zip(cells,row)):
            c.width=Inches(widths[ci]);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            p=c.paragraphs[0];p.paragraph_format.space_after=Pt(2);p.paragraph_format.space_before=Pt(2);p.paragraph_format.line_spacing=Pt(size+1)
            if ci in [0,len(row)-1] or (len(row)==8 and ci in [1,4,5,6]):p.alignment=WD_ALIGN_PARAGRAPH.CENTER
            font(p.add_run(txt),size,ri==0,'FFFFFF' if ri==0 else '000000')
            pr=c._tc.get_or_add_tcPr();sh=OxmlElement('w:shd');sh.set(qn('w:fill'),'1B3B60' if ri==0 else ('F3F6F9' if ri%2==0 else 'FFFFFF'));pr.append(sh)
            margins=OxmlElement('w:tcMar')
            for a in ['top','left','bottom','right']:
                x=OxmlElement('w:'+a);x.set(qn('w:w'),'65');x.set(qn('w:type'),'dxa');margins.append(x)
            pr.append(margins)
            borders=OxmlElement('w:tcBorders')
            for a in ['top','left','bottom','right']:
                x=OxmlElement('w:'+a);x.set(qn('w:val'),'single');x.set(qn('w:sz'),'6');x.set(qn('w:color'),'D9D9D9');borders.append(x)
            pr.append(borders)
        trpr=t.rows[-1]._tr.get_or_add_trPr();trpr.append(OxmlElement('w:cantSplit'))
        if ri==0:trpr.append(OxmlElement('w:tblHeader'))
    para(d,'','plain').paragraph_format.space_after=Pt(0)
    return t

def listed(d,text):
    lines=[x.strip() for x in text.splitlines() if x.strip()]
    chunks=[]
    for line in lines:
        if re.match(r'^(?:\(\d+\)|\d+\))',line):chunks.append(line)
        elif chunks:chunks[-1]+='\n'+line
        else:chunks.append(line)
    for t in chunks:para(d,clean(t),'plain')

def diagram():
    W,H=1600,930
    book=E.Element('mxfile',host='app.diagrams.net',type='device',version='24.7.17')
    dia=E.SubElement(book,'diagram',id='architecture-261018',name='สถาปัตยกรรมระบบ')
    model=E.SubElement(dia,'mxGraphModel',page='1',pageWidth=str(W),pageHeight=str(H),grid='1',gridSize='10',background='#ffffff')
    root=E.SubElement(model,'root');E.SubElement(root,'mxCell',id='0');E.SubElement(root,'mxCell',id='1',parent='0')
    im=Image.new('RGB',(W*2,H*2),'white');draw=ImageDraw.Draw(im)
    fonts={s:ImageFont.truetype('C:/Windows/Fonts/tahoma.ttf',s*2) for s in [21,22,24,25,29]}
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="100%" height="100%" fill="white"/><defs><marker id="arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto-start-reverse"><path d="M0,0 L10,4 L0,8 Z" fill="#42566D"/></marker></defs>']
    nodes={};edge_count=0
    def txt(x,y,text,size=24,color='#162E48'):
        draw.text((x*2,y*2),text,font=fonts[size],fill=color,anchor='mm')
        svg.append(f'<text x="{x}" y="{y}" text-anchor="middle" dominant-baseline="middle" font-family="Tahoma" font-size="{size}" fill="{color}">{escape(text)}</text>')
    def node(id,x,y,w,h,lines,fill='#F3F6FA',stroke='#9FB3CA',size=24,kind='box'):
        nodes[id]=(x,y,w,h)
        style=f'rounded=1;whiteSpace=wrap;html=1;fontFamily=Tahoma;fontSize={size};fillColor={fill};strokeColor={stroke};fontColor=#162E48;spacing=10;'
        if kind=='db':style+='shape=cylinder3;boundedLbl=1;'
        c=E.SubElement(root,'mxCell',id=id,value='<br>'.join(escape(t) for t in lines),style=style,vertex='1',parent='1')
        E.SubElement(c,'mxGeometry',x=str(x),y=str(y),width=str(w),height=str(h),attrib={'as':'geometry'})
        draw.rounded_rectangle((x*2,y*2,(x+w)*2,(y+h)*2),radius=18,fill=fill,outline=stroke,width=3)
        svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>')
        step=34;top=y+h/2-(len(lines)-1)*step/2
        for i,line in enumerate(lines):txt(x+w/2,top+i*step,line,size)
    def edge(a,b,points,dashed=False,both=False):
        nonlocal edge_count
        edge_count+=1
        x1,y1,w1,h1=nodes[a];x2,y2,w2,h2=nodes[b]
        # Explicit connection ports and waypoints make the diagram editable without rerouting through labels.
        sx,sy=points[0];tx,ty=points[-1]
        ports=f'exitX={(sx-x1)/w1};exitY={(sy-y1)/h1};entryX={(tx-x2)/w2};entryY={(ty-y2)/h2};'
        style='edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=block;endFill=1;strokeColor=#42566D;strokeWidth=2;'+ports
        if dashed:style+='dashed=1;'
        if both:style+='startArrow=block;startFill=1;'
        c=E.SubElement(root,'mxCell',id=f'edge-{edge_count}',edge='1',parent='1',source=a,target=b,style=style)
        g=E.SubElement(c,'mxGeometry',relative='1',attrib={'as':'geometry'});arr=E.SubElement(g,'Array',attrib={'as':'points'})
        for x,y in points[1:-1]:E.SubElement(arr,'mxPoint',x=str(x),y=str(y))
        xy=[(x*2,y*2) for x,y in points]
        if dashed:
            for (x,y),(xx,yy) in zip(xy,xy[1:]):
                length=((xx-x)**2+(yy-y)**2)**.5
                for k in range(0,int(length),18):
                    end=min(k+10,length);draw.line((x+(xx-x)*k/length,y+(yy-y)*k/length,x+(xx-x)*end/length,y+(yy-y)*end/length),fill='#42566D',width=4)
        else:draw.line(xy,fill='#42566D',width=4)
        def arrow(p,q):
            x,y=p;xx,yy=q;dx=xx-x;dy=yy-y;l=(dx*dx+dy*dy)**.5;ux,uy=dx/l,dy/l
            draw.polygon([(xx,yy),(xx-ux*18-uy*8,yy-uy*18+ux*8),(xx-ux*18+uy*8,yy-uy*18-ux*8)],fill='#42566D')
        arrow(xy[-2],xy[-1])
        if both:arrow(xy[1],xy[0])
        path='M '+' L '.join(f'{x},{y}' for x,y in points)
        svg.append(f'<path d="{path}" fill="none" stroke="#42566D" stroke-width="2" marker-end="url(#arrow)"'+(' marker-start="url(#arrow)"' if both else '')+(' stroke-dasharray="6,4"' if dashed else '')+'/>')
    txt(800,30,'สถาปัตยกรรมและการไหลของข้อมูลของระบบ',29)
    node('users',25,90,300,225,['ผู้ใช้งาน 3 กลุ่ม','1 ผู้ดูแลบ้านพัก','2 พนักงานผู้พักอาศัย','3 ผู้ดูรายงาน'],size=25)
    node('web',390,90,370,225,['เว็บแอปพลิเคชัน','แผนผังและรายงานตามสิทธิ์','จัดการข้อมูลและยืนยันจัดสรร','ตรวจข้อมูลและส่งคำร้องแจ้งซ่อม'],fill='#EEF5FF',size=24)
    node('api',390,410,370,230,['ส่วนหลังบ้านและ API','ตรวจสิทธิ์และกฎธุรกิจ','ตรวจโควตา ความจุ และข้อมูลล่าสุด','บันทึกเมื่อผู้ดูแลยืนยัน','ลบข้อมูลส่วนบุคคลก่อนเรียก LLM'],fill='#EDF8F2',stroke='#75AE92',size=22)
    node('allocation',875,80,695,205,['บริการแนะนำการจัดสรรที่พัก','Clustering → CP-SAT → ความเป็นธรรมและคำอธิบาย','ข้อมูลครัวเรือน โควตา ความจุ และหน่วยข้างเคียง','ส่งทางเลือกไม่เกิน 3 ทางให้ผู้ดูแลพิจารณา'],fill='#F4F0FF',size=24)
    node('llm',875,380,695,230,['บริการสกัดข้อมูลแจ้งซ่อมด้วย LLM','ข้อความที่ลบข้อมูลส่วนบุคคล → LLM → ตรวจ JSON','ประเภทปัญหา สถานที่ ความเร่งด่วน และรายละเอียด','ผู้พักตรวจและแก้ไขก่อนยืนยันส่ง','กรอกเองได้เมื่อแบบจำลองไม่พร้อมหรือผลไม่ครบ'],fill='#FFF5EB',size=24)
    node('db',25,735,735,165,['ฐานข้อมูล PostgreSQL','ที่พัก ครัวเรือน โควตา การจัดสรร และประวัติการพัก','คำร้อง รายการตรวจ ผลเดิมของ AI และประวัติการส่งอีเมล'],fill='#FFFBE9',stroke='#CFB75A',size=24,kind='db')
    node('jobs',875,715,695,185,['งานตามเวลาและการแจ้งเตือน','รายการตรวจใกล้ถึงกำหนดหรือเกินกำหนด → สรุปรายวัน','คำร้องอันตรายที่ยืนยันแล้ว → แจ้งอีเมลทันที','คีย์ไม่ซ้ำ ลองส่งใหม่ไม่เกิน 2 ครั้ง และบันทึกผล'],fill='#EFF3F8',size=24)
    edge('users','web',[(325,200),(390,200)],both=True)
    edge('web','api',[(575,315),(575,410)],both=True)
    edge('api','allocation',[(760,450),(815,450),(815,185),(875,185)],both=True)
    edge('api','llm',[(760,540),(875,540)],both=True)
    edge('api','db',[(520,640),(520,735)],both=True)
    edge('db','jobs',[(760,825),(875,825)],dashed=True,both=True)
    edge('api','jobs',[(700,640),(700,680),(1220,680),(1220,715)],dashed=True)
    im.save(OUT/'architecture-revised.png');svg.append('</svg>');(OUT/'architecture-revised.svg').write_text(''.join(svg),encoding='utf-8')
    E.ElementTree(book).write(OUT/'architecture-revised.drawio',encoding='utf-8',xml_declaration=True)
    return len(nodes),edge_count

def revised():
    d=Document();setup(d)
    p=d.add_paragraph(style='Title');p.alignment=WD_ALIGN_PARAGRAPH.CENTER;font(p.add_run('แบบเสนอโครงการ'),24,True)
    para(d,'1 ข้อมูลโครงงาน','heading')
    intro=PAGES[0].split('1 ข้อมูลโครงงาน',1)[1].split('จำนวนสมาชิก',1)[0]
    parts=re.split(r'(?=ชื่อโครงงานภาษาไทย|ชื่อโครงงานภาษาอังกฤษ|อาจารย์ที่ปรึกษาร่วม|อาจารย์ที่ปรึกษา )',intro)
    for t in parts:
        if t.strip():para(d,clean(t),'plain')
    table(d,[['จำนวนสมาชิก','คะแนนที่เสนอ','ด้านที่เกี่ยวข้อง'],['3','41','ด้านหลัก Software และ AI\nIntegration 8 คะแนน']], [1.3,1.5,4.25],16)
    para(d,'2 รายชื่อสมาชิกและบทบาทเบื้องต้น','heading');table(d,MEMBERS,[.42,.9,1.3,1.95,2.48],14)
    para(d,'3 ปัญหาและความสำคัญ','heading');para(d,'ปัญหาหรือความต้องการที่ต้องการแก้ไข','subheading')
    # Preserve the reviewed prose; join only lines split by PDF page wrapping.
    pdf=pymupdf.open(PDF)
    p2=[b[4] for b in pdf[1].get_text('blocks') if b[6]==0 and b[1]<730]
    start=PAGES[0].split('ปัญหาหรือความต้องการที่ต้องการแก้ไข',1)[1]
    p3lead=PAGES[2].split('ด้วยเหตุนี้',1)[0]
    paras=[start+p2[0],*p2[1:-1],p2[-1]+p3lead,'ด้วยเหตุนี้'+PAGES[2].split('ด้วยเหตุนี้',1)[1].split('4 วัตถุประสงค์',1)[0]]
    for t in paras:para(d,clean(t))
    para(d,'4 วัตถุประสงค์','heading');listed(d,PAGES[2].split('4 วัตถุประสงค์(เป็นข้อๆ)',1)[1].split('5 กลุ่มผู้ใช้',1)[0])
    para(d,'5 กลุ่มผู้ใช้หรือผู้มีส่วนได้ส่วนเสีย','heading')
    para(d,'ระบบต้นแบบรองรับผู้ใช้งาน 3 กลุ่มตามสิทธิ์การใช้งาน ได้แก่ ผู้ดูแลบ้านพัก พนักงานผู้พักอาศัย และผู้ดูรายงาน โดยกำหนดหน้าที่และขอบเขตการเข้าถึงข้อมูลดังนี้')
    usertext=PAGES[2].split('5 กลุ่มผู้ใช้หรือผู้มีส่วนได้ส่วนเสีย',1)[1].split('6 ขอบเขต',1)[0]
    listed(d,usertext.split('**',1)[0])
    para(d,'หน่วยงานซ่อมเป็นผู้มีส่วนได้ส่วนเสียที่แจ้งความคืบหน้าให้ผู้ดูแลปรับสถานะในระบบ จึงไม่ใช่กลุ่มผู้ใช้งานเพิ่มเติมของต้นแบบและไม่มีบัญชีผู้ใช้สำหรับช่าง')
    para(d,'6 ขอบเขตและฟังก์ชันการทำงาน','heading')
    scopeintro=clean(PAGES[2].split('6 ขอบเขตและฟังก์ชันการทำงาน (เป็นข้อๆ)',1)[1])
    scopeintro=scopeintro.split('และรองรับ')[0]+'และรองรับผู้ใช้งาน 3 กลุ่มตามหัวข้อ 5 ได้แก่ ผู้ดูแลบ้านพัก พนักงานผู้พักอาศัย และผู้ดูรายงาน'
    para(d,scopeintro)
    scope=PAGES[3]+'\n'+PAGES[4].split('7 ขอบเขต',1)[0]
    chunks=re.split(r'(?m)^(6\.\d+ .*)$',scope)
    for i in range(1,len(chunks),2):
        title=re.sub(r' \((?:SW|AI)[^)]*\)','',chunks[i]);para(d,title,'subheading');listed(d,chunks[i+1])
    para(d,'7 ขอบเขตที่ไม่รวมอยู่ในโครงงาน','heading')
    listed(d,PAGES[4].split('7 ขอบเขตที่ไม่รวมอยู่ในโครงงาน (เป็นข้อๆ)',1)[1]+'\n'+PAGES[5].split('8 ผลิตภัณฑ์',1)[0])
    para(d,'8 ผลิตภัณฑ์หรือระบบที่คาดว่าจะส่งมอบ','heading')
    listed(d,PAGES[5].split('8 ผลิตภัณฑ์หรือระบบที่คาดว่าจะส่งมอบ (เป็นข้อๆ)',1)[1].split('9 สถาปัตยกรรม',1)[0])
    s=d.add_section(WD_SECTION_START.NEW_PAGE);s.orientation=WD_ORIENT.LANDSCAPE;s.page_width=Inches(11);s.page_height=Inches(8.5)
    para(d,'9 สถาปัตยกรรมและภาพรวมของระบบเบื้องต้น','heading')
    p=d.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=1;p.add_run().add_picture(str(OUT/'architecture-revised.png'),width=Inches(9.5))
    p=para(d,'ภาพที่ 1 สถาปัตยกรรมและการไหลของข้อมูลของระบบบริหารที่พักอาศัยสวัสดิการด้วยปัญญาประดิษฐ์','plain');p.alignment=WD_ALIGN_PARAGRAPH.CENTER
    para(d,'คำอธิบายเส้นเชื่อม เส้นทึบแสดงการรับส่งข้อมูลผ่าน API หัวลูกศรระบุทิศทางข้อมูล ส่วนเส้นประแสดงการอ่านหรือบันทึกข้อมูลของงานอัตโนมัติและการเรียกส่งอีเมล ผลแนะนำการจัดสรรบันทึกได้เมื่อผู้ดูแลยืนยัน และผู้พักตรวจผลสกัดก่อนส่งคำร้อง','plain')
    s=d.add_section(WD_SECTION_START.NEW_PAGE);s.orientation=WD_ORIENT.PORTRAIT;s.page_width=Inches(8.5);s.page_height=Inches(11)
    narrative=PAGES[6].split('10 ตารางฟังก์ชัน',1)[0]
    segments=re.split(r'(?m)^(?=ระบบประกอบด้วย|การไหลของข้อมูลในการจัดสรรที่พัก|การไหลของข้อมูลในการแจ้งซ่อม|งานตามเวลา |เทคโนโลยีที่คาดว่าจะใช้ )',narrative)
    for text in segments:
        if text.strip():para(d,clean(text))
    para(d,'10 ตารางฟังก์ชันและคะแนนขอบเขตเบื้องต้น','heading')
    para(d,'ระดับความยาก ง่าย = 1 คะแนน ปานกลาง = 2 คะแนน ซับซ้อน = 3 คะแนน สูงมาก = 5 คะแนน','plain')
    table(d,FUNCTIONS,[.47,.4,1.4,2.2,.55,.5,.5,.98],13)
    para(d,'สูตร คะแนนรวมของฟังก์ชัน = คะแนนระดับความยาก × จำนวนฟังก์ชันที่ไม่ซ้ำกัน','plain')
    para(d,'11 สรุปคะแนนตามด้านและตรวจเกณฑ์ขนาดกลุ่ม','heading')
    para(d,'คะแนนตามขอบเขตที่เสนอรวม 41 คะแนน แบ่งเป็น Software 17 คะแนน AI 16 คะแนน และ Integration 8 คะแนน จาก 16 ฟังก์ชัน ค่าเฉลี่ยต่อคนเท่ากับ 13.67 คะแนนเมื่อปัดทศนิยมสองตำแหน่ง ผลตรวจในตารางเป็นการเทียบคะแนนตามเกณฑ์ มิใช่ผลวัดประสิทธิภาพของระบบที่พัฒนาแล้ว')
    summary=[['รายการ','คะแนนที่เสนอ','เกณฑ์กลุ่ม 3 คน','เกณฑ์กลุ่ม 4 คน','ผลเทียบเกณฑ์'],['AI','16','≥6 หากเป็นด้านหลัก','≥8 หากเป็นด้านหลัก','ผ่านตามคะแนน'],['Software','17','≥6 หากเป็นด้านหลัก','≥8 หากเป็นด้านหลัก','ผ่านตามคะแนน'],['IoT/Embedded','0','≥6 หากเป็นด้านหลัก','≥8 หากเป็นด้านหลัก','ไม่เป็นด้านหลัก'],['Integration','8','≥6','≥8','ผ่านตามคะแนน'],['จำนวนด้านหลัก','2','อย่างน้อย 2','อย่างน้อย 2','ผ่านตามคะแนน'],['คะแนนรวม','41','≥30','≥40','ผ่านตามคะแนน'],['คะแนนเฉลี่ยต่อคน','13.67','≥10','≥10','ผ่านตามคะแนน']]
    table(d,summary,[1.4,1,1.6,1.6,1.45],14)
    para(d,'12 การแบ่งงานรายบุคคล','heading');table(d,OWNERS,[.8,1.2,1.8,2.65,.6],13)
    para(d,'ข้อกำหนด สมาชิกทุกคนต้องมีงานทางเทคนิคที่ตรวจสอบได้ เช่น Design / Source Code / Model / Test หรือ Deployment งานเอกสารและการนำเสนออย่างเดียวไม่นับเป็นงานทางเทคนิคหลัก')
    para(d,'13 การรับรองของนักศึกษาและอาจารย์ที่ปรึกษา','heading')
    para(d,'ข้าพเจ้ารับรองว่าขอบเขตและคะแนนที่ระบุสะท้อนงานที่ทีมจะออกแบบ พัฒนา และทดสอบเอง และสมาชิกทุกคนมีความรับผิดชอบทางเทคนิคที่ตรวจสอบได้')
    table(d,[['ผู้ลงนาม','ชื่อ สกุล','ลายมือชื่อ','วันที่'],['นักศึกษา','นายสุพจน์ บำรุง','',''],['นักศึกษา','นายธนกฤต ทิพยฤกษ์','',''],['นักศึกษา','นายวรวิริยะ นวลนก','',''],['อาจารย์ที่ปรึกษา','ผู้ช่วยศาสตราจารย์ ดร.มัลลิกา เกลี้ยงเคล้า','',''],['อาจารย์ที่ปรึกษาร่วม','ผู้ช่วยศาสตราจารย์ ดร.กรัณรัตน์ ธรรมรักษ์','','']],[1.3,3.05,1.5,1.2],15)
    para(d,'เอกสารอ้างอิง','heading')
    refs=PAGES[9].split('เอกสารอ้างอิง',1)[1].split('ธนกฤตทิพยฤกษ์',1)[0]
    for t in re.split(r'(?=Mbazor,|Mohammed,)',refs):
        t=clean(t)
        if t:
            p=para(d,t,'plain');p.paragraph_format.left_indent=Inches(.35);p.paragraph_format.first_line_indent=Inches(-.35)
    d.core_properties.title='ข้อเสนอโครงการระบบบริหารจัดการที่พักอาศัยสวัสดิการพนักงาน ฉบับแก้ไขตามข้อเสนอแนะ 18 ตุลาคม 2569'
    d.save(OUT/'Proposal-AI-Driven-Workforce-Housing-Management-MK.docx')

def fix_conversion_layout():
    # Keep all converted source wording, annotation images and signatures, while removing PDF footer spacers.
    d=Document(SOURCE)
    # The PDF embeds THSarabunPSK; use the installed equivalent rather than Word's wider fallback.
    for r in d.element.xpath('.//w:r[w:t]'):
        pr=r.find(qn('w:rPr'))
        if pr is None:pr=OxmlElement('w:rPr');r.insert(0,pr)
        fs=pr.find(qn('w:rFonts'))
        if fs is None:fs=OxmlElement('w:rFonts');pr.insert(0,fs)
        for a in ['ascii','hAnsi','eastAsia','cs']:fs.set(qn('w:'+a),'TH Sarabun New')
    for pi,p in enumerate(list(d.paragraphs)):
        if re.fullmatch(r'หน้า\s+\d+\s*',p.text):p._p.getparent().remove(p._p)
        elif not p.text and not p._p.xpath('.//w:drawing') and not p._p.xpath('./w:pPr/w:sectPr'):
            p.paragraph_format.line_spacing=Pt(1);p.paragraph_format.space_before=Pt(0);p.paragraph_format.space_after=Pt(0)
            for r in p.runs:r.font.size=Pt(1)
        elif p.text:
            p.paragraph_format.widow_control=False
            if p.paragraph_format.line_spacing and not isinstance(p.paragraph_format.line_spacing,int):p.paragraph_format.line_spacing=Pt(18)
            if p.text.startswith('ตลอดจนประสิทธิภาพ'):
                p.paragraph_format.line_spacing=Pt(17)
    for s in d.sections:
        s.footer_distance=Inches(.22);p=s.footer.paragraphs[0];p.alignment=WD_ALIGN_PARAGRAPH.CENTER
        if not p.text:font(p.add_run('หน้า '),14);field(p)
    d.save(SOURCE)

if __name__=='__main__':
    counts=diagram();revised()
    files=[PDF,next((ROOT/'Doc/Draft').glob('*.docx')),ROOT/'Doc/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx',ROOT/'Doc/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx']
    hashes={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    fn=[r for r in FUNCTIONS if re.match(r'^(SW|AI|IN)\d',r[0])]
    assert len(fn)==16
    sums={k:sum(int(r[6]) for r in fn if r[0].startswith(k)) for k in ['SW','AI','IN']}
    assert sums=={'SW':17,'AI':16,'IN':8},sums
    ownership={r[0]:sum(int(f[6]) for f in fn if f[0] in r[1].split()) for r in OWNERS[1:]}
    assert sorted(ownership.values())==[13,14,14],ownership
    (TMP/'validation.json').write_text(json.dumps({'source_sha256':hashes,'functions':len(fn),'scores':sums,'ownership':ownership,'drawio_nodes':counts[0],'drawio_edges':counts[1]},ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'scores':sums,'owners':ownership,'diagram':counts},ensure_ascii=False))
