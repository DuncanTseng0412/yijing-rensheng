# 易理人生（Muse 版）文字原始碼快照

2026-12-16 輝哥修改建議確認後回寫。內容為 Muse 空間 `yi-jing-zi-xun` 的文字原始碼：
`client/src/legacy.ts`（五步流程、64 卦資料、提示詞、報告／寄出、AI 平行預先生成）、
`client/src/theme.css`（版面與間距）、`client/src/App.tsx`、`client/src/api.ts`、
`client/src/assets.ts`（圖卡 import 對照）、`server/src/actions.ts`（後端 AI 解讀）、
`DATA-PLAN.md`（歷次定案紀錄）。

64 卦插卡（`client/src/assets/01.webp`～`64.webp`）已於 2026-12-16 從 `yijing-cards-v2.zip` 補上，與 `assets.ts` 匯入路徑逐一核對無缺。
其餘 28 張非卦卡圖（`banner-*`、`cat-*`、`lay-*`、`sea-*`）已於 2026-12-16 從 `yi-jing-assets-28.zip` 補上；`assets.ts` 全部 92 個匯入皆已就位。

本次修改：文字段落間距收緊、覺察完成頁圖卡不見修復、專家解讀移到原文白話之前
（本卦／互卦／變卦三段皆然）、報告預覽／下載報告檔列印存 PDF／Gmail 與郵件寄出、
AI 三段平行預先生成與解讀快取加速。
