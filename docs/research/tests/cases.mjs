import { benFromSeasons, bianOf, zhuxi, huOf, POS } from './engine.mjs';
import fs from 'node:fs';
const G = JSON.parse(fs.readFileSync(new URL('../../../consult/src/consult_data.json', import.meta.url))).G;
const C = [
 ['A01','中高齡非自願轉職',{地:'秋',人:'秋',天:'秋'},[1,2]],
 ['A02','年輕工作者主動轉職',{地:'夏',人:'春',天:'夏'},[3]],
 ['A03','專業人員升遷選擇',{地:'春',人:'夏',天:'夏'},[1]],
 ['A04','職場人際與主管衝突',{地:'秋',人:'冬',天:'夏'},[0]],
 ['A05','創業與副業規劃',{地:'春',人:'春',天:'夏'},[3]],
 ['A06','學習與進修選擇',{地:'夏',人:'冬',天:'春'},[2]],
 ['A07','退休及第二人生',{地:'秋',人:'秋',天:'冬'},[3]],
 ['A08','人生方向不明確',{地:'夏',人:'冬',天:'夏'},[]],
 ['A09','強烈感受但無實際變動',{地:'冬',人:'秋',天:'秋'},[]],
 ['A10','同時具有多個老陰老陽',{地:'夏',人:'夏',天:'秋'},[1,2,4]],
 ['A11','個案資料不足',{地:'秋',人:'春',天:'冬'},[]],
 ['A12','訪談發現本卦需要修正',{地:'夏',人:'冬',天:'夏'},[]],
];
for (const [id,t,sea,mv] of C){const b=benFromSeasons(sea),z=bianOf(b,mv),zx=zhuxi(b,mv);
 const lines=b.split('').map((c,i)=>POS[i]+(c==='1'?'陽':'陰')).join(' ');
 console.log(id,t,'| 地'+sea.地+' 人'+sea.人+' 天'+sea.天,'| 本卦',G[b].name,'| 互',G[huOf(b)].name,'| 動',mv.map(i=>POS[i]+(b[i]==='1'?'(陽→陰)':'(陰→陽)')).join('、')||'無','| 之卦',G[z].name,'|',zx.note,'|',lines);}
