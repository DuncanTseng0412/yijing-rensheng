import re,json,sys
src=open(sys.argv[1],encoding='utf8').read().split('\n')
hdr=re.compile(r'^《易經》第(.+?)卦(.*)$')
blocks=[];cur=None
for ln in src:
    m=hdr.match(ln)
    if m:
        cur={'h':ln,'lines':[]};blocks.append(cur);continue
    if cur is not None:
        if ln.startswith('=') or ln.startswith('our ') or ln.startswith('sub '): cur=None;continue
        if ln.strip(): cur['lines'].append(ln.strip())
yao=re.compile(r'^(初[六九]|[六九][二三四五]|上[六九]|用[六九])[：:](.*)$')
out=[]
for b in blocks[:64]:
    L=b['lines'];gua=L[0];tuan=None;xiang=[];yaos=[]
    for l in L[1:]:
        if l.startswith('《文言》'):break
        if l.startswith('《彖》'):tuan=l;continue
        if l.startswith('《象》'):xiang.append(l);continue
        m=yao.match(l)
        if m:yaos.append([m.group(1),m.group(2)]);continue
        if len(yaos)==0 and tuan is None: gua+=l;continue
        if len(yaos)>0 and not xiang: continue
        # continuation lines
        if xiang and not yaos: xiang[-1]+=l
    out.append({'h':b['h'],'gua':gua,'tuan':tuan,'daxiang':xiang[0] if xiang else None,'xiaoxiang':xiang[1:],'yao':yaos})
for i,o in enumerate(out):
    if len(o['yao']) not in (6,7) or len(o['xiaoxiang'])!=len(o['yao']) or not o['tuan']:
        print('ISSUE',i+1,o['h'],len(o['yao']),len(o['xiaoxiang']),bool(o['tuan']))
json.dump(out,open('/home/claude/work/raw.json','w'),ensure_ascii=False,indent=1)
print(len(out))
