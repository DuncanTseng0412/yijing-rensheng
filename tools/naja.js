/* 六爻納甲：八宮、世應、納甲、六親、六獸、日月、旬空 */
const NJ_TRI={'乾':[1,1,1],'坤':[0,0,0],'震':[1,0,0],'巽':[0,1,1],'坎':[0,1,0],'離':[1,0,1],'艮':[0,0,1],'兌':[1,1,0]};
const NJ_W={'乾':'金','兌':'金','離':'火','震':'木','巽':'木','坎':'水','艮':'土','坤':'土'};
const NJ_IN={'乾':['子','寅','辰'],'坎':['寅','辰','午'],'艮':['辰','午','申'],'震':['子','寅','辰'],'巽':['丑','亥','酉'],'離':['卯','丑','亥'],'坤':['未','巳','卯'],'兌':['巳','卯','丑']};
const NJ_OUT={'乾':['午','申','戌'],'坎':['申','戌','子'],'艮':['戌','子','寅'],'震':['午','申','戌'],'巽':['未','巳','卯'],'離':['酉','未','巳'],'坤':['丑','亥','酉'],'兌':['亥','酉','未']};
const NJ_STEM_IN={'乾':'甲','坎':'戊','艮':'丙','震':'庚','巽':'辛','離':'己','坤':'乙','兌':'丁'};
const NJ_STEM_OUT={'乾':'壬','坎':'戊','艮':'丙','震':'庚','巽':'辛','離':'己','坤':'癸','兌':'丁'};
const BR=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const ST=['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BW={'子':'水','丑':'土','寅':'木','卯':'木','辰':'土','巳':'火','午':'火','未':'土','申':'金','酉':'金','戌':'土','亥':'水'};
const W_SHENG={'木':'火','火':'土','土':'金','金':'水','水':'木'},W_KE={'木':'土','土':'水','水':'火','火':'金','金':'木'};
const triKey=p=>Object.keys(NJ_TRI).find(k=>NJ_TRI[k].join('')===p.join(''));
/* 八宮：回傳 {palace, shi(0-5), ying, gen} */
const PALACE={};
(function(){
  const names=['本宮','一世','二世','三世','四世','五世','遊魂','歸魂'],shi=[5,0,1,2,3,4,3,2];
  for(const t of Object.keys(NJ_TRI)){
    let p=[...NJ_TRI[t],...NJ_TRI[t]];const seq=[p.slice()];
    for(let i=0;i<5;i++){p=p.slice();p[i]=1-p[i];seq.push(p)}
    let yh=seq[5].slice();yh[3]=1-yh[3];seq.push(yh);
    let gh=yh.slice();for(let i=0;i<3;i++)gh[i]=NJ_TRI[t][i];seq.push(gh);
    seq.forEach((q,k)=>{PALACE[q.join('')]={palace:t,shi:shi[k],ying:(shi[k]+3)%6,gen:names[k]}});
  }
})();
function liuqin(palaceW,w){if(w===palaceW)return'兄弟';if(W_SHENG[palaceW]===w)return'子孫';if(W_KE[palaceW]===w)return'妻財';if(W_KE[w]===palaceW)return'官鬼';return'父母'}
function najia(p){
  const lo=triKey(p.slice(0,3)),up=triKey(p.slice(3));
  const br=[...NJ_IN[lo],...NJ_OUT[up]],stem=[NJ_STEM_IN[lo],NJ_STEM_IN[lo],NJ_STEM_IN[lo],NJ_STEM_OUT[up],NJ_STEM_OUT[up],NJ_STEM_OUT[up]];
  return br.map((b,i)=>({stem:stem[i],br:b,w:BW[b]}));
}
/* 日干支：1949-10-01 為甲子日 */
function dayGZ(d){
  const t=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()),base=Date.UTC(1949,9,1);
  const n=((Math.round((t-base)/864e5))%60+60)%60;return{idx:n,stem:ST[n%10],br:BR[n%12]};
}
/* 月建（以「節」分月，日期為近似值，交節前後一天請自行確認） */
const JIE=[[1,6,'丑'],[2,4,'寅'],[3,6,'卯'],[4,5,'辰'],[5,6,'巳'],[6,6,'午'],[7,7,'未'],[8,8,'申'],[9,8,'酉'],[10,8,'戌'],[11,7,'亥'],[12,7,'子']];
function monthBr(d){const m=d.getMonth()+1,day=d.getDate();let b='子';for(const [mm,dd,bb] of JIE){if(m>mm||(m===mm&&day>=dd))b=bb}return b}
function nearJie(d){const m=d.getMonth()+1,day=d.getDate();return JIE.some(([mm,dd])=>mm===m&&Math.abs(dd-day)<=1)}
function xunKong(idx){const s=idx-idx%10;return[BR[(s+10)%12],BR[(s+11)%12]]}
const SHOU=['青龍','朱雀','勾陳','螣蛇','白虎','玄武'];
function liushou(stem){const start={'甲':0,'乙':0,'丙':1,'丁':1,'戊':2,'己':3,'庚':4,'辛':4,'壬':5,'癸':5}[stem];return[0,1,2,3,4,5].map(i=>SHOU[(start+i)%6])}
const CHONG=b=>BR[(BR.indexOf(b)+6)%12];
/* 旺衰：以月建、日辰對該爻五行 */
function season(w,mb){const m=BW[mb];if(m===w)return'旺';if(W_SHENG[m]===w)return'相';if(W_SHENG[w]===m)return'休';if(W_KE[w]===m)return'囚';return'死'}
/* 用神對照 */
const YONG={'運勢':['世'],'家運':['世'],'愛情':['妻財','官鬼'],'婚姻':['妻財','官鬼'],'子女':['子孫'],'事業':['官鬼'],'求職求事':['官鬼'],'改行／轉業':['官鬼'],'開業創業':['妻財'],'合作合夥':['應'],'財運投資':['妻財'],'買賣':['妻財'],'周轉':['妻財'],'疾病健康':['世'],'考試':['父母'],'旅行':['世'],'搬家置產':['父母'],'等人':['應'],'尋人':['應'],'失物':['妻財'],'訴訟糾紛':['官鬼']};
function analyze(ben,bian,mv,cat,gender,date,mbOverride){
  const key=ben.p.join(''),pal=PALACE[key],pw=NJ_W[pal.palace];
  const nj=najia(ben.p),bnj=najia(bian.p),dg=dayGZ(date),mb=mbOverride||monthBr(date),kong=xunKong(dg.idx),shou=liushou(dg.stem);
  const lines=nj.map((x,i)=>{
    const qin=liuqin(pw,x.w),moving=mv.includes(i);
    let hua=null;
    if(moving){const y=bnj[i],yq=liuqin(pw,y.w);let rel='';
      if(W_SHENG[y.w]===x.w)rel='回頭生';else if(W_KE[y.w]===x.w)rel='回頭剋';else if(y.w===x.w)rel=BR.indexOf(y.br)>BR.indexOf(x.br)?'化進':'化退';else if(W_SHENG[x.w]===y.w)rel='化洩';else rel='化出所剋';
      hua={qin:yq,stem:y.stem,br:y.br,w:y.w,rel}}
    const flags=[];
    if(kong.includes(x.br))flags.push('旬空');
    if(CHONG(x.br)===mb)flags.push('月破');
    if(CHONG(x.br)===dg.br)flags.push(moving?'日沖（沖散）':'日沖（暗動）');
    if(x.br===dg.br)flags.push('值日');
    return{i,qin,stem:x.stem,br:x.br,w:x.w,shou:shou[i],shi:i===pal.shi,ying:i===pal.ying,moving,hua,season:season(x.w,mb),flags};
  });
  /* 用神 */
  let want=YONG[cat]||['世'];
  if((cat==='愛情'||cat==='婚姻')&&gender)want=[gender==='男'?'妻財':'官鬼'];
  const picks=want.map(q=>{
    if(q==='世')return{q:'世爻',line:lines[pal.shi]};
    if(q==='應')return{q:'應爻',line:lines[pal.ying]};
    const c=lines.filter(l=>l.qin===q);
    if(!c.length){const pure=najia([...NJ_TRI[pal.palace],...NJ_TRI[pal.palace]]);const k=pure.findIndex(x=>liuqin(pw,x.w)===q);
      return{q,line:null,fu:k>=0?{i:k,stem:pure[k].stem,br:pure[k].br,w:pure[k].w,under:lines[k]}:null}}
    const best=c.find(l=>l.moving)||c.find(l=>l.shi||l.ying)||c[0];
    return{q,line:best,count:c.length};
  });
  return{pal,pw,lines,dg,mb,mbNear:!mbOverride&&nearJie(date),kong,picks,want};
}
function yongText(pk,a){
  if(!pk.line){if(pk.fu)return pk.q+'不上卦，伏藏在'+['初','二','三','四','五','上'][pk.fu.i]+'爻'+pk.fu.under.qin+'之下（'+pk.fu.stem+pk.fu.br+pk.fu.w+'），代表這件事目前還沒有浮上檯面，需要等待或主動去找。';return pk.q+'不上卦。'}
  const l=pk.line,pos=['初','二','三','四','五','上'][l.i]+'爻',bits=[];
  bits.push(pk.q+'在'+pos+'（'+l.stem+l.br+l.w+'）'+(l.shi?'，持世':'')+(l.ying?'，臨應':''));
  bits.push('月建'+a.mb+'，'+{'旺':'當令而旺，力量充足','相':'得月建生扶，力量不弱','休':'洩氣於月建，力量一般','囚':'被月建所囚，力量偏弱','死':'受月建所剋，力量很弱'}[l.season]);
  if(l.flags.length)bits.push(l.flags.join('、'));
  if(l.moving)bits.push('發動，化出'+l.hua.qin+l.hua.stem+l.hua.br+'，為'+l.hua.rel);
  return bits.join('；')+'。';
}
if(typeof module!=='undefined')module.exports={PALACE,najia,dayGZ,monthBr,xunKong,analyze,yongText,liushou};
