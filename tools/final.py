import json
d=json.load(open('clean.json'))
pat=json.load(open('/home/claude/dl/cw/package/data/hexagrams.json'))
fixes=[('初噬告','初筮告'),('羸豕踟躅','羸豕孚蹢躅'),('儒有衣袽','繻有衣袽'),('竭惡揚善','遏惡揚善'),('治歷','治曆'),
('故小利有攸往。天文也','故小利有攸往。剛柔交錯，天文也'),('而況人於人乎','而況於人乎'),('雖「有小言」','雖「小有言」'),
('「弟子輿師」','「弟子輿尸」'),('南狩之，志乃大得也','南狩之志，乃大得也')]
used=set()
def fx(s):
    if not isinstance(s,str): return s
    for a,b in fixes:
        if a in s: s=s.replace(a,b);used.add(a)
    return s
TRI={(1,1,1):'乾',(0,0,0):'坤',(1,0,0):'震',(0,1,0):'坎',(0,0,1):'艮',(0,1,1):'巽',(1,0,1):'離',(1,1,0):'兌'}
import re
out=[]
for i,o in enumerate(d):
    p=pat[i]['pattern']
    lo=TRI[tuple(p[:3])];up=TRI[tuple(p[3:])]
    h=o['h']
    # full name: extract between number卦 and trigram text
    out.append({'n':i+1,'p':p,'lower':lo,'upper':up,
      'gua':fx(o['gua']),'tuan':fx(o['tuan']),'daxiang':fx(o['daxiang']),
      'yao':[[a,fx(b),fx(x)] for (a,b),x in zip(o['yao'],o['xiaoxiang'])]})
    # verify yao labels consistent with pattern
    for k in range(6):
        lab=o['yao'][k][0];v=p[k]
        if ('九' in lab)!=(v==1): print('MISMATCH',i+1,lab,v)
print('unused fixes',[a for a,b in fixes if a not in used])
names=[x['name'] for x in pat]
for i,o in enumerate(out): o['name']=names[i].replace('丰','豐')
json.dump(out,open('text.json','w'),ensure_ascii=False)
print(names)
