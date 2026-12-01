import { MongoClient } from "mongodb";

// One client per server instance (Vercel reuses it between requests).
let clientPromise = globalThis._mongoClientPromise;
if (!clientPromise) {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  clientPromise = new MongoClient(uri, { appName: "cosmoxyn-revenue-web", serverSelectionTimeoutMS: 15000 }).connect();
  globalThis._mongoClientPromise = clientPromise;
}

export async function db() {
  const c = await clientPromise;
  return c.db(process.env.MONGODB_DB || "cosmoxyn_revenue");
}

export async function meta(id) {
  return (await (await db()).collection("meta").findOne({ _id: id })) || {};
}
