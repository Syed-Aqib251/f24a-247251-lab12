const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const { once } = require("node:events");
const { MongoClient } = require("mongodb");
const { URI, PRICE, ROLL, MISSING } = require("../config");

test("the ticket window keeps the required book through a process restart", { timeout: 45000 }, async (t) => {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const dbName = `ticketwindow_lab12_test_${process.pid}`;
  const db = client.db(dbName);
  const collection = db.collection("tickets");
  let child;
  const portProbe = net.createServer();
  portProbe.listen(0, "127.0.0.1");
  await once(portProbe, "listening");
  const port = portProbe.address().port;
  await new Promise((resolve) => portProbe.close(resolve));
  const base = `http://127.0.0.1:${port}`;

  async function start() {
    child = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
      env: { ...process.env, MONGO_DB: dbName, PORT: String(port) },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("API did not start in 10 seconds")), 10000);
      child.once("error", (error) => { clearTimeout(timer); reject(error); });
      child.once("exit", (code) => { clearTimeout(timer); reject(new Error(`API exited: ${code}`)); });
      child.stdout.on("data", (data) => { if (data.toString().includes("The ticket window:")) { clearTimeout(timer); resolve(); } });
      child.stderr.on("data", (data) => process.stderr.write(data));
    });
  }

  async function stop() {
    if (!child || child.exitCode !== null) return;
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }

  async function request(method, route = "/tickets", body, status = 200) {
    const response = await fetch(base + route, {
      method,
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    });
    assert.equal(response.status, status);
    const data = await response.json();
    assert.equal(data.roll, ROLL);
    return data;
  }

  async function money(expected) {
    const book = await request("GET");
    assert.equal(book.sum, expected);
    assert.equal(book.sum, book.rows.reduce((sum, row) => sum + row.money, 0));
    return book;
  }

  try {
    await collection.insertMany([
      { name: "Raza", tickets: 2, money: 2 * PRICE },
      { name: "Noor", tickets: 1, money: PRICE },
      { name: "Bilal", tickets: 4, money: 4 * PRICE }
    ]);
    await start();

    await t.test("morning book and Get Noor", async () => {
      assert.equal((await request("GET", "/")).title, "The ticket window");
      await money(707);
      const noor = await request("GET", "/tickets/Noor");
      assert.equal(noor.tickets, 1);
      assert.equal(noor.money, 101);
      await money(707);
    });

    await t.test("invalid inputs and missing Get leave the book unchanged", async () => {
      assert.equal((await request("GET", "/tickets/Nida", undefined, 404)).error, MISSING);
      assert.equal((await request("POST", "/tickets", { name: " ", tickets: 1 }, 400)).error, "Type a name.");
      for (const tickets of ["two", 0, -1, 1.5, null, Number.MAX_SAFE_INTEGER]) {
        assert.equal((await request("POST", "/tickets", { name: "Ali", tickets }, 400)).error, "Type a number.");
      }
      await money(707);
      assert.equal(await collection.countDocuments({}), 3);
    });

    await t.test("Add Ali, then Change one existing Noor document", async () => {
      const before = await collection.findOne({ name: "Noor" });
      assert.equal((await request("POST", "/tickets", { name: "Ali", tickets: 3 }, 201)).sum, 1010);
      assert.equal((await request("PUT", "/tickets", { name: "Noor", tickets: 6 })).sum, 1515);
      const after = await collection.findOne({ name: "Noor" });
      assert.equal(after._id.toString(), before._id.toString());
      assert.equal(after.tickets, 6);
      assert.equal(after.money, 606);
      assert.equal(await collection.countDocuments({ name: "Noor" }), 1);
      await request("POST", "/tickets", { name: "Ali", tickets: 3 }, 409);
      await money(1515);
    });

    await t.test("Change missing Hina does not create her", async () => {
      assert.equal((await request("PUT", "/tickets", { name: "Hina", tickets: 1 }, 404)).error, MISSING);
      assert.equal(await collection.countDocuments({ name: "Hina" }), 0);
      await money(1515);
    });

    await t.test("Remove Bilal; missing Remove Nida keeps Money 1111", async () => {
      assert.equal((await request("DELETE", "/tickets", { name: "Bilal" })).sum, 1111);
      assert.equal((await request("DELETE", "/tickets", { name: "Nida" }, 404)).error, MISSING);
      assert.equal(await collection.countDocuments({ name: "Bilal" }), 0);
      await money(1111);
    });

    await t.test("restart the actual API process without reseeding", async () => {
      await stop();
      await start();
      const book = await money(1111);
      assert.deepEqual(book.rows.map(({ name, tickets, money }) => ({ name, tickets, money })), [
        { name: "Raza", tickets: 2, money: 202 },
        { name: "Noor", tickets: 6, money: 606 },
        { name: "Ali", tickets: 3, money: 303 }
      ]);
      assert.equal((await request("GET", "/tickets/Bilal", undefined, 404)).error, MISSING);
    });

    await t.test("invalid JSON and unknown routes also include the roll", async () => {
      const malformed = await fetch(base + "/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
      assert.equal(malformed.status, 400);
      assert.equal((await malformed.json()).roll, ROLL);
      await request("GET", "/unknown", undefined, 404);
      await money(1111);
    });
  } finally {
    await stop();
    await db.dropDatabase();
    await client.close();
  }
});
