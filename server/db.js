import { MongoClient } from "mongodb";
export async function connect() {
  const client = new MongoClient(
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/relay",
    { serverSelectionTimeoutMS: 4000 },
  );
  await client.connect();
  const incidents = client.db().collection("incidents");
  await incidents.createIndex({ createdAt: -1 });
  return { client, incidents };
}
