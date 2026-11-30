import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { removePostData } from "./cleanup";
import Answers from "./Answers/model";
import Discussions from "./Discussions/model";
import Replies from "./Replies/model";
import Folders from "./Folders/model";
import { loadBoard, withCourse } from "./storage";

const uri = process.env.PAZZA_TEST_DB;
test("MongoDB cleanup is transactional, idempotent and limited to the selected course/post", { skip: !uri }, async () => {
  // The fixture launcher generates this URI for a new, loopback-only replica set.
  assert.match(uri!, /^mongodb:\/\/127\.0\.0\.1:\d+\/pazza_test(?:\?|$)/);
  await mongoose.connect(uri!);
  try {
    const courseId = "cleanup-" + randomUUID();
    const otherCourse = "cleanup-" + randomUUID();
    const postId = randomUUID();
    const otherPost = randomUUID();
    const stamp = new Date().toISOString();
    const placement = { courseId, postId, authorId: "actor", content: "sample", createdAt: stamp, updatedAt: stamp };
    const thread = randomUUID(), kept = randomUUID(), elsewhere = randomUUID();
    await Discussions.create([
      { ...placement, _id: thread, resolved: false }, { ...placement, postId: otherPost, _id: kept, resolved: false },
      { ...placement, courseId: otherCourse, _id: elsewhere, resolved: false },
    ]);
    const parent = randomUUID();
    await Replies.create([
      { ...placement, _id: parent, discussionId: thread, parentReplyId: null },
      { ...placement, _id: randomUUID(), discussionId: thread, parentReplyId: parent },
      { ...placement, _id: randomUUID(), discussionId: kept, parentReplyId: null },
    ]);
    await Answers.create([
      { ...placement, _id: randomUUID(), kind: "STUDENT" }, { ...placement, courseId: otherCourse, _id: randomUUID(), kind: "STUDENT" },
    ]);
    await assert.rejects(withCourse(courseId, true, async session => {
      await removePostData(courseId, postId, session);
      throw new Error("cancel simulated post deletion");
    }), /cancel simulated post deletion/);
    assert.equal(await Replies.countDocuments({ discussionId: thread }), 2);
    await removePostData(courseId, postId);
    await removePostData(courseId, postId);
    assert.equal(await Answers.countDocuments({ courseId, postId }), 0);
    assert.equal(await Discussions.countDocuments({ courseId, postId }), 0);
    assert.equal(await Replies.countDocuments({ discussionId: thread }), 0);
    assert.equal(await Replies.countDocuments({ discussionId: kept }), 1);
    assert.equal(await Discussions.countDocuments({ courseId: otherCourse, postId }), 1);
    assert.equal(await Answers.countDocuments({ courseId: otherCourse, postId }), 1);
    const initial = await Folders.find({ courseId });
    assert.equal(initial.length, 11);
    await Folders.deleteMany({ courseId });
    const reopened = await withCourse(courseId, false, session => loadBoard(courseId, session));
    assert.equal(reopened.folders.length, 0);
  } finally {
    await mongoose.disconnect();
  }
});
