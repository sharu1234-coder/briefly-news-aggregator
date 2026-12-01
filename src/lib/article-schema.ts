import { z } from "zod";

export const articleSchema = z.object({
  id: z.string().min(1).max(2048),
  title: z.string().min(1).max(500),
  description: z.string().max(10000),
  content: z.string().max(15000),
  url: z.string().url().max(2048),
  image: z.string().max(2048),
  publishedAt: z.string().max(100),
  sourceName: z.string().min(1).max(300),
  sourceUrl: z.string().max(2048),
});

export type StoredArticle = z.infer<typeof articleSchema>;
