import type { Express, Request, Response } from "express";
import CoursesDao from "../../Kambaz/Courses/dao";
import EnrollmentModel from "../../Kambaz/Enrollments/model";
import UsersDao from "../../Kambaz/Users/dao";
import PostsDao, { type PostUpdates } from "./dao";
import FolderModel from "../../Kambaz/Pazza/Folders/model";
import { removePostData } from "../../Kambaz/Pazza/cleanup";
import { withCourse } from "../../Kambaz/Pazza/storage";

const base = "/api/courses/:courseId/pazza/posts";
type Params = { courseId: string; postId: string };

type Draft = PostUpdates;

function normalizeSummary(value: string) {
  return value
    .replace(/&(?:amp;)?(?:nbsp|npsb);|&#(?:160|x[aA]0);|\u00a0/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readableDetails(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp;)?(?:nbsp|npsb);|&#(?:160|x[aA]0);|\u00a0/gi, " ")
    .trim();
}

function isIdArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((id) => typeof id === "string" && id.trim().length > 0)
  );
}

function parseDraft(body: unknown): { draft?: Draft; error?: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Provide a post body" };
  }
  const input = body as Record<string, unknown>;
  if (input.type !== "QUESTION" && input.type !== "NOTE")
    return { error: "Invalid post type" };
  if (
    input.audience !== "ENTIRE_CLASS" &&
    input.audience !== "SELECTED_USERS"
  ) {
    return { error: "Invalid post audience" };
  }
  if (typeof input.summary !== "string")
    return { error: "Summary is required" };
  const summary = normalizeSummary(input.summary);
  if (!summary || summary.length > 100)
    return { error: "Summary must contain 1–100 characters" };
  if (typeof input.details !== "string" || !readableDetails(input.details)) {
    return { error: "Post details are required" };
  }
  if (!isIdArray(input.folderIds) || input.folderIds.length === 0) {
    return { error: "Select at least one folder" };
  }
  if (!isIdArray(input.recipientIds)) return { error: "Invalid recipients" };
  const recipientIds = [...new Set(input.recipientIds)];
  if (input.audience === "SELECTED_USERS" && recipientIds.length === 0) {
    return { error: "Select at least one recipient" };
  }
  return {
    draft: {
      type: input.type,
      audience: input.audience,
      summary,
      details: input.details,
      folderIds: [...new Set(input.folderIds)],
      recipientIds: input.audience === "ENTIRE_CLASS" ? [] : recipientIds,
    },
  };
}

/** POST/PUT bodies contain editable fields only. Identity and activity come from the server. */
export default function PostRoutes(app: Express) {
  const posts = PostsDao();
  const users = UsersDao();
  const courses = CoursesDao();

  async function viewer(req: Request) {
    const userId = req.session.currentUser?._id;
    return userId ? users.findUserById(userId) : null;
  }

  async function isEnrolled(courseId: string, userId: string) {
    return (
      (await EnrollmentModel.exists({ course: courseId, user: userId })) !==
      null
    );
  }

  // Guests may browse public posts. Signed-in users follow Kambaz course access.
  async function canAccessCourse(courseId: string, userId?: string) {
    return !userId || isEnrolled(courseId, userId);
  }

  async function requireCourseAccess(
    courseId: string,
    userId: string,
    res: Response,
  ) {
    if (await isEnrolled(courseId, userId)) return true;
    res.status(403).json({ message: "Not enrolled in this course" });
    return false;
  }

  function isInstructor(role: string | undefined) {
    return role === "FACULTY" || role === "TA" || role === "ADMIN";
  }

  function canView(
    post: { audience: string; authorId: string; recipientIds: string[] },
    userId?: string,
  ) {
    return (
      post.audience === "ENTIRE_CLASS" ||
      Boolean(
        userId &&
        (post.authorId === userId || post.recipientIds.includes(userId)),
      )
    );
  }

  async function courseExists(courseId: string, res: Response) {
    if (await courses.findCourseById(courseId)) return true;
    res.status(404).json({ message: "Course not found" });
    return false;
  }

  async function validateRecipients(
    courseId: string,
    draft: Draft,
    res: Response,
  ) {
    if (draft.audience === "ENTIRE_CLASS") return true;
    // The enrollment model stores user IDs as strings; no populate or type assertions needed.
    const courseEnrollments = await EnrollmentModel.find({ course: courseId })
      .select("user")
      .lean();
    const enrolledIds = new Set(courseEnrollments.map((entry) => entry.user));
    if (draft.recipientIds.some((id) => !enrolledIds.has(id))) {
      res
        .status(400)
        .json({ message: "Recipients must be enrolled in the course" });
      return false;
    }
    return true;
  }

  async function validateFolders(courseId: string, draft: Draft, res: Response) {
    const count = await FolderModel.countDocuments({
      courseId,
      _id: { $in: draft.folderIds },
    });
    if (count !== draft.folderIds.length) {
      res.status(400).json({ message: "Select folders belonging to this course" });
      return false;
    }
    return true;
  }

  app.get(base, async (req: Request<Params>, res: Response) => {
    const { courseId } = req.params;
    if (!(await courseExists(courseId, res))) return;
    const user = await viewer(req);
    if (!(await canAccessCourse(courseId, user?._id))) {
      res.status(403).json({ message: "Not enrolled in this course" });
      return;
    }
    // Keep the preexisting signed-out, entire-class post browsing behavior.
    const all = await posts.findPostsForCourse(courseId);
    const visible = all.filter((post) => canView(post, user?._id));
    res.json(visible);
  });

  app.get(`${base}/:postId`, async (req: Request<Params>, res: Response) => {
    const { courseId, postId } = req.params;
    if (!(await courseExists(courseId, res))) return;
    const user = await viewer(req);
    if (!(await canAccessCourse(courseId, user?._id))) {
      res.status(403).json({ message: "Not enrolled in this course" });
      return;
    }
    const post = await posts.findPostById(courseId, postId);
    if (!post || !canView(post, user?._id)) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    res.json(post);
  });

  // Called by the client only when a user intentionally opens a post.
  // A normal GET does not count as a view.
  app.post(
    `${base}/:postId/open`,
    async (req: Request<Params>, res: Response) => {
      const { courseId, postId } = req.params;
      if (!(await courseExists(courseId, res))) return;
      const user = await viewer(req);
      if (!(await canAccessCourse(courseId, user?._id))) {
        res.status(403).json({ message: "Not enrolled in this course" });
        return;
      }
      const post = await posts.findPostById(courseId, postId);
      if (!post || !canView(post, user?._id)) {
        res.status(404).json({ message: "Post not found" });
        return;
      }
      const opened = await posts.openPost(courseId, postId, user?._id);
      if (!opened) {
        res.status(404).json({ message: "Post not found" });
        return;
      }
      res.json(opened);
    },
  );

  app.post(base, async (req: Request<Params>, res: Response) => {
    const { courseId } = req.params;
    if (!(await courseExists(courseId, res))) return;
    const user = await viewer(req);
    if (!user) {
      res.status(401).json({ message: "Sign in to create a post" });
      return;
    }
    if (!(await requireCourseAccess(courseId, user._id, res))) return;
    const { draft, error } = parseDraft(req.body);
    if (!draft) {
      res.status(400).json({ message: error });
      return;
    }
    if (!(await validateRecipients(courseId, draft, res))) return;
    if (!(await validateFolders(courseId, draft, res))) return;
    // Folder existence is checked with Member B's persisted folder DAO at integration.
    const post = await posts.createPost({
      ...draft,
      courseId,
      authorId: user._id,
    });
    res.status(201).json(post);
  });

  app.put(`${base}/:postId`, async (req: Request<Params>, res: Response) => {
    const { courseId, postId } = req.params;
    const user = await viewer(req);
    if (!user) {
      res.status(401).json({ message: "Sign in to edit a post" });
      return;
    }
    if (!(await requireCourseAccess(courseId, user._id, res))) return;
    const post = await posts.findPostById(courseId, postId);
    if (!post || !canView(post, user._id)) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    if (post.authorId !== user._id && !isInstructor(user.role)) {
      res.status(403).json({ message: "Not permitted to edit this post" });
      return;
    }
    const { draft, error } = parseDraft(req.body);
    if (!draft) {
      res.status(400).json({ message: error });
      return;
    }
    if (!(await validateRecipients(courseId, draft, res))) return;
    if (!(await validateFolders(courseId, draft, res))) return;
    const updated = await posts.updatePost(courseId, postId, draft);
    if (!updated) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    res.json(updated);
  });

  app.delete(`${base}/:postId`, async (req: Request<Params>, res: Response) => {
    const { courseId, postId } = req.params;
    const user = await viewer(req);
    if (!user) {
      res.status(401).json({ message: "Sign in to delete a post" });
      return;
    }
    if (!(await requireCourseAccess(courseId, user._id, res))) return;
    const post = await posts.findPostById(courseId, postId);
    if (!post || !canView(post, user._id)) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    if (post.authorId !== user._id && !isInstructor(user.role)) {
      res.status(403).json({ message: "Not permitted to delete this post" });
      return;
    }
    // Delete the post and its related data in one MongoDB transaction.
    // A failed cleanup rolls back the post deletion rather than leaving orphans.
    const deleted = await withCourse(courseId, true, async (session) => {
      const result = await posts.deletePost(courseId, postId, session);
      if (!result) return false;
      await removePostData(courseId, postId, session);
      return true;
    });
    if (!deleted) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    res.json({ success: true });
  });
}
