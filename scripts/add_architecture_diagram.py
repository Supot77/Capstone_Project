"""Build editable architecture assets and embed the figure in section 9."""
from pathlib import Path
from hashlib import sha256
from html import escape
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.text.paragraph import Paragraph
from docx.oxml import OxmlElement
from docx.shared import Inches, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'Doc/diagrams'
STEM = 'workforce-housing-architecture'
W, H, SCALE = 1400, 1480, 2
INK, NAVY, LINE, PALE = '#263445', '#19385C', '#60758A', '#F1F5FA'
NODES = [
 ('users',80,100,1240,110,'Users',['Administrator  /  Resident  /  Report viewer']),
 ('web',80,300,1240,125,'Web application',['Housing records, map, allocation review and maintenance dashboard']),
 ('api',80,525,1240,150,'Backend + API',['Access control, business rules and administrator confirmation', 'Validate current rights and capacity before saving allocations']),
 ('allocation',80,850,280,225,'Allocation AI',['Household Clustering','Multi-objective optimization','Fairness + explanations','Returns alternatives']),
 ('llm',400,850,280,225,'Maintenance LLM',['Existing model + prompting','Extract 4 repair fields','Safety-aware urgency','Manual form fallback']),
 ('recurrence',720,850,280,225,'Recurring issues',['Repair text + location','Time and similarity analysis','Returns related requests','Administrator reviews groups']),
 ('scheduler',1040,850,280,225,'Scheduled jobs',['Preventive inspections','Daily email summary','Reserve before sending','Bounded retry + send logs']),
 ('db',80,1215,1240,150,'Relational database',['Houses / rooms, capacities, households, occupancy, quotas and adjacency', 'Requests, urgency, AI outputs, review history, inspections and email logs']),
]
# Coordinates are explicit; all lines remain in open corridors.
EDGES = [
 ('users','web',[(700,210),(700,300)],'Actions / views',None,False),
 ('web','api',[(700,425),(700,525)],'Authenticated API',None,False),
 ('api','allocation',[(220,675),(220,850)],'Features + rules',None,False),
 ('api','llm',[(540,675),(540,850)],'Thai repair text',None,False),
 ('api','recurrence',[(860,675),(860,850)],'Text + location',None,False),
 ('api','scheduler',[(1180,675),(1180,850)],'Scheduled API calls',None,True),
 ('api','db',[(80,600),(35,600),(35,1290),(80,1290)],'',None,False),
]

def assets():
    OUT.mkdir(parents=True, exist_ok=True)
    im = Image.new('RGB',(W*SCALE,H*SCALE),'white')
    draw = ImageDraw.Draw(im)
    def font(size,bold=False):
        return ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf' if bold else 'C:/Windows/Fonts/segoeui.ttf',size*SCALE)
    def centered(x,y,text,size=26,bold=False,color=INK):
        draw.text((x*SCALE,y*SCALE),text,font=font(size,bold),fill=color,anchor='mm')
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="title desc">',
      '<title id="title">Workforce housing system architecture</title>',
      '<desc id="desc">Users interact through a web application and controlled backend. The backend connects allocation AI, maintenance LLM, recurring issue analysis, scheduled jobs and a relational database. Administrators confirm allocations and residents review extracted repair fields.</desc>',
      '<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto-start-reverse"><path d="M 0 0 L 8 5 L 0 10 Z" fill="#60758A"/></marker></defs>',
      '<rect width="1400" height="1480" fill="white"/>',
      '<g font-family="Segoe UI,Arial,sans-serif">']
    def svgtext(x,y,text,size=26,bold=False,color=INK):
        return f'<text x="{x}" y="{y}" text-anchor="middle" dominant-baseline="middle" font-size="{size}" font-weight="{600 if bold else 400}" fill="{color}">{escape(text)}</text>'
    centered(700,42,'Workforce housing system architecture',38,True,NAVY)
    svg.append(svgtext(700,42,'Workforce housing system architecture',38,True,NAVY))
    def arrowhead(point,neighbor):
        x,y=point; nx,ny=neighbor
        if x==nx:
            sign=1 if y>ny else -1
            pts=[(x,y),(x-7,y-sign*12),(x+7,y-sign*12)]
        else:
            sign=1 if x>nx else -1
            pts=[(x,y),(x-sign*12,y-7),(x-sign*12,y+7)]
        draw.polygon([(a*SCALE,b*SCALE) for a,b in pts],fill=LINE)
    for source,target,pts,label,unused,dashed in EDGES:
        for a,b in zip(pts,pts[1:]):
            if dashed:
                length=abs(b[0]-a[0])+abs(b[1]-a[1])
                for offset in range(0,length,14):
                    f1=offset/length; f2=min(offset+8,length)/length
                    s=((a[0]+(b[0]-a[0])*f1)*SCALE,(a[1]+(b[1]-a[1])*f1)*SCALE)
                    e=((a[0]+(b[0]-a[0])*f2)*SCALE,(a[1]+(b[1]-a[1])*f2)*SCALE)
                    draw.line([s,e],fill=LINE,width=3*SCALE)
            else: draw.line([(a[0]*SCALE,a[1]*SCALE),(b[0]*SCALE,b[1]*SCALE)],fill=LINE,width=3*SCALE)
        arrowhead(pts[0],pts[1]); arrowhead(pts[-1],pts[-2])
        path='M '+' L '.join(f'{x} {y}' for x,y in pts)
        dash=' stroke-dasharray="8 6"' if dashed else ''
        svg.append(f'<path d="{path}" fill="none" stroke="{LINE}" stroke-width="3" marker-start="url(#arrow)" marker-end="url(#arrow)"{dash}/>')
        if label:
            x=pts[0][0]; y=(pts[0][1]+pts[-1][1])/2
            # Label beside, rather than on top of, its connector.
            x=x+150 if source in ('users','web') else x
            if source=='api':
                draw.rectangle(((x-130)*SCALE,(y-22)*SCALE,(x+130)*SCALE,(y+22)*SCALE),fill='white')
                svg.append(f'<rect x="{x-130}" y="{y-22}" width="260" height="44" fill="white"/>')
            centered(x,y,label,23,color=LINE)
            svg.append(svgtext(x,y,label,23,color=LINE))
    for key,x,y,w,h,title,lines in NODES:
        fill=NAVY if key=='api' else PALE
        color='white' if key=='api' else INK
        draw.rounded_rectangle((x*SCALE,y*SCALE,(x+w)*SCALE,(y+h)*SCALE),radius=8*SCALE,fill=fill,outline=NAVY,width=2*SCALE)
        svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{NAVY}" stroke-width="2"/>')
        title_size=29 if w<400 else 32
        centered(x+w/2,y+36,title,title_size,True,color)
        svg.append(svgtext(x+w/2,y+36,title,title_size,True,color))
        for j,line in enumerate(lines):
            yy=y+79+j*36
            text_size=22 if w<400 else 25
            while draw.textlength(line,font=font(text_size)) > (w-24)*SCALE:
                text_size-=1
            centered(x+w/2,yy,line,text_size,color=color)
            svg.append(svgtext(x+w/2,yy,line,text_size,color=color))
    centered(700,1410,'Human review: administrator confirms allocations; resident reviews repair fields.',25,True,NAVY)
    centered(700,1450,'Arrows show data exchange. Scheduled calls are dashed. AI services use data through the backend.',22,color=LINE)
    svg.append(svgtext(700,1410,'Human review: administrator confirms allocations; resident reviews repair fields.',25,True,NAVY))
    svg.append(svgtext(700,1450,'Arrows show data exchange. Scheduled calls are dashed. AI services use data through the backend.',22,color=LINE))
    svg.extend(['</g>','</svg>'])
    svg_text='\n'.join(svg)
    (OUT/(STEM+'.svg')).write_text(svg_text,encoding='utf-8')
    im.save(OUT/(STEM+'.png'))
    (OUT/(STEM+'.html')).write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>Workforce housing architecture</title><style>body{margin:0;background:#e8edf2;padding:24px}svg{display:block;max-width:1100px;margin:auto;background:white;width:100%;height:auto}</style>'+svg_text+'</html>',encoding='utf-8')
    # Editable native shapes and connectors, never a flattened embedded image.
    mx=ET.Element('mxfile',host='app.diagrams.net',version='24.7.17')
    diagram=ET.SubElement(mx,'diagram',id='housing-architecture',name='Architecture')
    model=ET.SubElement(diagram,'mxGraphModel',dx='1400',dy='1480',grid='1',gridSize='10',page='1',pageScale='1',pageWidth=str(W),pageHeight=str(H))
    graph=ET.SubElement(model,'root')
    ET.SubElement(graph,'mxCell',id='0'); ET.SubElement(graph,'mxCell',id='1',parent='0')
    for key,x,y,w,h,title,lines in NODES:
        value='<b>'+escape(title)+'</b><br><br>'+'<br>'.join(escape(s) for s in lines)
        style=f'rounded=1;whiteSpace=wrap;html=1;arcSize=6;fillColor={NAVY if key=="api" else PALE};strokeColor={NAVY};fontColor={"#FFFFFF" if key=="api" else INK};fontFamily=Segoe UI;fontSize={22 if w<400 else 26};spacing=10;'
        cell=ET.SubElement(graph,'mxCell',id=key,value=value,style=style,vertex='1',parent='1')
        ET.SubElement(cell,'mxGeometry',x=str(x),y=str(y),width=str(w),height=str(h),attrib={'as':'geometry'})
    for i,(source,target,pts,label,unused,dashed) in enumerate(EDGES):
        cell=ET.SubElement(graph,'mxCell',id=f'edge{i}',source=source,target=target,value=label,edge='1',parent='1',style=f'edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;startArrow=block;endArrow=block;strokeColor={LINE};fontFamily=Segoe UI;fontSize=20;labelBackgroundColor=#FFFFFF;dashed={int(dashed)};')
        geom=ET.SubElement(cell,'mxGeometry',relative='1',attrib={'as':'geometry'})
        if len(pts)>2:
            arr=ET.SubElement(geom,'Array',attrib={'as':'points'})
            for x,y in pts[1:-1]: ET.SubElement(arr,'mxPoint',x=str(x),y=str(y))
    (OUT/(STEM+'.drawio')).write_bytes(ET.tostring(mx,encoding='utf-8',xml_declaration=True))
    ET.fromstring(svg_text); ET.parse(OUT/(STEM+'.drawio'))
    return OUT/(STEM+'.png')

def insert_figure(d):
    png=assets()
    anchor=next(p for p in d.paragraphs if p.text.startswith('9.1 '))
    # Regeneration is safe: remove only this figure's three tagged paragraphs.
    for p in list(d.paragraphs):
        if p._p.get('diagramFigure')=='housing-architecture':
            p._p.getparent().remove(p._p)
    def before():
        el=OxmlElement('w:p'); el.set('diagramFigure','housing-architecture')
        anchor._p.addprevious(el)
        return Paragraph(el,anchor._parent)
    heading=before(); heading.add_run('ภาพที่ 9.1 สถาปัตยกรรมระบบบริหารที่พักอาศัยสวัสดิการด้วยปัญญาประดิษฐ์')
    heading.paragraph_format.page_break_before=True
    heading.paragraph_format.keep_with_next=True
    pic=before(); pic.alignment=WD_ALIGN_PARAGRAPH.CENTER
    pic.paragraph_format.keep_with_next=True
    pic.add_run().add_picture(str(png),width=Inches(6.55))
    caption=before(); caption.add_run('สถาปัตยกรรมต้นแบบที่เสนอให้เว็บเชื่อมบริการ AI และงานตามเวลาผ่านส่วนหลังบ้านที่ตรวจสิทธิ์และกฎธุรกิจ ผู้ดูแลยืนยันการจัดสรรก่อนบันทึก ผู้พักตรวจข้อมูลแจ้งซ่อมก่อนส่ง ลูกศรแสดงการแลกเปลี่ยนข้อมูล เส้นประแสดงการเรียกงานตามเวลา')
    caption.paragraph_format.space_after=Pt(8)
    for p in (heading,caption):
        for r in p.runs:
            r.font.name='TH Sarabun New'; r.font.size=Pt(14)
    anchor.paragraph_format.page_break_before=True

if __name__=='__main__':
    file=ROOT/'Doc/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx'
    d=Document(file)
    from update_proposal_sections_9_onward import prefix_bytes
    before_hash=sha256(prefix_bytes(d)).hexdigest()
    original=ROOT/'Doc/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx'
    source_hash=sha256(original.read_bytes()).hexdigest()
    insert_figure(d); d.save(file)
    assert sha256(prefix_bytes(Document(file))).hexdigest()==before_hash
    assert sha256(original.read_bytes()).hexdigest()==source_hash
    print('Architecture diagram embedded; sections 1–8 and teacher original preserved.')
