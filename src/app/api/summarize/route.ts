import { NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  title: z.string().trim().min(1).max(500),
  articleText: z.string().trim().min(1).max(15000),
});

function createSimulatedSummary(title: string, articleText: string): string[] {
  const cleaned = articleText.replace(/\s+/g, " ").trim();
  const sentences =
    cleaned.match(/[^.!?]+[.!?]*/g)?.map((item) => item.trim()).filter(Boolean) || [];

  let points: string[];

  if (sentences.length >= 3) {
    points = [
      sentences[0],
      sentences[Math.floor((sentences.length - 1) / 2)],
      sentences[sentences.length - 1],
    ];
  } else {
    const words = cleaned.split(/\s+/).filter(Boolean);
    const chunkSize = Math.max(1, Math.ceil(words.length / 3));

    points = [0, 1, 2].map((index) =>
      words.slice(index * chunkSize, (index + 1) * chunkSize).join(" ")
    );
  }

  const fallback = "The available article preview contains limited additional detail.";

  return points.slice(0, 3).map((point, index) => {
    const value = point?.trim();
    if (value) return value;
    if (index === 0) return title;
    return fallback;
  });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide an article title and article text to summarize." },
      { status: 400 }
    );
  }

  // Assessment simulation: deterministic text condensation, not a real LLM call.
  const summary = createSimulatedSummary(parsed.data.title, parsed.data.articleText);

  return NextResponse.json({
    summary,
    mode: "simulated",
    message: "Generated from the article text supplied by the news provider.",
  });
}
