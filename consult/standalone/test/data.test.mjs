// 64 卦文字：來源資料與程式內的副本要一致。執行：npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read = (p) => fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const G = Object.values(JSON.parse(read("src/consult_data.json")).G);

test("64 卦的專家解讀完整，沒有待補記號", () => {
  assert.equal(G.length, 64);
  for (const h of G) for (const k of ["st", "tr", "ac"]) {
    assert.ok(h[k].length, h.name + " " + k);
    for (const p of h[k]) assert.ok(p.trim() && !p.includes("〔?〕"), h.name + "：" + p.slice(0, 20));
  }
});

test("程式裡的卦文和 consult_data.json 相同", () => {
  const app = read("muse/client/src/legacy.ts");
  for (const h of G) for (const p of [h.bt, ...h.st, ...h.tr, ...h.ac]) assert.ok(app.includes(JSON.stringify(p)), h.name + "：" + p.slice(0, 20));
});
