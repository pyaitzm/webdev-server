import mongoose, { type ClientSession } from "mongoose";
import Answers from "./Answers/dao";
import Discussions from "./Discussions/dao";
import Folders from "./Folders/dao";
import Replies from "./Replies/dao";
import { newBoard, type Board } from "./board";
import type { PazzaPost } from "./types";

interface CourseState { _id: string; initialized?: boolean; revision: number }
const states = () => mongoose.connection.db.collection<CourseState>("pazzaCourseState");
const posts = () => mongoose.connection.db.collection<PazzaPost>("pazza_posts");

// Reads and folder-in-use checks see the same persisted posts as the post writer.
export async function loadBoard(courseId: string, session: ClientSession): Promise<Board> {
  const state = await states().findOne({ _id: courseId }, { session });
  return {
    _id: courseId, revision: state.revision,
    posts: await posts().find({ courseId }, { session }).toArray(),
    folders: await Folders.list(courseId, session),
    answers: await Answers.list(courseId, session),
    discussions: await Discussions.list(courseId, session),
    replies: await Replies.list(courseId, session),
  };
}

async function sync<T extends { _id: string; courseId: string }>(before: T[], after: T[],
  save: (record: T) => Promise<unknown>, remove: (ids: string[]) => Promise<unknown>) {
  const old = new Map(before.map(item => [item._id, item]));
  for (const record of after) {
    if (JSON.stringify(record) !== JSON.stringify(old.get(record._id))) await save(record);
    old.delete(record._id);
  }
  if (old.size) await remove([...old.keys()]);
}

export async function persistChanges(before: Board, after: Board, session: ClientSession) {
  const courseId = after._id;
  await sync(before.posts, after.posts, post => posts().replaceOne({ courseId, _id: post._id },
    post, { upsert: true, session }), ids => posts().deleteMany({ courseId, _id: { $in: ids } }, { session }));
  await sync(before.folders, after.folders, r => Folders.save(r, session), ids => Folders.remove(courseId, ids, session));
  await sync(before.answers, after.answers, r => Answers.save(r, session), ids => Answers.remove(courseId, ids, session));
  await sync(before.discussions, after.discussions, r => Discussions.save(r, session), ids => Discussions.remove(courseId, ids, session));
  await sync(before.replies, after.replies, r => Replies.save(r, session), ids => Replies.remove(courseId, ids, session));
}

async function initialize(courseId: string) {
  const current = await states().findOne({ _id: courseId });
  if (current?.initialized) return;
  if (!current) {
    try { await states().insertOne({ _id: courseId, revision: 0 }); }
    catch (error) { if (error?.code !== 11000) throw error; }
  }
  await mongoose.connection.transaction(async session => {
    const claimed = await states().updateOne({ _id: courseId, initialized: { $ne: true } },
      { $set: { initialized: true } }, { session });
    if (!claimed.modifiedCount) return;
    // Import the previous single-document format once. Deleted default folders stay deleted.
    const legacy = await mongoose.connection.db.collection<Board>("pazzaBoards")
      .findOne({ _id: courseId }, { session });
    const before = await loadBoard(courseId, session);
    if (legacy) {
      const missing = <T extends { _id: string }>(existing: T[], source: T[]) => {
        const ids = new Set(existing.map(r => r._id));
        return [...existing, ...source.filter(r => !ids.has(r._id))];
      };
      await persistChanges(before, { ...before, posts: missing(before.posts, legacy.posts),
        folders: missing(before.folders, legacy.folders), answers: missing(before.answers, legacy.answers),
        discussions: missing(before.discussions, legacy.discussions), replies: missing(before.replies, legacy.replies) }, session);
    } else if (!before.folders.length) {
      await persistChanges(before, { ...before, folders: newBoard(courseId).folders }, session);
    }
  });
}

// Writers for a course share a revision lock, so a parent deletion cannot race child creation.
export async function withCourse<T>(courseId: string, write: boolean,
  operation: (session: ClientSession) => Promise<T>): Promise<T> {
  await initialize(courseId);
  return mongoose.connection.transaction(async session => {
    if (write) await states().updateOne({ _id: courseId }, { $inc: { revision: 1 } }, { session });
    return operation(session);
  }, { readConcern: { level: "snapshot" } });
}
