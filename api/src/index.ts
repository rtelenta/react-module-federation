import express from "express";
import cors from "cors";
import { products } from "./data";
import type { CheckoutResponse } from "./types";

const PORT = 4004;

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json());

app.get("/api/products", (_req, res) => {
  res.json(products);
});

app.post("/api/checkout", (_req, res) => {
  setTimeout(() => {
    const body: CheckoutResponse = {
      orderId: crypto.randomUUID(),
      status: "confirmed",
    };
    res.json(body);
  }, 500);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`api listening on http://localhost:${PORT}`);
});
