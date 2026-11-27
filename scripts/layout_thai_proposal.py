"""Layout-only revision. Source wording, table data and embedded media stay unchanged."""
from pathlib import Path
from copy import deepcopy
import json,re,hashlib
from zipfile import ZipFile
from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import ImageFont
from functools import lru_cache

ROOT=Path(__file__).resolve().parents[1]
QA=ROOT/'tmp/thai-layout-qa'
SOURCE=QA/'before-layout.docx'
FINAL=ROOT/'Doc/Draft/revised-261018/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx'
SEGMENTS=json.loads((QA/'thai-word-segments.json').read_text(encoding='utf-8'))

@lru_cache(maxsize=10000)
def text_width(text,size):
    f=ImageFont.truetype('C:/Users/Asus/AppData/Local/Microsoft/Windows/Fonts/THSarabunNew.ttf',size*2)
    return f.getlength(text)/2

def wrap_thai(p,width,size,justified=False,preserve_names=False,rewrap_existing=False):
    """Insert formatting line breaks at Thai word boundaries; never add/delete text characters."""
    text=''.join(p._p.xpath('.//w:t/text()'))
    if not re.search('[ก-๙]',text) or not text:return
    existing_breaks=set();cursor=0
    for node in p._p.iter():
        if node.tag==qn('w:t'):cursor+=len(node.text or '')
        elif node.tag==qn('w:br'):existing_breaks.add(cursor)
    if existing_breaks and not rewrap_existing:return
    tokens=re.findall(r'\S+|\s+',text) if preserve_names else SEGMENTS.get(text)
    if tokens is None:return
    assert ''.join(tokens)==text
    # Preserve source-authored breaks, but also wrap each of their text lines by Thai words.
    split_tokens=[];cursor=0
    for token in tokens:
        cuts=[b-cursor for b in sorted(existing_breaks) if cursor<b<cursor+len(token)]
        last=0
        for cut in cuts:split_tokens.append(token[last:cut]);last=cut
        split_tokens.append(token[last:]);cursor+=len(token)
    tokens=split_tokens
    pf=p.paragraph_format
    left=(pf.left_indent.pt if pf.left_indent else 0);right=(pf.right_indent.pt if pf.right_indent else 0)
    first=(pf.first_line_indent.pt if pf.first_line_indent else 0)
    safety=2 if justified else 6
    capacity=width-left-right-first-safety
    continuation=width-left-right-safety
    breaks=[];line='';offset=0
    for token in tokens:
        if offset in existing_breaks:line='';capacity=continuation
        if line and not token.isspace() and text_width((line+token).rstrip(),size)>capacity:
            # Closing punctuation stays with its word, even if a small optical overrun is needed.
            if not re.fullmatch(r'[),.;:!?%\]ฯๆ]+',token):
                breaks.append(offset);line='';capacity=continuation
        line+=token;offset+=len(token)
    if not breaks:return
    pos=0;breakset=set(breaks)
    for t in list(p._p.xpath('.//w:t')):
        value=t.text or '';start=pos;pos+=len(value)
        cuts=[b-start for b in breaks if start<b<=pos]
        if not cuts:continue
        run=t.getparent();index=run.index(t);run.remove(t);last=0
        for cut in cuts:
            piece=OxmlElement('w:t');piece.set('{http://www.w3.org/XML/1998/namespace}space','preserve');piece.text=value[last:cut];run.insert(index,piece);index+=1
            br=OxmlElement('w:br');run.insert(index,br);index+=1;last=cut
        if last<len(value):
            piece=OxmlElement('w:t');piece.set('{http://www.w3.org/XML/1998/namespace}space','preserve');piece.text=value[last:];run.insert(index,piece)
    if justified:p.alignment=WD_ALIGN_PARAGRAPH.THAI_JUSTIFY

def child(parent,tag,attrs=None):
    e=parent.find(qn('w:'+tag))
    if e is None:e=OxmlElement('w:'+tag);parent.append(e)
    if attrs:
        for k,v in attrs.items():e.set(qn('w:'+k),str(v))
    return e

def runfont(r,size=16,bold=None):
    r.font.name='TH Sarabun New';r.font.size=Pt(size);r.font.color.rgb=RGBColor(0,0,0)
    if bold is not None:r.font.bold=bold
    pr=r._r.get_or_add_rPr()
    rf=child(pr,'rFonts',dict(ascii='TH Sarabun New',hAnsi='TH Sarabun New',eastAsia='TH Sarabun New',cs='TH Sarabun New'))
    for a in list(rf.attrib):
        if 'Theme' in a:del rf.attrib[a]
    child(pr,'szCs',{'val':int(size*2)})
    child(pr,'lang',{'val':'th-TH','eastAsia':'th-TH','bidi':'th-TH'})
    child(pr,'noProof',{'val':'0'})

def configure_section(sect,landscape=False):
    child(sect,'type',{'val':'nextPage'})
    child(sect,'pgSz',{'w':16838 if landscape else 11906,'h':11906 if landscape else 16838,'orient':'landscape' if landscape else 'portrait'})
    child(sect,'pgMar',{'top':1440,'bottom':1440,'left':2160,'right':1440,'header':720,'footer':720,'gutter':0})
    for name in ['pgNumType','titlePg','docGrid']:
        for e in sect.findall(qn('w:'+name)):sect.remove(e)

def main():
    d=Document(SOURCE);before=d.element.xpath('.//w:t/text()')
    paragraphs=list(d.paragraphs)
    original_media={n:hashlib.sha256(b).hexdigest() for n,b in ((n,ZipFile(SOURCE).read(n)) for n in ZipFile(SOURCE).namelist() if n.startswith('word/media/'))}
    # Rebuild section boundaries without replacing or reconstructing any content.
    template=deepcopy(d.sections[0]._sectPr)
    for e in list(d.element.xpath('.//w:sectPr')):e.getparent().remove(e)
    landscape=False
    cuts={77:True,82:False,87:True,91:False,94:True,97:False}
    for index,next_landscape in cuts.items():
        p=OxmlElement('w:p');pr=OxmlElement('w:pPr');p.append(pr)
        sect=deepcopy(template);configure_section(sect,landscape);pr.append(sect)
        pr.append(OxmlElement('w:spacing'));pr[-1].set(qn('w:line'),'20');pr[-1].set(qn('w:lineRule'),'exact')
        paragraphs[index]._p.addprevious(p);landscape=next_landscape
    sect=deepcopy(template);configure_section(sect,landscape);d.element.body.append(sect)
    for st in d.styles:
        if st.type==1:
            st.font.name='TH Sarabun New';st.font.color.rgb=RGBColor(0,0,0)
        for e in list(st.element.xpath('.//w:pBdr')):e.getparent().remove(e)
    d.styles['Normal'].font.size=Pt(16)
    d.styles['Normal'].paragraph_format.line_spacing=1.0
    d.styles['Normal'].paragraph_format.space_after=Pt(6)
    for i,p in enumerate(paragraphs):
        f=p.paragraph_format;f.space_before=Pt(0);f.space_after=Pt(6);f.line_spacing=Pt(20)
        f.left_indent=Cm(0);f.right_indent=Cm(0);f.first_line_indent=Cm(0)
        f.keep_with_next=False;f.keep_together=False;f.widow_control=True;f.page_break_before=False
        p.alignment=WD_ALIGN_PARAGRAPH.JUSTIFY
        for e in list(p._p.xpath('./w:pPr/w:pBdr')):e.getparent().remove(e)
        for r in p.runs:runfont(r)
        if not p.text and not p._p.xpath('.//w:drawing'):
            f.line_spacing=Pt(1);f.space_after=Pt(0);f.space_before=Pt(0)
            for r in p.runs:runfont(r,1)
        elif p.style.name=='Title':
            p.alignment=WD_ALIGN_PARAGRAPH.CENTER;f.space_after=Pt(18);f.keep_with_next=True
            for r in p.runs:runfont(r,20,True)
        elif p.style.name.startswith('Heading'):
            p.alignment=WD_ALIGN_PARAGRAPH.LEFT;f.space_before=Pt(12);f.space_after=Pt(6);f.keep_with_next=True;f.keep_together=True
            for r in p.runs:runfont(r,18 if p.style.name=='Heading 1' else 16,True)
        elif i in [2,3,4,5,88,90]:
            p.alignment=WD_ALIGN_PARAGRAPH.LEFT;f.keep_together=True
        elif p._p.xpath('.//w:drawing'):
            p.alignment=WD_ALIGN_PARAGRAPH.CENTER;f.keep_with_next=True;f.space_after=Pt(3);f.line_spacing=1.0
        elif p.text.startswith('ภาพที่ '):
            p.alignment=WD_ALIGN_PARAGRAPH.CENTER;f.keep_with_next=True;f.keep_together=True;f.space_after=Pt(3)
        elif p.text.startswith('คำอธิบายเส้นเชื่อม'):
            f.keep_together=True;f.space_after=Pt(0)
            for r in p.runs:runfont(r,14)
        elif i>=101:
            p.alignment=WD_ALIGN_PARAGRAPH.LEFT;f.left_indent=Cm(1.25);f.first_line_indent=Cm(-1.25);f.keep_together=True
        elif re.match(r'^\(?\d+\)',p.text):
            f.left_indent=Cm(1.25);f.first_line_indent=Cm(-.65)
        else:f.first_line_indent=Cm(1.25)
    paragraphs[9].paragraph_format.page_break_before=True
    paragraphs[90].paragraph_format.line_spacing=Pt(16)
    paragraphs[90].paragraph_format.space_after=Pt(0)
    for r in paragraphs[90].runs:runfont(r,14)
    for index,p in enumerate(paragraphs):
        if p.alignment==WD_ALIGN_PARAGRAPH.JUSTIFY:
            available_cm=23.35 if (77<=index<82 or 87<=index<91 or 94<=index<97) else 14.65
            wrap_thai(p,available_cm*72/2.54,14 if p.text.startswith('คำอธิบายเส้นเชื่อม') else 16,True)
    # The diagram and its existing caption/legend occupy one landscape A4 page.
    for shape in d.inline_shapes:
        ratio=shape.height/shape.width;shape.width=Cm(21);shape.height=int(shape.width*ratio)
    # Table dimensions are specified in centimetres, never automatic equal columns.
    specs=[([2.7,3.0,8.95],16),([1.2,1.8,2.8,5.0,3.85],14),([1.3,1.0,4.3,7.85,1.8,1.4,1.7,4.0],14),([3.0,2.0,3.2,3.2,3.25],16),([2.5,3.7,5.6,9.4,2.15],14),([3.0,6.8,2.8,2.05],16)]
    for ti,(t,(widths,size)) in enumerate(zip(d.tables,specs)):
        t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
        pr=t._tbl.tblPr
        child(pr,'tblW',{'w':round(sum(widths)*1440/2.54),'type':'dxa'})
        child(pr,'tblInd',{'w':'0','type':'dxa'})
        child(pr,'tblLayout',{'type':'fixed'})
        for gc,w in zip(t._tbl.tblGrid.gridCol_lst,widths):gc.set(qn('w:w'),str(round(w*1440/2.54)))
        for ri,row in enumerate(t.rows):
            trpr=row._tr.get_or_add_trPr();child(trpr,'cantSplit')
            for h in trpr.findall(qn('w:trHeight')):trpr.remove(h)
            if ri==0:child(trpr,'tblHeader')
            if ti==5 and ri>0:child(trpr,'trHeight',{'val':'600','hRule':'atLeast'})
            for ci,(c,w) in enumerate(zip(row.cells,widths)):
                c.width=Cm(w);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
                cp=c._tc.get_or_add_tcPr();child(cp,'shd',{'fill':'EEEEEE' if ri==0 else 'FFFFFF','val':'clear'})
                mar=child(cp,'tcMar')
                for edge in ['top','bottom']:child(mar,edge,{'w':20 if ti==2 else 70,'type':'dxa'})
                for edge in ['left','right']:child(mar,edge,{'w':80,'type':'dxa'})
                borders=child(cp,'tcBorders')
                for edge in ['top','bottom','left','right']:
                    border=child(borders,edge,{'val':'single','sz':'6','color':'808080'})
                    for a in list(border.attrib):
                        if 'theme' in a.lower():del border.attrib[a]
                for p in c.paragraphs:
                    f=p.paragraph_format;f.line_spacing=Pt(16 if ti==2 else (18 if size==14 else 20));f.space_before=Pt(0);f.space_after=Pt(0);f.left_indent=Cm(0);f.right_indent=Cm(0);f.first_line_indent=Cm(0);f.keep_with_next=False;f.keep_together=False;f.widow_control=False
                    # Descriptions stay left aligned; identifiers, counts and names use centred alignment.
                    centered=ri==0 or (ti==0 and ci<2) or (ti==1 and ci in [0,1,2]) or (ti==2 and ci in [0,1,4,5,6,7]) or (ti==3) or (ti==4 and ci in [0,4]) or (ti==5 and ci!=1)
                    p.alignment=WD_ALIGN_PARAGRAPH.CENTER if centered else WD_ALIGN_PARAGRAPH.LEFT
                    for r in p.runs:runfont(r,size,ri==0)
                    wrap_thai(p,w*72/2.54-8,size,False,preserve_names=(ti==1 and ci==2),rewrap_existing=(ti==1))
    for s in d.sections:
        for hf in [s.header,s.footer]:
            for p in hf.paragraphs:
                p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.line_spacing=1;p.paragraph_format.space_after=Pt(0)
                for r in p.runs:runfont(r,14)
    # Avoid automatic CJK line-grid expansion; keep Thai language and Word's native line breaking.
    settings=d.settings.element
    child(settings,'autoHyphenation',{'val':'0'})
    compat=child(settings,'compat')
    for e in list(compat):
        if e.tag==qn('w:useFELayout'):compat.remove(e)
        if e.tag==qn('w:compatSetting') and e.get(qn('w:name'))=='compatibilityMode':e.set(qn('w:val'),'15')
    child(settings,'themeFontLang',{'val':'th-TH','eastAsia':'th-TH','bidi':'th-TH'})
    assert ''.join(before)==''.join(d.element.xpath('.//w:t/text()')),'Body wording changed'
    d.save(FINAL)
    check=Document(FINAL)
    assert ''.join(before)==''.join(check.element.xpath('.//w:t/text()'))
    with ZipFile(FINAL) as z:after_media={n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist() if n.startswith('word/media/')}
    assert original_media==after_media,'Embedded figure changed'
    report={'body_text_characters_identical':True,'source_text_nodes':len(before),'text_characters':len(''.join(before)),'embedded_media_identical':True,'paragraphs':len(check.paragraphs),'tables':len(check.tables),'sections':[{'width_cm':round(s.page_width/360000,3),'height_cm':round(s.page_height/360000,3),'left_cm':round(s.left_margin/360000,3),'right_cm':round(s.right_margin/360000,3),'top_cm':round(s.top_margin/360000,3),'bottom_cm':round(s.bottom_margin/360000,3)} for s in check.sections],'source_sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'final_sha256':hashlib.sha256(FINAL.read_bytes()).hexdigest()}
    (QA/'layout-validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))

if __name__=='__main__':main()
