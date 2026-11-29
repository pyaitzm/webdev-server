import type { Express } from "express";
import mongoose from "mongoose";
import TodoRoutes from "./Todos/routes";

export default function Lab6(app: Express) {
  app.get("/lab6/status", (req, res) => {
    res.json({
      connected: mongoose.connection.readyState === 1,
      database: mongoose.connection.name,
    });
  });

  TodoRoutes(app);
}
