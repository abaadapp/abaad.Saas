# أيُّ دالّةٍ مولَّدةٍ يبلغها بابٌ من أبواب C6؟ تقديرٌ بالزيادة: نداءٌ بالاسم على كائنٍ يبلغ كلَّ دالّة كائنٍ بهذا الاسم.
import re,os,glob,json,collections
I='server/app/invoices/';G=I+'generated/'
M={};inst=collections.defaultdict(set);FQ={}
for f in glob.glob(G+'classes/*.ts'):
    c=os.path.basename(f)[:-3];s=open(f).read()
    it=[(m.start(),m.group(2),bool(m.group(1))) for m in re.finditer(r'^  (static )?(?:get )?(?:async )?(\w+)\(',s,re.M)]
    for i,(a,n,st) in enumerate(it):
        M[(c,n)]=s[a:(it[i+1][0] if i+1<len(it) else len(s))]
        if not st and not c.endswith('Controller'): inst[n].add((c,n)) # متحكّمٌ لا يُنادى باسم دالّته من شيفرةٍ أو ورقة
    M[(c,'')]=s[:it[0][0]] if it else s
    q=re.search(r'fqcn = ["\']([^"\']+)',s);FQ[(q.group(1).replace('\\\\','\\') if q else c)]=c
V={}
idx=open(G+'views/index.ts').read();imp=dict(re.findall(r"import (\w+) from '\./([\w-]+)\.js'",idx))
for name,var in re.findall(r'"([\w.\-]+)": (\w+),',idx) or re.findall(r"'([\w.\-]+)': (\w+),",idx): V[name]=open(G+'views/'+imp[var]+'.ts').read()
classes={c for c,_ in M}
cam=lambda p:''.join(x.capitalize() for x in p.split('_'))
def edges(t):
    for c,n in re.findall(r'\b([A-Z]\w+)\.(\w+)\b',t):
        if (c,n) in M: yield (c,n)
        # موروثٌ أو نداءٌ على صنفٍ: scope
        if ('' ,'') and c in classes and (c,'scope'+n[:1].upper()+n[1:]) in M: yield (c,'scope'+n[:1].upper()+n[1:])
    for n in re.findall(r'R\.(?:call|dyn|m)\([^"\']*?,\s*["\'](\w+)["\']',t)+re.findall(r'["\'](\w+)["\'],\s*\[',t)+re.findall(r'\.(\w+)\(',t):
        yield from inst.get(n,());yield from inst.get('scope'+n[:1].upper()+n[1:],())
    for p in re.findall(r'["\']([a-zA-Z_.]+)["\']',t):
        for q in p.split('.'):
            yield from inst.get(q,());yield from inst.get('get'+cam(q)+'Attribute',())
        if p in V: yield ('view',p)
    for p in V:
        if '"'+p+'"' in t or "'"+p+"'" in t: yield ('view',p)
hand=''.join(open(f).read() for f in glob.glob(I+'*.ts')+glob.glob(I+'render/*.ts'))
roots=set(edges(hand))
for c in re.findall(r"generated/classes/(\w+)\.js",hand):
    for (k,n) in M:
        if k==c and n and re.search(r'\b'+re.escape(n)+r'\b',hand): roots.add((k,n))
par={r:None for r in roots}
seen=set();todo=list(roots)
while todo:
    x=todo.pop()
    if x in seen: continue
    seen.add(x);t=V[x[1]] if x[0]=='view' else M.get(x,'')
    if x[0]!='view': # نداءُ الدالّة أختَها
        for n in set(re.findall(r'\bthis\.(\w+)|R\.call\(this, ["\'](\w+)|["\'](\w+)["\']',t)):
            for k in n:
                if k and (x[0],k) in M and (x[0],k) not in seen: par.setdefault((x[0],k),x);todo.append((x[0],k))
    if 'documents.' in t: # اسمُ القالب يُركَّب من نوعه وتصميمه (DocumentRenderer)
        for p in V:
            if p.startswith('documents.v1.') and p.count('.')==2 and re.search(r'customer-|credit-note|layout|platform-invoice',p) and ('view',p) not in seen: todo.append(('view',p))
    for y in edges(t):
        if y not in seen: par.setdefault(y,x); todo.append(y)
    if x[0]!='view':
        for h in ('booted','boot','casts'):
            if (x[0],h) in M and (x[0],h) not in seen: todo.append((x[0],h))
A=json.load(open('c6/mutation/all-mutants.json'));u=json.load(open('c6/mutation/unreached.json'))
dead=[];live=[]
for m in u:
    a=A[str(m)]
    if a.startswith('hand'): continue
    k=('view',a[5:].rsplit(':',1)[0]) if a.startswith('view:') else (FQ.get(a.split('::')[0],a.split('::')[0].split('\\')[-1]),a.split('::')[1].split(':')[0])
    (live if k in seen else dead).append((a,m))
json.dump(dead,open('c6/mutation/notmine.json','w'),ensure_ascii=False);json.dump(live,open('c6/mutation/mineunreached.json','w'),ensure_ascii=False)
print('methods',len(M),'reachable',len(seen),'| unreached conditions: not callable from my doors',len(dead),', callable',len(live))
c=collections.Counter(a.split(':')[0]+'::'+a.split('::')[1].split(':')[0] if '::' in a else a.rsplit(':',1)[0] for a,_ in live)
print('; '.join(f"{k.replace('App','').replace('Support','S')} {v}" for k,v in c.most_common(400)))
# ضبطٌ: كلُّ ما بلغه تشغيلٌ فعليّ يجب أن يراه الرسمُ مبلوغًا
S='c6/mutation/';hit=set()
for f in (S+'all-section-reach.json',S+'all-public-reach.json'): hit|=set(json.load(open(f)))
miss=collections.Counter()
for m in hit:
    a=A[m]
    if a.startswith('hand'): continue
    k=('view',a[5:].rsplit(':',1)[0]) if a.startswith('view:') else (FQ.get(a.split('::')[0],a.split('::')[0].split('\\')[-1]),a.split('::')[1].split(':')[0])
    if k not in seen: miss[k]+=1
print('CONTROL missed by the graph:',dict(miss))
import sys
for q in sys.argv[1:]:
    c,n=q.split('.',1);x=(c,n);ch=[]
    while x: ch.append('.'.join(x));x=par.get(x)
    print(q,'<-',' <- '.join(ch[1:14]))
