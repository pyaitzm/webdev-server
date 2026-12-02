import type { Router } from "express";
import { related } from "../http";

export default function register(router: Router) {
  router.get("/posts/:postId/discussions", related("discussions", "list"));
  router.post("/posts/:postId/discussions", related("discussions", "add"));
  router.put("/discussions/:discussionId", related("discussions", "edit", "discussionId"));
  router.delete("/discussions/:discussionId", related("discussions", "delete", "discussionId"));
}
