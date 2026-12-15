import os,base64,math,json
H=os.path.dirname(os.path.abspath(__file__))
def b64(f,m): return 'data:'+m+';base64,'+base64.b64encode(open(f,'rb').read()).decode()
TR=[('乾','111'),('巽','011'),('坎','010'),('艮','001'),('坤','000'),('震','100'),('離','101'),('兌','110')]
def ring(R,size,col,op,taiji=True):
    c=size/2; s=[f'<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg" class="ring">']
    s.append(f'<circle cx="{c}" cy="{c}" r="{R+38}" fill="none" stroke="{col}" stroke-opacity=".12"/>')
    s.append(f'<circle cx="{c}" cy="{c}" r="{R-22}" fill="none" stroke="{col}" stroke-opacity=".10"/>')
    for i,(n,b) in enumerate(TR):
        ang=i*45
        g=[f'<g transform="translate({c} {c}) rotate({ang})" fill="{col}" fill-opacity="{op}">']
        for j,bit in enumerate(b):  # bottom line nearest center
            y=-(R-8+ (2-j)*0+0) - (2-j)*0
            yy=-(R-10) - (j)*9  # j=0 bottom → inner
            yy=-(R+10) + j*0
        lines=[]
        for j,bit in enumerate(b):
            yy=-(R-6)-j*9
            if bit=='1': g.append(f'<rect x="-15" y="{yy-3}" width="30" height="5" rx="1"/>')
            else: g.append(f'<rect x="-15" y="{yy-3}" width="12" height="5" rx="1"/><rect x="3" y="{yy-3}" width="12" height="5" rx="1"/>')
        g.append(f'<text x="0" y="{-(R+28)}" text-anchor="middle" font-size="12" fill="{col}" fill-opacity=".55" transform="rotate({-ang} 0 {-(R+28)})">{n}</text>')
        g.append('</g>'); s+=g
    if taiji:
        r=R*0.58; navy='#2c4563'; cream='#f6f1e6'
        s.append(f'<circle cx="{c}" cy="{c}" r="{r+6}" fill="#fff" fill-opacity=".55"/>')
        s.append(f'<circle cx="{c}" cy="{c}" r="{r}" fill="{cream}"/>')
        s.append(f'<path d="M{c} {c-r} A{r} {r} 0 0 1 {c} {c+r} A{r/2} {r/2} 0 0 1 {c} {c} A{r/2} {r/2} 0 0 0 {c} {c-r}Z" fill="{navy}"/>')
        s.append(f'<circle cx="{c}" cy="{c-r/2}" r="{r/7}" fill="{navy}"/><circle cx="{c}" cy="{c+r/2}" r="{r/7}" fill="#d8ad55"/>')
        s.append(f'<circle cx="{c}" cy="{c}" r="{r}" fill="none" stroke="{navy}" stroke-opacity=".25"/>')
    s.append('</svg>'); return ''.join(s)
t=open(os.path.join(H,'src','template.html'),encoding='utf-8').read()
t=t.replace('__TAIJI__',ring(170,460,'#2c4563',.55)).replace('__RING__',ring(128,340,'#2c4563',.35,False)).replace('__DATA__',open(os.path.join(H,'src','consult_data.json'),encoding='utf-8').read()).replace('__HELP__',__import__('markdown').markdown(open(os.path.join(H,'操作手冊.md'),encoding='utf-8').read().split('\n',1)[1],extensions=['tables']))
open(os.path.join(H,'易經人生_生涯諮詢原型_v2.html'),'w',encoding='utf-8').write(t)
print('built')
