// Run: node consult/standalone/tests/counseling-flow.test.cjs
// Deterministic logic + generated-HTML regression; no AI credentials or browser required.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const sourcePath=process.argv[2]||path.resolve(__dirname,'../../muse/client/src/legacy.ts');
let source=fs.readFileSync(sourcePath,'utf8').replace(/\bexport /g,'');
source=source.replace('window.runAI = runAI;',`window.__test={st,G,dxCheck,dxSyncMv,dxQuestions,readingSnapshot,aiSig,ensureAI,sumLoad,sumSig,go,dxNew,dxSigNow,promptFor,get cache(){return AIC},get summary(){return sumData}};window.runAI = runAI;`);
const el=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},innerHTML:'',textContent:'',value:'',addEventListener(){},setAttribute(){},appendChild(){},remove(){},focus(){},scrollIntoView(){},get firstChild(){return el()}});
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)};
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const hold=[];let holdMode='';
const context={console,document:{getElementById:get,querySelector:()=>null,querySelectorAll:()=>[],createElement:el,addEventListener(){},body:el(),head:el()},localStorage:storage(),sessionStorage:storage(),Image:class{},MutationObserver:class{observe(){}},location:{search:''},URLSearchParams,addEventListener(){},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,scrollTo(){},confirm:()=>true};
context.window=context;vm.createContext(context);
vm.runInContext(source+'\nwindow.start=initLegacy;window.markup=MARKUP;',context);
context.start(async p=>{
 if(holdMode&&p.includes(holdMode))return new Promise(resolve=>hold.push({p,resolve}));
 if(p.includes('"lines"'))return{text:JSON.stringify({lines:Array.from({length:6},(_,i)=>({line:i,s:'個案描述 '+i}))})};
 if(p.includes('"summary"'))return{text:JSON.stringify({ben:['現在重點'],hu:['處境重點'],bian:['行動方向'],summary:'綜合三卦評論'})};
 return{text:'【現在的處境】測試解讀\n【可以問個案】不應顯示\n【諮詢師建議】測試建議'};
},Object.fromEntries(Array.from({length:64},(_,i)=>[String(i+1).padStart(2,'0'),'card-'+(i+1)])));
const plain=x=>JSON.parse(JSON.stringify(x));
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 const t=context.__test;
 t.st.code='T001';t.st.cat='工作發展';t.st.q='測試個案是否轉職';t.st.sea={地:'春',人:'冬',天:'夏'};
 get('q').value=t.st.q;get('code').value=t.st.code;
 t.go('ben');await t.dxQuestions();await tick();
 assert(!get('aio-ben').innerHTML.includes('可以問個案'));
 assert(!get('benbox').innerHTML.includes('陪你想一想'));
 t.go('aware');
 assert.equal((get('awbox').innerHTML.match(/class="dxline/g)||[]).length,6);
 assert.equal((get('awbox').innerHTML.match(/aria-checked="true"/g)||[]).length,0);
 const choose=(i,status)=>get('awbox').onclick({target:{closest:s=>s==='[data-yn]'?{dataset:{yn:i,v:status}}:null}});
 choose(0,'move');choose(3,'move');choose(1,'unknown');
 const first=plain(t.readingSnapshot());assert.deepEqual(first.moving,[0,3]);assert.deepEqual(first.pending,[1,2,4,5]);
 get('awNext').onclick();
 assert(get('awbox').innerHTML.includes(t.G[first.changed].name));
 assert(get('gname2').textContent.includes(t.G[first.changed].name));
 assert(get('awArt').alt.includes(t.G[first.changed].name));
 const hex=get('awbox').innerHTML.match(/<div class="hexlines"[^>]*>([\s\S]*?)<\/div><div class="hexmeta"/)[1];
 assert.equal([...hex.matchAll(/<div class="row[^"]*">((?:<u><\/u>)+)<\/div>/g)].map(m=>m[1]==='<u></u>'?'1':'0').reverse().join(''),first.changed);
 get('awNext').onclick();assert(!context.markup.includes('id="readNext"'));
 const tab=v=>get('tabs').onclick({target:{closest:()=>({dataset:{t:v},disabled:false})}});
 tab('sum');await t.sumLoad();await tick();
 assert.equal((get('readbox').innerHTML.match(/class="sm-col"/g)||[]).length,3);
 assert(get('readbox').innerHTML.includes('綜合三卦評論'));
 tab('hu');tab('bian');assert(get('readbox').innerHTML.includes(t.G[first.changed].name));tab('ben');
 get('readBack').onclick();get('awBack').onclick();choose(0,'keep');get('awNext').onclick();
 const second=plain(t.readingSnapshot());assert.notEqual(first.changed,second.changed);
 assert(get('gname2').textContent.includes(t.G[second.changed].name));
 get('awNext').onclick();tab('sum');await t.sumLoad();await tick();
 assert(get('readbox').innerHTML.includes(t.G[second.changed].name));
 // Every original hexagram × every possible set of moving lines.
 const season={'00':'冬','01':'秋','10':'春','11':'夏'};let count=0;
 for(let n=0;n<64;n++){const p=n.toString(2).padStart(6,'0');t.st.sea={地:season[p.slice(0,2)],人:season[p.slice(2,4)],天:season[p.slice(4)]};
  for(let m=0;m<64;m++){t.st.dx.lines.forEach((l,i)=>l.status=(m&(1<<(5-i)))?'move':'keep');t.dxSyncMv();const r=t.readingSnapshot(),want=(n^m).toString(2).padStart(6,'0');assert.equal(r.original,p);assert.equal(r.changed,want);assert(t.G[want]);assert.equal(r.mutual,p.slice(1,4)+p.slice(2,5));count++}}
 // Older AI completion cannot overwrite a newer case.
 t.st.q='舊個案競速測試';t.st.dx=t.dxNew();t.st.sea={地:'春',人:'春',天:'春'};holdMode='這是解卦的第 1 段';
 const old=t.ensureAI('benread',true);t.st.q='新個案競速測試';t.dxCheck();const fresh=t.ensureAI('benread',true);
 assert.equal(hold.length,2);hold[1].resolve({text:'【現在的處境】新解讀'});await fresh;hold[0].resolve({text:'【現在的處境】舊解讀'});await old;
 assert(t.cache.benread.includes('新解讀'));
 console.log('PASS: decisions, generated HTML/hexagram, direct tabs, summary refresh, '+count+' combinations, out-of-order AI completion.');
})().catch(e=>{console.error(e);process.exitCode=1});
