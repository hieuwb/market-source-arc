const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env"), quiet: true });
require("dotenv").config({ path: path.resolve(__dirname, "..", "..", ".env"), quiet: true });

const express = require("express");

const app = express();

app.get("/health", (_request, response) => {
  response.json({ ok: true, service: "market-source-arc-backend" });
});

app.get("/", (_request, response) => {
  response.json({
    name: "market-source-arc-backend",
    purpose: "Contract tooling and health endpoint. File listings are inline on-chain data URIs.",
  });
});

module.exports = app;
