import type { Express } from "express";
import { Router } from "express";
import mongoose from "mongoose";
import folders from "./Folders/routes";
import answers from "./Answers/routes";
import discussions from "./Discussions/routes";
import replies from "./Replies/routes";
import { endpoint } from "./http";
import { viewBoard } from "./board";

export default function PazzaRoutes(app: Express) {
  const router = Router({ mergeParams: true });
  folders(router);
  answers(router);
  discussions(router);
  replies(router);
  // Read-only course summary for the discussion/folder UI. Posts are owned by
  // Member A's /posts routes and the shared pazza_posts collection.
  router.get("/", endpoint(false, 200, async (_req, board, ctx) =>
    viewBoard(board, ctx.course, ctx.users, ctx.actor)));
  app.use("/api/courses/:courseId/pazza", router);
  app.get("/api/pazza/health", async (_req, res) => {
    try { await mongoose.connection.db.command({ ping: 1 }); res.json({ status: "ok" }); }
    catch { res.status(503).json({ message: "Database unavailable" }); }
  });
}
