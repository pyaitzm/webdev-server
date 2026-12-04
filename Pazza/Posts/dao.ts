import { v4 as uuidv4 } from "uuid";
import model from "./model";
import type { ClientSession } from "mongoose";

/** Fields the server must determine before creating a post. */
export type NewPost = {
  courseId: string;
  authorId: string;
  type: "QUESTION" | "NOTE";
  audience: "ENTIRE_CLASS" | "SELECTED_USERS";
  recipientIds: string[];
  folderIds: string[];
  summary: string;
  details: string;
};

/** Only these fields can be changed through ordinary post editing. */
export type PostUpdates = Pick<
  NewPost,
  "type" | "audience" | "recipientIds" | "folderIds" | "summary" | "details"
>;

export default function PostsDao() {
  function findPostsForCourse(courseId: string) {
    return model.find({ courseId }).sort({ createdAt: -1 });
  }

  function findPostById(courseId: string, postId: string) {
    return model.findOne({ _id: postId, courseId });
  }

  function createPost(post: NewPost) {
    const timestamp = new Date().toISOString();
    return model.create({
      ...post,
      _id: uuidv4(),
      createdAt: timestamp,
      updatedAt: timestamp,
      viewCount: 0,
      readByUserIds: [post.authorId],
    });
  }

  function updatePost(
    courseId: string,
    postId: string,
    updates: Partial<PostUpdates>,
  ) {
    // Explicitly select editable fields so ownership and activity are preserved.
    const editable: (keyof PostUpdates)[] = [
      "type",
      "audience",
      "recipientIds",
      "folderIds",
      "summary",
      "details",
    ];
    const changes: Partial<PostUpdates> = {};
    for (const key of editable) {
      if (updates[key] !== undefined) {
        // Every editable value retains its declared type.
        Object.assign(changes, { [key]: updates[key] });
      }
    }

    return model.findOneAndUpdate(
      { _id: postId, courseId },
      { $set: { ...changes, updatedAt: new Date().toISOString() } },
      { returnDocument: "after", runValidators: true },
    );
  }

  /** Record one intentional opening. A user is marked read at most once. */
  function openPost(courseId: string, postId: string, userId?: string) {
    return model.findOneAndUpdate(
      { _id: postId, courseId },
      {
        $inc: { viewCount: 1 },
        ...(userId ? { $addToSet: { readByUserIds: userId } } : {}),
      },
      { returnDocument: "after" },
    );
  }

  function deletePost(courseId: string, postId: string, session?: ClientSession) {
    // The Stage 4 route will coordinate deletion of related records.
    return model.findOneAndDelete({ _id: postId, courseId }, { session });
  }

  return {
    findPostsForCourse,
    findPostById,
    createPost,
    updatePost,
    openPost,
    deletePost,
  };
}
