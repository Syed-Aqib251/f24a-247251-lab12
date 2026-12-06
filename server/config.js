// Last digit 1 gives project 1, green, and a ticket price of 100 + 1.
module.exports = {
  ROLL: "247251",
  PRICE: 101,
  DB: process.env.MONGO_DB || "ticketwindow",
  COLLECTION: "tickets",
  URI: process.env.MONGO_URI || "mongodb://127.0.0.1:27017",
  PORT: Number(process.env.PORT || 3000),
  MISSING: "That name is not at the window."
};
