import type { Router } from "express";
import { related } from "../http";

export default function register(router: Router) {
  router.get("/posts/:postId/answers", related("answers", "list"));
  router.post("/posts/:postId/answers", related("answers", "add"));
  router.put("/answers/:answerId", related("answers", "edit", "answerId"));
  router.delete("/answers/:answerId", related("answers", "delete", "answerId"));
}
