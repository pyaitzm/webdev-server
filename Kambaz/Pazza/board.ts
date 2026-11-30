import type {
  PazzaUser,
  PazzaAnswer,
  PazzaCourse,
  PazzaDiscussion,
  PazzaFolder,
  PazzaPost,
  PazzaReply,
} from "./types";

export interface Board {
  _id: string;
  revision: number;
  posts: PazzaPost[];
  folders: PazzaFolder[];
  answers: PazzaAnswer[];
  discussions: PazzaDiscussion[];
  replies: PazzaReply[];
}
export const resources = [
  "posts",
  "folders",
  "answers",
  "discussions",
  "replies",
] as const;
export type Resource = (typeof resources)[number];
export class BoardError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function requireValue(
  condition: unknown,
  status: number,
  message: string,
): asserts condition {
  if (!condition) throw new BoardError(status, message);
}
const instructor = (user: PazzaUser | null) =>
  !!user && ["FACULTY", "TA", "ADMIN"].includes(user.role);
const visible = (p: PazzaPost, u: PazzaUser | null) =>
  p.audience === "ENTIRE_CLASS" ||
  (!!u && (p.authorId === u._id || p.recipientIds.includes(u._id)));

export function newBoard(courseId: string): Board {
  const names = [
    "hw1",
    "hw2",
    "hw3",
    "hw4",
    "hw5",
    "hw6",
    "project",
    "exam",
    "logistics",
    "other",
    "office_hours",
  ];
  return {
    _id: courseId,
    revision: 0,
    posts: [],
    answers: [],
    discussions: [],
    replies: [],
    folders: names.map((name, i) => ({
      _id: `fixture-${courseId.toLowerCase()}-folder-${i + 1}`,
      courseId,
      name,
    })),
  };
}

export function viewBoard(
  b: Board,
  course: PazzaCourse,
  users: PazzaUser[],
  actor: PazzaUser | null,
) {
  const posts = b.posts.filter((p) => visible(p, actor));
  const ids = new Set(posts.map((p) => p._id));
  const discussions = b.discussions.filter((d) => ids.has(d.postId));
  const threads = new Set(discussions.map((d) => d._id));
  const answers = b.answers.filter((a) => ids.has(a.postId));
  const replies = b.replies.filter((r) => threads.has(r.discussionId));
  const authors = new Set(
    [...posts, ...answers, ...discussions, ...replies].map((x) => x.authorId),
  );
  return {
    course,
    users: actor ? users : users.filter((u) => authors.has(u._id)),
    enrolledStudentCount: users.filter((u) => u.role === "STUDENT").length,
    revision: b.revision,
    folders: b.folders,
    answers,
    discussions,
    replies,
    posts: posts.map((p) => ({
      ...p,
      readByUserIds: p.readByUserIds.filter((id) => id === actor?._id),
    })),
  };
}

const stringField = (value: unknown, max: number) => {
  requireValue(
    typeof value === "string" && value.trim().length && value.length <= max,
    400,
    "Invalid or empty text",
  );
  return value.trim();
};
function stringList(value: unknown): string[] {
  requireValue(
    Array.isArray(value) && value.every((x) => typeof x === "string"),
    400,
    "Expected a list of IDs",
  );
  return [...new Set<string>(value)];
}
type Input = Record<string, unknown>;
export function changeBoard(
  b: Board,
  resource: Resource,
  action: "add" | "edit" | "delete" | "open",
  id: string,
  input: Input,
  user: PazzaUser | null,
  members: Set<string>,
) {
  const postFor = (postId: unknown) => {
    const p = b.posts.find((p) => p._id === postId && visible(p, user));
    requireValue(p, 404, "Post unavailable");
    return p;
  };
  if (action === "open") {
    const p = postFor(id);
    p.viewCount++;
    if (user && !p.readByUserIds.includes(user._id))
      p.readByUserIds.push(user._id);
    return;
  }
  requireValue(user, 401, "Sign in to make changes");
  const original = b[resource].find((item) => item._id === id);
  if (action === "add")
    requireValue(!original, 409, "This record already exists");
  else if (!(resource === "folders" && action === "delete"))
    requireValue(original, 404, "Record unavailable");
  const now = new Date().toISOString();
  const base = {
    _id: id,
    courseId: b._id,
    authorId: user._id,
    createdAt: now,
    updatedAt: now,
  };
  function mayEdit(authorId: string) {
    requireValue(
      instructor(user) || user._id === authorId,
      403,
      "Only the author or an instructor may make this change",
    );
  }
  if (resource === "folders") {
    requireValue(instructor(user), 403, "Instructor access required");
    if (action === "delete") {
      const ids = stringList(input.ids ?? [id]);
      requireValue(
        ids.length && ids.every((key) => b.folders.some((f) => f._id === key)),
        404,
        "Folder unavailable",
      );
      requireValue(
        !b.posts.some((p) => p.folderIds.some((key) => ids.includes(key))),
        409,
        "A selected folder is in use. Move its posts before deleting it.",
      );
      b.folders = b.folders.filter((f) => !ids.includes(f._id));
    } else {
      const name = stringField(input.name, 100);
      if (action === "add") b.folders.push({ _id: id, courseId: b._id, name });
      else b.folders.find((f) => f._id === id)!.name = name;
    }
    return;
  }
  if (resource === "posts") {
    const old = action === "add" ? null : postFor(id);
    if (old) mayEdit(old.authorId);
    if (action === "delete") {
      const threads = new Set(
        b.discussions.filter((d) => d.postId === id).map((d) => d._id),
      );
      b.posts = b.posts.filter((p) => p._id !== id);
      b.answers = b.answers.filter((a) => a.postId !== id);
      b.discussions = b.discussions.filter((d) => d.postId !== id);
      b.replies = b.replies.filter((r) => !threads.has(r.discussionId));
      return;
    }
    const { type, audience } = input;
    requireValue(
      type === "QUESTION" || type === "NOTE",
      400,
      "Choose a post type",
    );
    requireValue(
      audience === "ENTIRE_CLASS" || audience === "SELECTED_USERS",
      400,
      "Choose an audience",
    );
    const folderIds = stringList(input.folderIds);
    requireValue(
      folderIds.length &&
        folderIds.every((key) => b.folders.some((f) => f._id === key)),
      400,
      "Choose a course folder",
    );
    const recipientIds =
      audience === "ENTIRE_CLASS" ? [] : stringList(input.recipientIds);
    requireValue(
      audience === "ENTIRE_CLASS" ||
        (recipientIds.length && recipientIds.every((id) => members.has(id))),
      400,
      "Choose course recipients",
    );
    const fields = {
      type,
      audience,
      folderIds,
      recipientIds,
      summary: stringField(input.summary, 100),
      details: stringField(input.details, 50000),
      updatedAt: now,
    };
    if (old) Object.assign(old, fields);
    else
      b.posts.push({
        ...base,
        ...fields,
        type,
        audience,
        viewCount: 1,
        readByUserIds: [user._id],
      });
    return;
  }
  if (resource === "answers") {
    const old = b.answers.find((a) => a._id === id);
    const post = postFor(old?.postId ?? input.postId);
    requireValue(post.type === "QUESTION", 400, "Only questions have answers");
    if (old) {
      mayEdit(old.authorId);
      requireValue(
        old.kind !== "INSTRUCTOR" || instructor(user),
        403,
        "Instructor access required",
      );
    }
    if (action === "delete") b.answers = b.answers.filter((a) => a._id !== id);
    else {
      const content = stringField(input.content, 50000);
      if (old) Object.assign(old, { content, updatedAt: now });
      else
        b.answers.push({
          ...base,
          postId: post._id,
          kind: instructor(user) ? "INSTRUCTOR" : "STUDENT",
          content,
        });
    }
    return;
  }
  if (resource === "discussions") {
    const old = b.discussions.find((d) => d._id === id);
    const post = postFor(old?.postId ?? input.postId);
    if (old) mayEdit(old.authorId);
    if (action === "delete") {
      b.discussions = b.discussions.filter((d) => d._id !== id);
      b.replies = b.replies.filter((r) => r.discussionId !== id);
    } else {
      const content = stringField(input.content, 10000);
      if (old)
        Object.assign(old, {
          content,
          resolved: input.resolved === true,
          updatedAt: now,
        });
      else
        b.discussions.push({
          ...base,
          postId: post._id,
          content,
          resolved: false,
        });
    }
    return;
  }
  const old = b.replies.find((r) => r._id === id);
  const thread = b.discussions.find(
    (d) => d._id === (old?.discussionId ?? input.discussionId),
  );
  requireValue(thread, 404, "Discussion unavailable");
  postFor(thread.postId);
  if (old) mayEdit(old.authorId);
  if (action === "delete") {
    const removed = new Set([id]);
    const pending = [id];
    while (pending.length) {
      const parent = pending.pop()!;
      for (const r of b.replies)
        if (r.parentReplyId === parent && !removed.has(r._id)) {
          removed.add(r._id);
          pending.push(r._id);
        }
    }
    b.replies = b.replies.filter((r) => !removed.has(r._id));
  } else {
    const content = stringField(input.content, 10000);
    const parent = old?.parentReplyId ?? input.parentReplyId ?? null;
    requireValue(
      parent === null ||
        (typeof parent === "string" &&
          b.replies.some(
            (r) => r._id === parent && r.discussionId === thread._id,
          )),
      400,
      "Parent reply unavailable",
    );
    if (old) Object.assign(old, { content, updatedAt: now });
    else
      b.replies.push({
        ...base,
        discussionId: thread._id,
        parentReplyId: parent as string | null,
        content,
      });
  }
}
