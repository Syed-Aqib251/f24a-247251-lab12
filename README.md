# The ticket window

Lab 12 — Insert, edit, delete, and the Next.js API  
Syed Aqib, roll 247251, BSCS-F24-A  
Repository: https://github.com/Syed-Aqib251/f24a-247251-lab12

The last digit is 1, so 1 % 3 = 1: The ticket window. Each ticket costs 101
(100 + 1), and the Money line is green. This submission implements headings
01–06 with separate `server` and `react` folders as specified on Lab 12 Home.
Heading 07 is identified there as a later laboratory.

## Run

Requires Node.js 22.12+ and MongoDB running at `mongodb://127.0.0.1:27017`.
MongoDB stores the book in database `ticketwindow`, collection `tickets`.

In a terminal in `server`:

```powershell
npm ci
npm run seed
npm start
```

Seed once for the morning book. Running the seed again deliberately resets it.
Server startup never seeds. Keep Express running on port 3000.

In a second terminal in `react`:

```powershell
npm ci
npm run client
```

Open http://127.0.0.1:5173. The API is http://127.0.0.1:3000/tickets.
`MONGO_URI`, `MONGO_DB` and `PORT` optionally override backend defaults.
`VITE_API_URL` optionally overrides the frontend API URL.

## Required sequence

| Action | Result | Money |
| --- | --- | ---: |
| Seed Raza 2, Noor 1, Bilal 4 | 7 tickets | 707 |
| Get Noor | 1 ticket, money 101 | 707 |
| Add Ali with 3 tickets | 10 tickets | 1010 |
| Change Noor to 6 tickets | One Noor document, 15 tickets | 1515 |
| Change Hina to 1 ticket | 404, That name is not at the window. | 1515 |
| Remove Bilal | 11 tickets | 1111 |
| Remove Nida | 404, That name is not at the window. | 1111 |
| Restart Express without seeding; reload React | Noor 6, Bilal absent | 1111 |

All four buttons use the form. Get and Remove need only the name; Add and
Change also need a positive whole-number ticket count. Errors leave the book
unchanged. Empty names and invalid counts return 400. Adding a duplicate name
returns 409. A unique name index prevents duplicate customer documents.

## API

Every JSON response includes `roll: "247251"`, including errors.

| Method | Path | Body | Success |
| --- | --- | --- | --- |
| GET | `/` | None | 200, title, port, price, roll |
| GET | `/tickets` | None | 200, `{ roll, rows, sum }` |
| GET | `/tickets/:name` | None | 200, one customer and roll |
| POST | `/tickets` | `{ "name": "Ali", "tickets": 3 }` | 201, updated book |
| PUT | `/tickets` | `{ "name": "Noor", "tickets": 6 }` | 200, updated book |
| DELETE | `/tickets` | `{ "name": "Bilal" }` | 200, updated book |

The backend uses `find`, `findOne`, `insertOne`, `updateOne` with `$set`, and
`deleteOne`. Change has no upsert, so a missing name is never inserted.

## Verification

With MongoDB running, execute `npm test` in `server`. Tests use a separate
temporary database and leave the project book alone. Execute `npm run build`
in `react` to check the production build.

The report contains one browser screenshot after Bilal's removal and a server
restart. The final book is Raza 2 (202), Noor 6 (606), and Ali 3 (303): Money 1111.

The submission ZIP contains this folder and `report.docx`. Dependency folders,
Git metadata, build output, database files, and tools are excluded.
