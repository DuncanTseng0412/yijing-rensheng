import json,re
d=json.load(open('raw.json'))
def walk(o,f):
    if isinstance(o,str): return f(o)
    if isinstance(o,list): return [walk(x,f) for x in o]
    if isinstance(o,dict): return {k:walk(v,f) for k,v in o.items()}
    return o
keep_hou={11,24,44}
res=[]
for i,o in enumerate(d):
    n=i+1
    def f(s):
        s=s.replace('云','雲').replace('几','幾').replace('愿','願').replace('系','繫').replace('丑','醜')
        s=s.replace('荐','薦').replace('涂','塗').replace('瓮','甕').replace('丰','豐').replace('仆','僕').replace('并','並')
        s=s.replace('御寇','禦寇').replace('向晦','嚮晦').replace('無只悔','無祇悔').replace('見龍再田','見龍在田').replace('既鹿無虞','即鹿無虞').replace('（裁）','')
        if n==30: s=s.replace('百谷','百穀')
        if n==18: s=s.replace('干','幹')
        if n not in keep_hou: s=s.replace('后','後')
        else: s=re.sub(r'后(?!以|不省)','後',s)
        return s
    res.append(walk(o,f))
json.dump(res,open('clean.json','w'),ensure_ascii=False,indent=1)
for i in (0,10,23,43,54,17):
    o=res[i];print(o['h']);print(o['gua']);print(o['daxiang']);print(o['yao'][0]);print()
