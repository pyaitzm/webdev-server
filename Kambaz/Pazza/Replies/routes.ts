import type { Router } from "express";
import { related } from "../http";

export default function register(router: Router) {
  router.get("/discussions/:discussionId/replies", related("replies", "list"));
  router.post("/discussions/:discussionId/replies", related("replies", "add"));
  router.put("/replies/:replyId", related("replies", "edit", "replyId"));
  router.delete("/replies/:replyId", related("replies", "delete", "replyId"));
}
