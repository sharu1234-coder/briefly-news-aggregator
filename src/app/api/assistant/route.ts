import { NextResponse } from "next/server";
import { z } from "zod";
import { articleSchema } from "@/lib/article-schema";
import type { Article } from "@/types/article";

const requestSchema = z.object({
  mode: z.enum(["ask", "discover"]),
  question: z.string().trim().min(2).max(500),
  article: articleSchema.optional(),
});

type GNewsArticle = {
  title?: string;
  description?: string;
  content?: string;
  url?: string;
  image?: string;
  publishedAt?: string;
  source?: { name?: string; url?: string };
};

function makeArticle(item: GNewsArticle): Article | null {
  const title = item.title?.trim();
  const url = item.url?.trim();

  if (!title || !url) return null;

  return {
    id: url,
    title,
    description: item.description?.trim() || "",
    content: item.content?.trim() || "",
    url,
    image: item.image?.trim() || "",
    publishedAt: item.publishedAt || "",
    sourceName: item.source?.name?.trim() || "Unknown source",
    sourceUrl: item.source?.url?.trim() || "",
  };
}

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "was", "were", "with", "that", "this",
  "from", "have", "has", "had", "what", "when", "where", "which",
  "who", "why", "how", "does", "did", "can", "could", "would",
  "should", "about", "article", "story", "news", "explain", "tell",
  "please", "me", "you", "your", "its", "their", "they", "them",
  "into", "over", "under", "there", "here", "more", "most", "some",
  "much", "many", "also", "than", "then", "not", "but", "all",
  "any", "our", "out", "only", "very", "just", "based", "give",
]);

function answerFromArticle(question: string, article: Article): string {
  const sourceText = [
    article.title,
    article.description,
    article.content,
  ].filter(Boolean).join(". ").replace(/\s+/g, " ").trim();

  const sentences =
    sourceText.match(/[^.!?]+[.!?]*/g)?.map((value) => value.trim()).filter(Boolean) || [];

  const keywords = Array.from(
    new Set(
      question
        .toLowerCase()
        .match(/[a-z0-9]{3,}/g)
        ?.filter((word) => !STOP_WORDS.has(word)) || []
    )
  );

  if (sentences.length === 0) {
    return "The news provider did not supply enough article text for me to answer. Please open the original publisher's article.";
  }

  if (keywords.length === 0) {
    return [
      `The article is titled "${article.title}".`,
      article.description || "The provider has not supplied a longer description.",
      "I can answer more specific questions when the article text contains the relevant details.",
    ].filter(Boolean).join(" ");
  }

  const ranked = sentences
    .map((sentence, index) => {
      const lower = sentence.toLowerCase();
      const score = keywords.reduce(
        (total, keyword) => total + (lower.includes(keyword) ? 1 : 0),
        0
      );

      return { sentence, score, index };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index);

  if (ranked.length === 0) {
    return "I couldn't find enough information in the available article text to answer that accurately. The news provider may have supplied only a short preview. Please check the original publisher for more detail.";
  }

  return [
    "Based only on the text supplied for this article:",
    ...ranked.map((item) => item.sentence),
    "This is a lightweight, text-grounded simulation, not a response from a live AI language model.",
  ].join("\n\n");
}

function cleanDiscoveryQuery(question: string): string {
  const cleaned = question
    .replace(
      /\b(please|show me|find me|search for|look for|discover|latest news about|latest news on|news about|articles about|articles on|stories about|tell me about)\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  return (cleaned || question).slice(0, 200);
}

export async function POST(request: Request) {
  let rawBody: unknown;

  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(rawBody);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a supported assistant mode and a question between 2 and 500 characters." },
      { status: 400 }
    );
  }

  const { mode, question, article } = parsed.data;

  if (mode === "ask") {
    if (!article) {
      return NextResponse.json(
        { error: "Open an article before asking questions about it." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      answer: answerFromArticle(question, article),
      mode: "simulated-grounded",
      source: {
        title: article.title,
        url: article.url,
      },
    });
  }

  const apiKey = process.env.GNEWS_API_KEY;

  if (!apiKey || apiKey.includes("PASTE_YOUR")) {
    return NextResponse.json(
      { error: "GNews API key is missing. Configure it in .env.local." },
      { status: 503 }
    );
  }

  const indiaRequested = /\b(india|indian)\b/i.test(question);
  const cleanedQuery = cleanDiscoveryQuery(question);
  const searchQuery =
    cleanedQuery
      .replace(/\b(latest|news|headlines|stories|articles|today|in india|indian)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim() || cleanedQuery;

  const url = new URL("https://gnews.io/api/v4/search");

  url.searchParams.set("q", searchQuery);
  url.searchParams.set("lang", "en");
  url.searchParams.set("max", "5");
  if (indiaRequested) url.searchParams.set("country", "in");

  try {
    const response = await fetch(url.toString(), {
      headers: { "X-Api-Key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    const payload = await response.json().catch(() => ({})) as {
      articles?: GNewsArticle[];
      errors?: string[];
    };

    if (!response.ok) {
      const message =
        response.status === 429
          ? "The GNews request limit has been reached. Please try again later."
          : payload.errors?.join(", ") || `News provider returned status ${response.status}.`;

      return NextResponse.json({ error: message }, { status: 502 });
    }

    const articles = (payload.articles || [])
      .map(makeArticle)
      .filter((item): item is Article => item !== null);

    return NextResponse.json({
      answer: articles.length
        ? `I searched GNews for "${searchQuery}" and found ${articles.length} matching stories. Here are the results.`
        : `I couldn't find matching stories for "${searchQuery}". Try a broader topic or different keywords.`,
      articles,
      mode: "simulated-search",
    });
  } catch (error) {
    console.error("Assistant discovery failed:", error);

    return NextResponse.json(
      { error: "Unable to reach the news provider. Please try again." },
      { status: 502 }
    );
  }
}

