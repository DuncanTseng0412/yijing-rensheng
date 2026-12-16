// 易理人生・動態六爻：確定性卦象引擎（研究原型，未接入正式版）
// 編碼：六爻字串由初爻到上爻，'1' 陽、'0' 陰；與現行 legacy.ts 的 ben() 相同。
export const SEASON = { 春: [1, 0], 夏: [1, 1], 秋: [0, 1], 冬: [0, 0] }; // [各層下爻, 各層上爻]
export const LAYER_POS = { 地: [0, 1], 人: [2, 3], 天: [4, 5] };
export const POS = ['初', '二', '三', '四', '五', '上'];

export function benFromSeasons(sea) {
  const l = Array(6).fill(null);
  for (const k of Object.keys(LAYER_POS)) {
    const s = SEASON[sea[k]]; if (!s) throw new Error('缺少季節：' + k);
    const [a, b] = LAYER_POS[k]; l[a] = s[0]; l[b] = s[1];
  }
  return l.join('');
}
// 變卦：只依「諮詢師確認的動爻」反轉，與 AI 無關
export function bianOf(ben, moving) {
  if (!/^[01]{6}$/.test(ben)) throw new Error('本卦格式錯誤');
  const m = new Set(moving);
  for (const i of m) if (!Number.isInteger(i) || i < 0 || i > 5) throw new Error('動爻位置錯誤：' + i);
  return ben.split('').map((c, i) => (m.has(i) ? (c === '1' ? '0' : '1') : c)).join('');
}
export function huOf(p) { return p.slice(1, 4) + p.slice(2, 5); }
// 四象：6 老陰、7 少陽、8 少陰、9 老陽
export function siXiang(ben, moving) {
  const m = new Set(moving);
  return ben.split('').map((c, i) => (c === '1' ? (m.has(i) ? 9 : 7) : (m.has(i) ? 6 : 8)));
}
// 季節走向：某一層從 A 季走到 B 季，反轉了哪些爻
export function seasonShift(from, to) {
  const a = SEASON[from], b = SEASON[to];
  return [0, 1].filter((k) => a[k] !== b[k]); // 0=該層下爻、1=該層上爻
}
// 朱熹《易學啟蒙・考變占》取辭規則（依通行整理，正式採用前請以原典核對）
export function zhuxi(ben, moving) {
  const m = [...new Set(moving)].sort((a, b) => a - b), n = m.length, zhi = bianOf(ben, m);
  const still = [0, 1, 2, 3, 4, 5].filter((i) => !m.includes(i));
  switch (n) {
    case 0: return { n, primary: [{ gua: 'ben', text: '卦辭' }], note: '六爻皆不變：以本卦卦辭（彖辭）為主。' };
    case 1: return { n, primary: [{ gua: 'ben', line: m[0] }], note: '一爻變：以本卦該變爻爻辭為主。' };
    case 2: return { n, primary: [{ gua: 'ben', line: m[1] }, { gua: 'ben', line: m[0] }], note: '二爻變：以本卦兩變爻爻辭參看，以上面一爻為主。' };
    case 3: return { n, primary: [{ gua: 'ben', text: '卦辭' }, { gua: 'zhi', text: '卦辭' }], note: '三爻變：以本卦與之卦卦辭參看，本卦為貞（主），之卦為悔。' };
    case 4: return { n, primary: [{ gua: 'zhi', line: still[0] }, { gua: 'zhi', line: still[1] }], note: '四爻變：以之卦兩不變爻爻辭參看，以下面一爻為主。' };
    case 5: return { n, primary: [{ gua: 'zhi', line: still[0] }], note: '五爻變：以之卦唯一不變爻爻辭為主。' };
    default:
      if (ben === '111111') return { n, primary: [{ gua: 'ben', text: '用九' }], note: '六爻皆變且為乾：以「用九」為主。' };
      if (ben === '000000') return { n, primary: [{ gua: 'ben', text: '用六' }], note: '六爻皆變且為坤：以「用六」為主。' };
      return { n, primary: [{ gua: 'zhi', text: '卦辭' }], note: '六爻皆變：以之卦卦辭為主。' };
  }
}
