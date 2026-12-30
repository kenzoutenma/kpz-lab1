const express = require("express");
const os = require("os");

const app = express();
const PORT = 5151;

app.get("/", (req, res) => {
  res.json({ token: process.env.KPZ_DELTA, hostname: os.hostname(), sand: false });
});

app.listen(PORT, () => console.log(`listening on ${PORT}`));
