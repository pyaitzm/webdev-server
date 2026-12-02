import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  BoardError,
  changeBoard,
  newBoard,
  viewBoard,
  type Resource,
} from "./board";
import type { PazzaUser } from "./types";

const student: PazzaUser = {
  _id: "s1",
  firstName: "Student",
  lastName: "One",
  role: "STUDENT",
};
const peer: PazzaUser = { ...student, _id: "s2" };
const faculty: PazzaUser = { ...student, _id: "f1", role: "FACULTY" };
const course = { _id: "course", name: "Course" };
function fixture() {
  const board = newBoard(course._id);
  const users = [student, peer, faculty];
  function write(
    resource: Resource,
    action: Parameters<typeof changeBoard>[2],
    id: string,
    data: Record<string, unknown>,
    actor: PazzaUser | null = student,
  ) {
    changeBoard(
      board,
      resource,
      action,
      id,
      data,
      actor,
      new Set(users.map((u) => u._id)),
    );
  }
  const post = {
    type: "QUESTION",
    audience: "SELECTED_USERS",
    folderIds: [board.folders[0]._id],
    recipientIds: [peer._id],
    summary: "Course question",
    details: "<p>Details</p>",
  };
  write("posts", "add", "private", post);
  return { board, users, write, post };
}
test("private posts and children respect the course audience; in-use folders are protected across audiences", () => {
  const { board, users, write } = fixture();
  write("answers", "add", "student-answer", {
    postId: "private",
    content: "<p>Answer</p>",
  });
  assert.equal(viewBoard(board, course, users, faculty).posts.length, 0);
  assert.equal(viewBoard(board, course, users, null).answers.length, 0);
  assert.equal(viewBoard(board, course, users, peer).answers.length, 1);
  assert.throws(
    () => write("folders", "delete", board.folders[0]._id, {}, faculty),
    (e: BoardError) => e.status === 409,
  );
  assert.throws(
    () => write("folders", "add", "new", { name: "New" }),
    (e: BoardError) => e.status === 403,
  );
  assert.throws(
    () => write("answers", "edit", "student-answer", { content: "Edit" }, peer),
    (e: BoardError) => e.status === 403,
  );
  assert.throws(
    () =>
      write(
        "answers",
        "add",
        "guest-answer",
        { postId: "private", content: "Text" },
        null,
      ),
    (e: BoardError) => e.status === 401,
  );
});
test("reply and post deletion remove descendants and retain unrelated content", () => {
  const { board, write, post } = fixture();
  write("posts", "add", "other", { ...post, audience: "ENTIRE_CLASS" });
  write(
    "answers",
    "add",
    "other-answer",
    { postId: "other", content: "Another answer" },
    faculty,
  );
  write("answers", "add", "answer", { postId: "private", content: "Answer" });
  write("discussions", "add", "thread", {
    postId: "private",
    content: "Thread",
  });
  for (const [id, parentReplyId] of [
    ["parent", null],
    ["child", "parent"],
    ["grandchild", "child"],
    ["sibling", null],
  ])
    write("replies", "add", id, {
      discussionId: "thread",
      parentReplyId,
      content: id,
    });
  write("replies", "delete", "parent", {});
  assert.deepEqual(
    board.replies.map((r) => r._id),
    ["sibling"],
  );
  write("posts", "delete", "private", {});
  assert.deepEqual(
    board.answers.map((a) => a._id),
    ["other-answer"],
  );
  assert.equal(board.discussions.length, 0);
  assert.equal(board.replies.length, 0);
});
