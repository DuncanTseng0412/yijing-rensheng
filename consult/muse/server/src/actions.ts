// AI 解讀在後端生成：client 以原程式 promptFor 組好的完整提示詞
// （含諮詢師名稱、風格設定與卦象原文）送進來，這裡原樣交給模型，
// 回傳純文字解讀，client 以原有 fmt 排版顯示。

import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";

export const Actions = {
  interpret: defineAction({
    description:
      "Generates one I Ching consultation reading (本卦/互卦/變卦/總結) from the fully composed prompt the page sends, returning plain text.",
    request: z.object({
      prompt: z.string().trim().min(1).max(30000),
    }),
    response: z.object({
      text: z.string(),
    }),
    async handler(ctx, args) {
      const text = await ctx.inference.complete(args.prompt, {
        schema: z.string(),
        timeout_secs: 180,
      });
      return { text };
    },
  }),
} satisfies ActionsModule;
