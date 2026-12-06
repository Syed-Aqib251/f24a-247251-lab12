const { MongoClient } = require("mongodb");
const { URI, DB, COLLECTION, PRICE } = require("./config");

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const collection = client.db(DB).collection(COLLECTION);
    // Explicit reset only. Starting server.js never seeds or resets the book.
    await collection.deleteMany({});
    await collection.createIndex({ name: 1 }, { unique: true });
    await collection.insertMany([
      { name: "Raza", tickets: 2, money: 2 * PRICE },
      { name: "Noor", tickets: 1, money: PRICE },
      { name: "Bilal", tickets: 4, money: 4 * PRICE }
    ]);
    console.log("Morning book. Money " + 7 * PRICE);
  } finally {
    await client.close();
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
