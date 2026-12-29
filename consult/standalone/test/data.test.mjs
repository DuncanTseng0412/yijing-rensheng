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

test("六爻的內建題目：陰陽各六題，一題只問一件事", () => {
  const app = read("muse/client/src/legacy.ts");
  for (const name of ["DXQ_YANG", "DXQ_YIN"]) {
    const m = app.match(new RegExp("const " + name + "=(\\[[\\s\\S]*?\\]);"));
    const list = new Function("return " + m[1])();
    assert.equal(list.length, 6, name);
    for (const x of list) {
      assert.ok(x.q.length <= 40 && x.q.includes("，還是") && !/或(?!許)/.test(x.q), x.q);
      assert.ok(x.a && x.b && x.a !== x.b, x.q);
    }
  }
});
