"""核對修訂清單並產生「卦理文字對照表.html」。用法：python3 docs/卦理修訂/對照表.py"""
import html, json, sys
from pathlib import Path

D = Path(__file__).resolve().parent
G = {int(h["n"]): h for h in json.loads((D.parents[1] / "consult/src/consult_data.json").read_text("utf8"))["G"].values()}
rows, missing = {"A": [], "B": []}, 0
for key, name in (("B", "B_語氣與內容.txt"), ("A", "A_錯字與不通順.txt")):
    for i, line in enumerate((D / name).read_text("utf8").splitlines(), 1):
        n, old, new, *why = line.split("|")
        h = G[int(n)]
        hit = [p for p in [h["bt"], *h["st"], *h["tr"], *h["ac"]] if old in p]
        if not hit:
            missing += 1
            print("找不到原文：", line)
            continue
        p = hit[0]
        at = p.index(old)
        pre, post = p[max(0, at - 16):at], p[at + len(old):at + len(old) + 16]
        e = html.escape
        rows[key].append(
            f"<tr><td class=no>{key}{i}</td><td class=g>{e(h['name'])}</td>"
            f"<td>{e(pre)}<del>{e(old)}</del>{e(post)}</td><td>{e(pre)}<ins>{e(new)}</ins>{e(post)}</td>"
            + (f"<td>{e(why[0])}</td>" if key == "B" else "") + "</tr>")
if missing:
    sys.exit(1)
A, B = rows["A"], rows["B"]
(D / "卦理文字對照表.html").write_text(f"""<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>卦理文字對照表</title><style>
body{{font:16px/1.75 "Noto Sans TC","Microsoft JhengHei",sans-serif;color:#2b2620;background:#fbf6ea;margin:0;padding:24px}}
main{{max-width:1080px;margin:auto}}h1{{font-size:28px;margin:0 0 8px}}h2{{font-size:21px;margin:36px 0 6px;color:#93301f}}
.w{{overflow-x:auto}}table{{border-collapse:collapse;width:100%;min-width:720px;background:#fffdf7}}
th,td{{border-bottom:1px solid #e4d8bd;padding:9px 10px;text-align:left;vertical-align:top}}th{{background:#efe4ca}}
th{{white-space:nowrap}}.no,.g{{white-space:nowrap}}.no{{font-weight:700}}del{{color:#a5261a;background:#fbe3dd}}ins{{color:#1d6140;background:#dff1e4;text-decoration:none;font-weight:700}}
</style></head><body><main><h1>卦理文字對照表</h1>
<p>專家解讀 64 卦全部讀過。這份是建議，還沒有套用到程式裡。紅字是原文，綠字是建議改成的字。不同意的請告訴我編號。</p>
<h2>B　語氣與內容（{len(B)} 處，請逐條看）</h2><div class=w><table><tr><th>編號</th><th>卦</th><th>原文</th><th>建議</th><th>理由</th></tr>{"".join(B)}</table></div>
<h2>A　錯字與不通順（{len(A)} 處，不改意思）</h2><div class=w><table><tr><th>編號</th><th>卦</th><th>原文</th><th>建議</th></tr>{"".join(A)}</table></div>
</main></body></html>""", "utf8")
print(f"A {len(A)} 處、B {len(B)} 處，原文全部對得上")
