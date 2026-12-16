// 4096 種（64 本卦 × 64 動爻遮罩）確定性測試＋取辭規則測試
import { bianOf, siXiang, zhuxi, seasonShift, benFromSeasons, huOf } from './engine.mjs';
import fs from 'node:fs';
const G = JSON.parse(fs.readFileSync(new URL('../../../consult/src/consult_data.json', import.meta.url))).G;
let ok = 0, fail = 0; const bad = [];
const t = (c, msg) => { if (c) ok++; else { fail++; bad.push(msg); } };
const all = [...Array(64).keys()].map((n) => n.toString(2).padStart(6, '0').split('').reverse().join(''));
t(all.every((k) => G[k]), '64 卦資料齊全');
const seen = new Set();
for (const ben of all) for (let mask = 0; mask < 64; mask++) {
  const mv = [0, 1, 2, 3, 4, 5].filter((i) => mask >> i & 1);
  const zhi = bianOf(ben, mv); seen.add(ben + zhi);
  // 1. 反轉位置正確、其他位置不變
  t([...ben].every((c, i) => (mv.includes(i) ? c !== zhi[i] : c === zhi[i])), `反轉 ${ben} ${mask}`);
  // 2. 再反轉一次回到本卦（可逆）
  t(bianOf(zhi, mv) === ben, `可逆 ${ben} ${mask}`);
  // 3. 四象與變卦一致
  const sx = siXiang(ben, mv);
  t(sx.every((v, i) => (v === 9 || v === 7 ? ben[i] === '1' : ben[i] === '0') && ((v === 9 || v === 6) === mv.includes(i))), `四象 ${ben} ${mask}`);
  t(sx.map((v) => (v === 7 || v === 6 ? '1' : '0')).join('') === zhi, `四象→變卦 ${ben} ${mask}`);
  // 4. 動爻順序不影響結果（多 AI 來源給同一集合須得同一變卦）
  t(bianOf(ben, [...mv].reverse()) === zhi, `順序無關 ${ben} ${mask}`);
  // 5. 變卦存在於資料
  t(!!G[zhi], `之卦資料 ${zhi}`);
  // 6. 取辭規則：數量、引用的爻位
  const z = zhuxi(ben, mv); t(z.n === mv.length, `取辭數 ${ben} ${mask}`);
  if (mv.length === 1) t(z.primary[0].line === mv[0], `一爻變 ${ben}`);
  if (mv.length === 2) t(z.primary[0].line === Math.max(...mv), `二爻變以上爻 ${ben}`);
  if (mv.length === 4) t(!mv.includes(z.primary[0].line) && z.primary[0].line < z.primary[1].line, `四爻變之卦下不變爻 ${ben}`);
  if (mv.length === 5) t(!mv.includes(z.primary[0].line), `五爻變之卦不變爻 ${ben}`);
  t(typeof huOf(ben) === 'string' && G[huOf(ben)], `互卦 ${ben}`);
}
t(seen.size === 4096, '4096 種組合皆不同');
t(zhuxi('111111', [0, 1, 2, 3, 4, 5]).primary[0].text === '用九' && zhuxi('000000', [0, 1, 2, 3, 4, 5]).primary[0].text === '用六', '乾坤用九用六');
// 季節自然循環：春→夏→秋→冬→春，每一步只反轉一爻
for (const [a, b] of [['春', '夏'], ['夏', '秋'], ['秋', '冬'], ['冬', '春']]) t(seasonShift(a, b).length === 1, `${a}→${b} 一爻`);
for (const [a, b] of [['春', '秋'], ['夏', '冬']]) t(seasonShift(a, b).length === 2, `${a}→${b} 兩爻`);
t(benFromSeasons({ 地: '春', 人: '夏', 天: '冬' }) === '101100', '季節→本卦');
let threw = false; try { bianOf('10110', [0]); } catch { threw = true; } t(threw, '本卦格式錯誤要報錯');
threw = false; try { bianOf('101100', [6]); } catch { threw = true; } t(threw, '動爻位置錯誤要報錯');
console.log(`通過 ${ok}，失敗 ${fail}`); if (fail) { console.log(bad.slice(0, 10)); process.exit(1); }
