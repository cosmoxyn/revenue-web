import { MongoClient } from "mongodb";

// Connect only when a page is opened (never during the build). One client per server instance.
function connect() {
  if (!globalThis._mongoClientPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set in Vercel → Settings → Environment Variables");
    globalThis._mongoClientPromise = new MongoClient(uri, {
      appName: "cosmoxyn-revenue-web",
      serverSelectionTimeoutMS: 15000,
    }).connect().catch((e) => {
      globalThis._mongoClientPromise = null; // try again on the next page load
      throw e;
    });
  }
  return globalThis._mongoClientPromise;
}

export async function db() {
  const c = await connect();
  return c.db(process.env.MONGODB_DB || "cosmoxyn_revenue");
}

export async function meta(id) {
  return (await (await db()).collection("meta").findOne({ _id: id })) || {};
}
