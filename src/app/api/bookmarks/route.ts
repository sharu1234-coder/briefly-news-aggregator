import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { articleSchema } from "@/lib/article-schema";
import { getSessionId } from "@/lib/session";

export async function GET() {
  try {
    const userId = await getSessionId();
    const db = await getDatabase();

    if (!db) {
      return NextResponse.json({ items: [], storage: "browser" });
    }

    const collection = db.collection("bookmarks");

    await collection.createIndex(
      { userId: 1, articleUrl: 1 },
      { unique: true }
    );

    const records = await collection
      .find({ userId })
      .sort({ savedAt: -1 })
      .limit(500)
      .toArray();

    return NextResponse.json({
      items: records.map((record) => record.article),
      storage: "mongodb",
    });
  } catch (error) {
    console.error("Bookmark retrieval failed:", error);
    return NextResponse.json(
      { error: "MongoDB is unavailable. Browser storage remains active." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = body && typeof body === "object"
      ? articleSchema.safeParse((body as { article?: unknown }).article)
      : null;

    if (!parsed?.success) {
      return NextResponse.json(
        { error: "Invalid article data." },
        { status: 400 }
      );
    }

    const userId = await getSessionId();
    const db = await getDatabase();

    if (!db) {
      return NextResponse.json({ ok: true, storage: "browser" });
    }

    const article = parsed.data;
    const now = new Date();
    const collection = db.collection("bookmarks");

    await collection.createIndex(
      { userId: 1, articleUrl: 1 },
      { unique: true }
    );

    await collection.updateOne(
      { userId, articleUrl: article.url },
      {
        $set: { article, savedAt: now },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    return NextResponse.json({ ok: true, storage: "mongodb" });
  } catch (error) {
    console.error("Bookmark save failed:", error);
    return NextResponse.json(
      { error: "Unable to save bookmark to MongoDB." },
      { status: 503 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const url =
      body && typeof body === "object" && "url" in body
        ? (body as { url?: unknown }).url
        : null;

    if (typeof url !== "string" || !URL.canParse(url)) {
      return NextResponse.json(
        { error: "A valid article URL is required." },
        { status: 400 }
      );
    }

    const userId = await getSessionId();
    const db = await getDatabase();

    if (!db) {
      return NextResponse.json({ ok: true, storage: "browser" });
    }

    await db.collection("bookmarks").deleteOne({
      userId,
      articleUrl: url,
    });

    return NextResponse.json({ ok: true, storage: "mongodb" });
  } catch (error) {
    console.error("Bookmark deletion failed:", error);
    return NextResponse.json(
      { error: "Unable to remove bookmark from MongoDB." },
      { status: 503 }
    );
  }
}
