import { randomUUID } from "node:crypto";
import type { Request, RequestHandler } from "express";
import type { ClientSession } from "mongoose";
import Courses from "../Courses/model";
import Enrollments from "../Enrollments/model";
import Users from "../Users/model";
import { BoardError, changeBoard, viewBoard, type Board, type Resource } from "./board";
import { loadBoard, persistChanges, withCourse } from "./storage";
import type { PazzaUser } from "./types";

type Related = Exclude<Resource, "posts">;
export async function access(req: Request) {
  const courseId = String(req.params.courseId);
  const course = await Courses.findById(courseId).select("_id name").lean();
  if (!course) throw new BoardError(404, "Course unavailable");
  const members = await Enrollments.distinct("user", { course: courseId, status: { $ne: "DROPPED" } });
  const users = await Users.find({ _id: { $in: members } }).select("_id firstName lastName role").lean<PazzaUser[]>();
  const userId = req.session.currentUser?._id;
  const actor = users.find(u => u._id === userId) ?? null;
  if (userId && !actor) throw new BoardError(403, "Course enrollment required");
  return { course: { _id: courseId, name: course.name }, users, actor };
}

type Access = Awaited<ReturnType<typeof access>>;
export function endpoint(write: boolean, status: number, run: (req: Request, board: Board,
  context: Access, session: ClientSession) => Promise<unknown>): RequestHandler {
  return async (req, res, next) => {
    try {
      const context = await access(req);
      const id = context.course._id;
      const result = await withCourse(id, write, async session =>
        run(req, await loadBoard(id, session), context, session));
      res.status(status).set("Cache-Control", "private, no-store").json(result);
    } catch (e) {
      if (e instanceof BoardError) res.status(e.status).json({ message: e.message });
      else next(e);
    }
  };
}

export function related(resource: Related, action: "add" | "list" | "edit" | "delete",
  idParam?: string): RequestHandler {
  return endpoint(action !== "list", action === "add" ? 201 : 200, async (req, board, ctx, session) => {
    const postId = req.params.postId;
    const discussionId = req.params.discussionId;
    if (action === "list") {
      const view = viewBoard(board, ctx.course, ctx.users, ctx.actor);
      if (resource === "folders") return view.folders;
      if (resource === "replies") {
        if (!view.discussions.some(d => d._id === discussionId)) throw new BoardError(404, "Discussion unavailable");
        return view.replies.filter(r => r.discussionId === discussionId);
      }
      const post = view.posts.find(p => p._id === postId);
      if (!post) throw new BoardError(404, "Post unavailable");
      return view[resource].filter(item => item.postId === postId);
    }
    if (!ctx.actor) throw new BoardError(401, "Sign in to make changes");
    const body = req.body ?? {};
    const id = idParam ? String(req.params[idParam]) : randomUUID();
    const input: Record<string, unknown> = { postId, discussionId };
    if (resource === "folders") {
      input.name = body.name;
      if (action === "delete") {
        if (!Array.isArray(body.folderIds) || !body.folderIds.length) throw new BoardError(400, "Select at least one folder");
        input.ids = body.folderIds;
      }
    } else {
      input.content = body.content;
      if (resource === "replies" && action === "add") input.parentReplyId = body.parentReplyId;
      if (resource === "discussions" && action === "edit") {
        // Authorize through the parent before disclosing whether an update is valid.
        const current = viewBoard(board, ctx.course, ctx.users, ctx.actor).discussions.find(d => d._id === id);
        if (!current) throw new BoardError(404, "Discussion unavailable");
        if ("resolved" in body && typeof body.resolved !== "boolean") throw new BoardError(400, "Invalid resolved value");
        input.content = "content" in body ? body.content : current.content;
        input.resolved = "resolved" in body ? body.resolved : current.resolved;
      }
    }
    const before = structuredClone(board);
    changeBoard(board, resource, action, id, input, ctx.actor, new Set(ctx.users.map(u => u._id)));
    await persistChanges(before, board, session);
    return action === "delete" ? { success: true } : board[resource].find(item => item._id === id);
  });
}
