from pathlib import Path
from html import escape
from hashlib import sha256
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.text.paragraph import Paragraph
from docx.oxml import OxmlElement
from docx.shared import Inches, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'Doc/diagrams'
W,H,S=1400,1690,2
NAVY='#19385C'; INK='#263445'; LINE='#60758A'; PALE='#F1F5FA'

def scenes():
    # id, shape, x, y, width, height, label lines
    a=[
      ('start','start',400,95,40,40,[]),
      ('input_merge','merge',410,150,20,20,[]),
      ('input','action',100,185,640,110,['[Backend] Load approved housing data','Households, rights, quotas, capacity and adjacency']),
      ('cluster','action',100,360,640,100,['[AI] Cluster household lifestyles','Prepare features and interpret groups']),
      ('opt_merge','merge',410,485,20,20,[]),
      ('opt','action',100,525,640,110,['[AI] Multi-objective Optimization','Compatibility, distance, moves and fairness']),
      ('feasible','decision',100,700,640,160,['Any feasible','allocation alternative?']),
      ('none','action',930,725,350,110,['[Backend] Explain constraints','No allocation is saved']),
      ('none_end','end',1085,880,40,40,[]),
      ('approve','decision',100,935,640,170,['[Administrator]','Review alternatives + reasons','Confirm allocation?']),
      ('revise','action',930,960,350,110,['[Administrator] Revise inputs','or rules and rerun']),
      ('valid','decision',100,1180,640,170,['[Backend] Recheck data','Rights, capacity and quotas','Still valid?']),
      ('refresh','action',930,1205,350,110,['[Backend] Refresh data','and recompute alternatives']),
      ('save','action',100,1430,640,110,['[Backend] Save confirmed allocation','One transaction + decision history']),
      ('end','end',400,1610,40,40,[]),
    ]
    ae=[
      ('start','input_merge',[(420,135),(420,150)],''),
      ('input_merge','input',[(420,170),(420,185)],''),
      ('input','cluster',[(420,295),(420,360)],''),
      ('cluster','opt_merge',[(420,460),(420,485)],''),
      ('opt_merge','opt',[(420,505),(420,525)],''),
      ('opt','feasible',[(420,635),(420,700)],''),
      ('feasible','approve',[(420,860),(420,935)],'[Yes]'),
      ('feasible','none',[(740,780),(930,780)],'[No]'),
      ('none','none_end',[(1105,835),(1105,880)],''),
      ('approve','valid',[(420,1105),(420,1180)],'[Confirm]'),
      ('approve','revise',[(740,1020),(930,1020)],'[Revise]'),
      ('revise','input_merge',[(1280,1015),(1360,1015),(1360,160),(430,160)],''),
      ('valid','save',[(420,1350),(420,1430)],'[Valid]'),
      ('valid','refresh',[(740,1265),(930,1265)],'[Changed]'),
      ('refresh','opt_merge',[(1280,1260),(1320,1260),(1320,495),(430,495)],''),
      ('save','end',[(420,1540),(420,1610)],''),
    ]
    b=[
      ('start','start',400,95,40,40,[]),
      ('input','action',100,185,640,110,['[Resident] Describe the repair problem','[Backend] Verify access and identify housing unit']),
      ('llm','action',100,360,640,120,['[LLM] Extract four fields','Type, place, urgency and problem details']),
      ('valid','decision',100,555,640,170,['[Backend] Valid LLM result?','Four complete fields?']),
      ('manual','action',930,585,350,110,['[Resident] Fill manual form','No automatic urgency downgrade']),
      ('review_merge','merge',410,760,20,20,[]),
      ('review','action',100,810,640,120,['[Resident] Review and edit fields','Confirm before submitting the repair request']),
      ('save','action',100,1010,640,110,['[Backend] Save request and review history','Original text, fields, housing unit and time']),
      ('danger','decision',100,1190,640,170,['[Backend] Potential danger','to life or property?']),
      ('priority','action',930,1220,350,110,['[Backend] Display request first','[Administrator] Verify urgency']),
      ('track_merge','merge',410,1400,20,20,[]),
      ('track','action',100,1435,640,115,['[Administrator] Confirm urgency and update status','[System] Analyse recurring text + location']),
      ('end','end',400,1620,40,40,[]),
    ]
    be=[
      ('start','input',[(420,135),(420,185)],''),
      ('input','llm',[(420,295),(420,360)],''),
      ('llm','valid',[(420,480),(420,555)],''),
      ('valid','review_merge',[(420,725),(420,760)],'[Valid]'),
      ('valid','manual',[(740,640),(930,640)],'[Failed / invalid]'),
      ('manual','review_merge',[(1105,695),(1105,770),(430,770)],''),
      ('review_merge','review',[(420,780),(420,810)],''),
      ('review','save',[(420,930),(420,1010)],''),
      ('save','danger',[(420,1120),(420,1190)],''),
      ('danger','priority',[(740,1275),(930,1275)],'[Yes]'),
      ('danger','track_merge',[(420,1360),(420,1400)],'[No]'),
      ('priority','track_merge',[(1105,1330),(1105,1410),(430,1410)],''),
      ('track_merge','track',[(420,1420),(420,1435)],''),
      ('track','end',[(420,1550),(420,1620)],''),
    ]
    return [('housing-allocation-activity','Housing allocation activity',a,ae),('maintenance-llm-activity','Maintenance reporting activity',b,be)]

def render(stem,title,nodes,edges):
    OUT.mkdir(parents=True,exist_ok=True)
    im=Image.new('RGB',(W*S,H*S),'white'); dr=ImageDraw.Draw(im)
    def font(size,bold=False): return ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf' if bold else 'C:/Windows/Fonts/segoeui.ttf',size*S)
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img"><title>{escape(title)}</title><defs><marker id="arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0,0 L8,4.5 L0,9 Z" fill="{LINE}"/></marker></defs><rect width="{W}" height="{H}" fill="white"/><g font-family="Segoe UI,Arial,sans-serif">']
    def txt(x,y,text,size,bold=False,color=INK):
        dr.text((x*S,y*S),text,font=font(size,bold),fill=color,anchor='mm')
        svg.append(f'<text x="{x}" y="{y}" text-anchor="middle" dominant-baseline="middle" font-size="{size}" font-weight="{600 if bold else 400}" fill="{color}">{escape(text)}</text>')
    txt(700,42,title,40,True,NAVY)
    for source,target,pts,label in edges:
        dr.line([(x*S,y*S) for x,y in pts],fill=LINE,width=3*S)
        x,y=pts[-1]; px,py=pts[-2]
        if x==px: sign=1 if y>py else -1; triangle=[(x,y),(x-7,y-sign*13),(x+7,y-sign*13)]
        else: sign=1 if x>px else -1; triangle=[(x,y),(x-sign*13,y-7),(x-sign*13,y+7)]
        dr.polygon([(x*S,y*S) for x,y in triangle],fill=LINE)
        svg.append(f'<path d="M '+ ' L '.join(f'{x} {y}' for x,y in pts)+f'" fill="none" stroke="{LINE}" stroke-width="3" marker-end="url(#arrow)"/>')
        if label:
            if pts[0][0]==pts[-1][0]: lx=pts[0][0]+85; ly=(pts[0][1]+pts[-1][1])/2
            else: lx=(pts[0][0]+pts[-1][0])/2; ly=pts[0][1]-22
            txt(lx,ly,label,24,color=LINE)
    for key,kind,x,y,w,h,lines in nodes:
        if kind in ('start','end'):
            dr.ellipse((x*S,y*S,(x+w)*S,(y+h)*S),fill=NAVY if kind=='start' else 'white',outline=NAVY,width=3*S)
            svg.append(f'<circle cx="{x+w/2}" cy="{y+h/2}" r="{w/2}" fill="{NAVY if kind=="start" else "white"}" stroke="{NAVY}" stroke-width="3"/>')
            if kind=='end':
                dr.ellipse(((x+8)*S,(y+8)*S,(x+w-8)*S,(y+h-8)*S),fill=NAVY)
                svg.append(f'<circle cx="{x+w/2}" cy="{y+h/2}" r="12" fill="{NAVY}"/>')
            continue
        if kind in ('decision','merge'):
            pts=[(x+w/2,y),(x+w,y+h/2),(x+w/2,y+h),(x,y+h/2)]
            dr.polygon([(a*S,b*S) for a,b in pts],fill=PALE,outline=NAVY,width=3*S)
            svg.append('<polygon points="'+' '.join(f'{a},{b}' for a,b in pts)+f'" fill="{PALE}" stroke="{NAVY}" stroke-width="3"/>')
        else:
            dr.rounded_rectangle((x*S,y*S,(x+w)*S,(y+h)*S),radius=12*S,fill=PALE,outline=NAVY,width=2*S)
            svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{PALE}" stroke="{NAVY}" stroke-width="2"/>')
        for i,text in enumerate(lines):
            size=28 if w>400 else 23
            max_width=w*(0.48 if kind=='decision' else 0.9)
            while dr.textlength(text,font=font(size,i==0))>max_width*S: size-=1
            yy=y+h/2+(i-(len(lines)-1)/2)*35
            txt(x+w/2,yy,text,size,i==0)
    svg.append('</g></svg>'); body='\n'.join(svg)
    im.save(OUT/(stem+'.png'))
    (OUT/(stem+'.svg')).write_text(body,encoding='utf8')
    (OUT/(stem+'.html')).write_text('<!doctype html><meta charset="utf-8"><title>'+title+'</title><style>body{margin:0;background:#e8edf2;padding:24px}svg{max-width:1100px;display:block;margin:auto;width:100%;background:white}</style>'+body,encoding='utf8')
    mx=ET.Element('mxfile',host='app.diagrams.net'); dg=ET.SubElement(mx,'diagram',name=title,id=stem)
    model=ET.SubElement(dg,'mxGraphModel',page='1',pageWidth=str(W),pageHeight=str(H),grid='1')
    graph=ET.SubElement(model,'root'); ET.SubElement(graph,'mxCell',id='0'); ET.SubElement(graph,'mxCell',id='1',parent='0')
    for key,kind,x,y,w,h,lines in nodes:
        shape={'action':'rounded=1;arcSize=10;','decision':'rhombus;','merge':'rhombus;','start':'ellipse;','end':'shape=doubleEllipse;'}[kind]
        fill=NAVY if kind in ('start','end') else PALE
        style=shape+f'html=1;whiteSpace=wrap;fontFamily=Segoe UI;fontSize=26;fillColor={fill};strokeColor={NAVY};fontColor={INK};spacing=6;'
        cell=ET.SubElement(graph,'mxCell',id=key,vertex='1',parent='1',value='<br>'.join(escape(s) for s in lines),style=style)
        ET.SubElement(cell,'mxGeometry',x=str(x),y=str(y),width=str(w),height=str(h),attrib={'as':'geometry'})
    for i,(source,target,pts,label) in enumerate(edges):
        cell=ET.SubElement(graph,'mxCell',id=f'e{i}',edge='1',parent='1',source=source,target=target,value=label,style=f'edgeStyle=orthogonalEdgeStyle;rounded=1;endArrow=block;html=1;strokeColor={LINE};fontFamily=Segoe UI;fontSize=24;labelBackgroundColor=#FFFFFF;')
        geo=ET.SubElement(cell,'mxGeometry',relative='1',attrib={'as':'geometry'})
        if len(pts)>2:
            arr=ET.SubElement(geo,'Array',attrib={'as':'points'})
            for x,y in pts[1:-1]: ET.SubElement(arr,'mxPoint',x=str(x),y=str(y))
    (OUT/(stem+'.drawio')).write_bytes(ET.tostring(mx,encoding='utf8',xml_declaration=True))
    ET.fromstring(body); ET.parse(OUT/(stem+'.drawio'))

def insert_activity_figures(d):
    for scene in scenes(): render(*scene)
    for p in list(d.paragraphs):
        if p._p.get('activityFigure') in ('allocation','maintenance'):
            p._p.getparent().remove(p._p)
    figures=[
      ('allocation','9.3 ','housing-allocation-activity','ภาพที่ 9.2 Activity Diagram กระบวนการแนะนำจัดสรรที่พัก','แสดงการจัดกลุ่มและสร้างทางเลือกที่ผ่านข้อจำกัด ผู้ดูแลตรวจเหตุผลและยืนยัน ระบบตรวจข้อมูลล่าสุดก่อนบันทึก หากไม่มีทางเลือกให้แสดงสาเหตุและจบการเสนอครั้งนั้น หากข้อมูลเปลี่ยนให้คำนวณใหม่ก่อนยืนยัน'),
      ('maintenance','9.4 ','maintenance-llm-activity','ภาพที่ 9.3 Activity Diagram กระบวนการแจ้งซ่อมด้วย LLM','ผู้พักตรวจผลสกัดก่อนส่ง หาก LLM ขัดข้องหรือผลไม่ครบให้กรอกเองได้ คำร้องที่อาจเป็นอันตรายแสดงก่อนเพื่อให้ผู้ดูแลตรวจความเร่งด่วน จากนั้นติดตามสถานะและวิเคราะห์ข้อความร่วมกับตำแหน่ง'),
    ]
    for key,prefix,stem,title,description in figures:
        anchor=next(p for p in d.paragraphs if p.text.startswith(prefix))
        def before():
            el=OxmlElement('w:p'); el.set('activityFigure',key); anchor._p.addprevious(el)
            return Paragraph(el,anchor._parent)
        heading=before(); heading.add_run(title)
        heading.paragraph_format.page_break_before=True; heading.paragraph_format.keep_with_next=True
        picture=before(); picture.alignment=WD_ALIGN_PARAGRAPH.CENTER
        picture.paragraph_format.keep_with_next=True
        picture.add_run().add_picture(str(OUT/(stem+'.png')),width=Inches(6.1))
        caption=before(); caption.add_run(description)
        for p in (heading,caption):
            p.paragraph_format.space_after=Pt(6)
            for r in p.runs: r.font.name='TH Sarabun New'; r.font.size=Pt(14)
        anchor.paragraph_format.page_break_before=True

if __name__=='__main__':
    file=ROOT/'Doc/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx'
    original=ROOT/'Doc/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx'
    from update_proposal_sections_9_onward import prefix_bytes
    d=Document(file); prefix=prefix_bytes(d); source=sha256(original.read_bytes()).hexdigest()
    insert_activity_figures(d); d.save(file)
    assert prefix_bytes(Document(file))==prefix
    assert sha256(original.read_bytes()).hexdigest()==source
    print('Added two Activity Diagrams; sections 1–8 and teacher original preserved.')
