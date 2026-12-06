import { useEffect, useState } from "react";

const URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:3000/tickets";

export default function Shop() {
  const [book, setBook] = useState(null);
  const [name, setName] = useState("");
  const [count, setCount] = useState("");
  const [note, setNote] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function loadBook() {
    setBusy(true);
    try {
      const response = await fetch(URL);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setBook(data);
      setIsError(false);
      setNote("");
    } catch (error) {
      setIsError(true);
      setNote(error.message === "Failed to fetch" ? "Cannot reach the server on port 3000. Start the server and try again." : error.message);
    } finally { setBusy(false); }
  }

  useEffect(() => { loadBook(); }, []);

  async function send(method) {
    const customer = name.trim();
    if (!customer) { setNote("Type a name."); setIsError(true); return; }
    setBusy(true);
    try {
      const text = count.trim();
      const tickets = /^[0-9]+$/.test(text) ? Number(text) : text;
      const body = { name: customer };
      if (method === "POST" || method === "PUT") body.tickets = tickets;
      const response = await fetch(method === "GET" ? `${URL}/${encodeURIComponent(customer)}` : URL,
        method === "GET" ? {} : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The request failed.");
      if (method === "GET") {
        setNote(`${data.name}: ${data.tickets} ${data.tickets === 1 ? "ticket" : "tickets"}, money ${data.money}.`);
      } else {
        setBook(data);
        setNote(method === "DELETE" ? `${customer} removed from the book.` : method === "POST" ? `${customer} added to the book.` : `${customer}'s tickets changed to ${tickets}.`);
        setName("");
        setCount("");
      }
      setIsError(false);
    } catch (error) {
      setIsError(true);
      setNote(error.message === "Failed to fetch" ? "Cannot reach the server on port 3000. Start the server and try again." : error.message);
    } finally { setBusy(false); }
  }

  return (
    <main>
      <header>
        <p className="eyebrow">LAB 12 · SYED AQIB · ROLL 247251</p>
        <h1>The ticket window</h1>
        <p className="subtitle">The window's book. Every ticket is 101.</p>
      </header>

      <section className="book" aria-labelledby="book-title">
        <div className="section-head"><h2 id="book-title">Customer book</h2><span>Ticket price 101</span></div>
        {book ? <>
          <table>
            <thead><tr><th scope="col">Name</th><th scope="col">Tickets</th><th scope="col">Money</th></tr></thead>
            <tbody>{book.rows.map((row) => <tr key={row._id}><th scope="row">{row.name}</th><td>{row.tickets}</td><td>{row.money}</td></tr>)}</tbody>
          </table>
          {book.rows.length === 0 && <p className="empty">The book is empty. Run the seed once to start the morning book.</p>}
          <div className="total"><p>Money {book.sum}</p><span>{book.rows.reduce((sum, row) => sum + row.tickets, 0)} tickets in the book</span></div>
        </> : <p className="loading">{isError ? "The book is unavailable." : "Loading the book…"}</p>}
      </section>

      <section className="controls" aria-labelledby="manage-title">
        <h2 id="manage-title">Manage a customer</h2>
        <form onSubmit={(event) => { event.preventDefault(); send("GET"); }}>
          <div className="fields">
            <label>Customer name<input name="customer" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Noor" autoComplete="off" /></label>
            <label>Tickets<input name="tickets" value={count} onChange={(event) => setCount(event.target.value)} placeholder="e.g. 6" inputMode="numeric" autoComplete="off" /></label>
          </div>
          <p className="hint">Get and Remove use the name. Add and Change also use the ticket count.</p>
          <div className="actions">
            <button type="submit" disabled={busy || !book}>Get</button>
            <button type="button" className="primary" onClick={() => send("POST")} disabled={busy || !book}>Add</button>
            <button type="button" onClick={() => send("PUT")} disabled={busy || !book}>Change</button>
            <button type="button" className="remove" onClick={() => send("DELETE")} disabled={busy || !book}>Remove</button>
          </div>
        </form>
        <p className={`note ${isError ? "error" : ""}`} role="status" aria-live="polite">{busy ? "Please wait…" : note || "Ready to get, add, change or remove a customer."}</p>
        {!book && isError && <button onClick={loadBook} disabled={busy}>Try again</button>}
      </section>
      <footer>Fullstack Web Development Lab <span>React 5173 · Express 3000</span></footer>
    </main>
  );
}
