import { NextRequest, NextResponse } from "next/server";
import type { Article } from "@/types/article";

type GNewsArticle = {
  title?: string;
  description?: string;
  content?: string;
  url?: string;
  image?: string;
  publishedAt?: string;
  source?: {
    name?: string;
    url?: string;
  };
};

type GNewsResponse = {
  totalArticles?: number;
  articles?: GNewsArticle[];
  errors?: string[];
};

const CATEGORY_MAP: Record<string, string> = {
  "for you": "general",
  "for-you": "general",
  tech: "technology",
  technology: "technology",
  finance: "business",
  business: "business",
  global: "world",
  world: "world",
  sports: "sports",
};

function normalizeArticle(article: GNewsArticle, index: number): Article | null {
  const title = article.title?.trim();
  const url = article.url?.trim();

  if (!title || !url) return null;

  return {
    id: url || `${title}-${index}`,
    title,
    description: article.description?.trim() || "",
    content: article.content?.trim() || "",
    url,
    image: article.image?.trim() || "",
    publishedAt: article.publishedAt || "",
    sourceName: article.source?.name?.trim() || "Unknown source",
    sourceUrl: article.source?.url?.trim() || "",
  };
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.GNEWS_API_KEY;

  if (!apiKey || apiKey.includes("PASTE_YOUR")) {
    return NextResponse.json(
      { error: "GNews API key is missing. Add it to .env.local and restart the server." },
      { status: 503 }
    );
  }

  const params = request.nextUrl.searchParams;
  const requestedCategory = (params.get("category") || "For You").toLowerCase();
  const category = CATEGORY_MAP[requestedCategory] || "general";
  const page = Math.max(1, Math.min(100, Number(params.get("page") || "1")));
  const query = (params.get("q") || "").trim().slice(0, 200);

  if (!Number.isInteger(page)) {
    return NextResponse.json({ error: "Invalid page number." }, { status: 400 });
  }

  const endpoint = query
    ? "https://gnews.io/api/v4/search"
    : "https://gnews.io/api/v4/top-headlines";

  const url = new URL(endpoint);
  url.searchParams.set("lang", "en");
  url.searchParams.set("max", "10");
  url.searchParams.set("page", String(page));

  if (query) {
    url.searchParams.set("q", query);
  } else {
    url.searchParams.set("category", category);
  }

  // India-focused headlines for the main categories.
  // Global deliberately leaves country unrestricted.
  if (category !== "world") {
    url.searchParams.set("country", "in");
  }

  try {
    const response = await fetch(url.toString(), {
      headers: { "X-Api-Key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    const payload = (await response.json().catch(() => ({}))) as GNewsResponse;

    if (!response.ok) {
      const message =
        response.status === 401 || response.status === 403
          ? "GNews rejected the API key. Check the key and verify your GNews account."
          : response.status === 429
            ? "GNews request limit reached. Please try again later."
            : payload.errors?.join(", ") || `News provider returned status ${response.status}.`;

      return NextResponse.json({ error: message }, { status: 502 });
    }

    const articles = (payload.articles || [])
      .map(normalizeArticle)
      .filter((article): article is Article => article !== null);

    return NextResponse.json({
      articles,
      totalArticles: Number(payload.totalArticles || 0),
      page,
      pageSize: 10,
    });
  } catch (error) {
    console.error("GNews request failed:", error);

    return NextResponse.json(
      { error: "Unable to reach the news provider. Check your internet connection and try again." },
      { status: 502 }
    );
  }
}
