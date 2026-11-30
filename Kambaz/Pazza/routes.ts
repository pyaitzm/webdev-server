import type { Express } from "express";
import { Router } from "express";
import mongoose from "mongoose";
import folders from "./Folders/routes";
import answers from "./Answers/routes";
import discussions from "./Discussions/routes";
import replies from "./Replies/routes";
import { endpoint } from "./http";
import { changeBoard, viewBoard, BoardError } from "./board";
import { persistChanges } from "./storage";
import { removePostData } from "./cleanup";

export default function PazzaRoutes(app: Express) {
  const router = Router({ mergeParams: true });
  folders(router);
  answers(router);
  discussions(router);
  replies(router);
  // Existing member-b shell uses a course summary and snapshot-based post operations
  // until Member A connects the Posts API. Both paths read the same MongoDB data.
  router.get("/", endpoint(false, 200, async (_req, b, ctx) => viewBoard(b, ctx.course, ctx.users, ctx.actor)));
  for (const [method, path, action] of [
    ["post", "/board/posts", "add"], ["patch", "/board/posts/:id", "edit"],
    ["delete", "/board/posts/:id", "delete"], ["post", "/board/posts/:id/open", "open"],
  ] as const) {
    router[method](path, endpoint(true, 200, async (req, b, ctx, session) => {
      const input = req.body ?? {};
      const id = req.params.id ?? input._id;
      if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(id)) throw new BoardError(400, "Invalid record ID");
      if (input.revision !== b.revision - 1) throw new BoardError(409, "Course activity changed. Refresh and retry.");
      const before = structuredClone(b);
      changeBoard(b, "posts", action, id, input, ctx.actor, new Set(ctx.users.map(u => u._id)));
      if (action === "delete") {
        await removePostData(b._id, id, session);
        // The helper already persisted the cascade within this transaction.
        before.answers = b.answers;
        before.discussions = b.discussions;
        before.replies = b.replies;
      }
      await persistChanges(before, b, session);
      return viewBoard(b, ctx.course, ctx.users, ctx.actor);
    }));
  }
  app.use("/api/courses/:courseId/pazza", router);
  app.get("/api/pazza/health", async (_req, res) => {
    try { await mongoose.connection.db.command({ ping: 1 }); res.json({ status: "ok" }); }
    catch { res.status(503).json({ message: "Database unavailable" }); }
  });
}
