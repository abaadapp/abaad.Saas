# C2 بند ٥ — مقارنة ناتج كلّ مرشّح بـmPDF: الصفحات والمقاس والنصّ (كلّ رقم وكلمة) والفرق البصريّ. python3 compare.py <dir>
import json,re,subprocess,sys,unicodedata,collections,os
from PIL import Image,ImageChops
import numpy as np
D=sys.argv[1];docs=json.load(open(D+'/docs.json'));out={}
def run(*a): return subprocess.run(a,capture_output=True,text=True).stdout
def info(f):
    s=run('pdfinfo',f);import pypdf
    r=pypdf.PdfReader(f);b=r.pages[0].mediabox
    return len(r.pages),(round(float(b.width)/72*25.4,1),round(float(b.height)/72*25.4,1))
def text(f): return unicodedata.normalize('NFKC',run('pdftotext','-layout',f,'-'))
def clean(s): return ''.join(c for c in s if unicodedata.category(c) not in('Cf','Mn') and c!='\u0640')
NUM=re.compile(r'\d[\d,.:/\-]*\d|\d')
def nums(s): return collections.Counter(NUM.findall(s))
def words(s): return collections.Counter(re.findall(r'[A-Za-z]{2,}|[\u0621-\u064A]{2,}',clean(s)))
def pages(f,n):
    p=f'/tmp/c2cmp-{os.getpid()}';run('pdftoppm','-r','60','-png',f,p);fs=sorted(x for x in os.listdir('/tmp') if x.startswith(os.path.basename(p)));r=[Image.open('/tmp/'+x).convert('L') for x in fs]
    for x in fs:os.remove('/tmp/'+x)
    return r
def letters(s): return collections.Counter(c for c in clean(unicodedata.normalize('NFKC',s)) if c.isalnum())
def seq(s): return re.sub(r'[^0-9A-Za-z.,:/#%+@-]+',' ',clean(unicodedata.normalize('NFKC',s)))
def qr(f):
    r=subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'qr.mjs'),f],capture_output=True,text=True).stdout.strip();return json.loads(r) if r else []
for n,d in docs.items():
    src=open(f'{D}/{n}.src.txt',encoding='utf8').read();a=f'{D}/{n}.mpdf.pdf';o=out[n]={};ia=pages(a,n)
    want=collections.Counter(re.findall(r'\d[\d,]*\.\d+',seq(src)));lw=letters(src);html=open(f'{D}/{n}.html',encoding='utf8').read();codes=[m.replace('&amp;','&') for m in re.findall(r'<barcode code="([^"]*)"',html)]
    for k in('mpdf','chromium','pdfkit'):
        f=f'{D}/{n}.{k}.pdf'
        if not os.path.exists(f):continue
        t=run('pdftotext','-raw',f,'-');pg=info(f);got=collections.Counter(re.findall(r'\d[\d,]*\.\d+',seq(t)));l=letters(re.sub(r'(?m)^\s*(\d+ / \d+|.*Page \d+ of \d+.*)\s*$','',t));miss=lw-l;res=qr(f)
        o[k]={'pages':pg[0],'mm':pg[1],'KB':round(os.path.getsize(f)/1024,1),'decimals':sum(want.values()),'dec_missing':sum((want-got).values()),'letters':sum(lw.values()),'letters_missing_pct':round(100*sum(miss.values())/max(1,sum(lw.values())),2),'miss':dict(miss.most_common(4)),'qr':f"{sum(c in res for c in codes)}/{len(codes)}"}
        if k!='mpdf':
            ib=pages(f,n);o[k]['pixel_diff_pct']=[round(float((np.asarray(ImageChops.difference(x,y.resize(x.size)))>64).mean())*100,1) for x,y in zip(ia,ib)][:3]
json.dump(out,open(D+'/compare.json','w'),ensure_ascii=False,indent=1)
for n,o in out.items():
    for k,v in o.items():print(n.ljust(17),k.ljust(9),json.dumps(v,ensure_ascii=False))
