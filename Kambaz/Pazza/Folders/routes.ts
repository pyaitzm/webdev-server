import type { Router } from "express";
import { related } from "../http";

export default function register(router: Router) {
  router.get("/folders", related("folders", "list"));
  router.post("/folders", related("folders", "add"));
  router.put("/folders/:folderId", related("folders", "edit", "folderId"));
  router.post("/folders/delete", related("folders", "delete"));
}
