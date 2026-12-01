import { MongoClient, type Db } from "mongodb";

declare global {
  // Reuse the connection during Next.js development hot reloads.
  var brieflyMongoPromise: Promise<MongoClient> | undefined;
}

let localMongoPromise: Promise<MongoClient> | undefined;

export async function getDatabase(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();

  // MongoDB is optional while the account is being configured.
  if (!uri) return null;

  if (!localMongoPromise) {
    const clientOptions = {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 7000,
      connectTimeoutMS: 7000,
    };

    if (process.env.NODE_ENV !== "production") {
      global.brieflyMongoPromise ??= new MongoClient(uri, clientOptions).connect();
      localMongoPromise = global.brieflyMongoPromise;
    } else {
      localMongoPromise = new MongoClient(uri, clientOptions).connect();
    }
  }

  const client = await localMongoPromise;
  return client.db(process.env.MONGODB_DB || "news_aggregator");
}
