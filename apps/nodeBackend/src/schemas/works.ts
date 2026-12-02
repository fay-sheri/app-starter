import { z } from "zod";

export const getWorksQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .default("20")
    .transform((val) => {
      const num = Number(val);
      // 限制范围：1-50
      return Math.min(Math.max(num, 1), 50);
    }),
  cursor: z.string().optional(), //base64
  //搜索关键词
  keyword: z.string().optional(),
  //搜索字段，默认 all
  searchField: z
    .enum(["all", "title", "author"])
    .optional()
    .default("all"),
});

export type GetWorksQuery = z.infer<typeof getWorksQuerySchema>;