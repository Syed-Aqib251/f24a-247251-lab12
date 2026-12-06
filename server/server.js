const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");
const { ROLL, PRICE, DB, COLLECTION, URI, PORT, MISSING } = require("./config");

function createApp(collection) {
  const app = express();
  app.use(cors({ origin: ["http://127.0.0.1:5173", "http://localhost:5173"] }));
  app.use(express.json());

  function error(res, status, message) {
    return res.status(status).json({ roll: ROLL, error: message });
  }

  async function sendBook(res, status = 200) {
    const rows = await collection.find({}).sort({ _id: 1 }).toArray();
    let sum = 0;
    for (const row of rows) sum += row.money;
    return res.status(status).json({ roll: ROLL, rows, sum });
  }

  function nameFrom(req, res) {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) error(res, 400, "Type a name.");
    return name;
  }

  function validCount(req, res) {
    const count = req.body?.tickets;
    if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(count * PRICE)) {
      error(res, 400, "Type a number.");
      return false;
    }
    return true;
  }

  app.get("/", (req, res) => {
    res.json({ roll: ROLL, title: "The ticket window", port: PORT, price: PRICE });
  });

  app.get("/tickets", async (req, res) => sendBook(res));

  app.get("/tickets/:name", async (req, res) => {
    const found = await collection.findOne({ name: req.params.name.trim() });
    if (!found) return error(res, 404, MISSING);
    return res.json({ ...found, roll: ROLL });
  });

  app.post("/tickets", async (req, res) => {
    const name = nameFrom(req, res);
    if (!name || !validCount(req, res)) return;
    const tickets = req.body.tickets;
    await collection.insertOne({ name, tickets, money: tickets * PRICE });
    return sendBook(res, 201);
  });

  app.put("/tickets", async (req, res) => {
    const name = nameFrom(req, res);
    if (!name || !validCount(req, res)) return;
    const tickets = req.body.tickets;
    // No upsert: changing a missing name must never insert a document.
    const result = await collection.updateOne({ name }, { $set: { tickets, money: tickets * PRICE } });
    if (result.matchedCount === 0) return error(res, 404, MISSING);
    return sendBook(res);
  });

  app.delete("/tickets", async (req, res) => {
    const name = nameFrom(req, res);
    if (!name) return;
    const result = await collection.deleteOne({ name });
    if (result.deletedCount === 0) return error(res, 404, MISSING);
    return sendBook(res);
  });

  app.use((req, res) => error(res, 404, "That route does not exist."));
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return error(res, 400, "Send valid JSON.");
    if (err.code === 11000) return error(res, 409, "That name is already at the window.");
    console.error(err.message);
    return error(res, 500, "The book could not be read. Try again.");
  });
  return app;
}

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const collection = client.db(DB).collection(COLLECTION);
  await collection.createIndex({ name: 1 }, { unique: true });
  const server = createApp(collection).listen(PORT, "127.0.0.1", () => {
    console.log(`The ticket window: http://127.0.0.1:${PORT}/tickets (roll ${ROLL})`);
  });
  server.on("error", async (err) => { console.error(err.message); await client.close(); process.exit(1); });
  function stop() {
    server.close(async () => { await client.close(); process.exit(0); });
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

if (require.main === module) main().catch((err) => { console.error(err.message); process.exit(1); });
module.exports = { createApp };
