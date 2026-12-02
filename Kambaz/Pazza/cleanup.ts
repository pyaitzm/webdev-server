import type { ClientSession } from "mongoose";
import Answers from "./Answers/model";
import Discussions from "./Discussions/model";
import Replies from "./Replies/model";
import { withCourse } from "./storage";

/** Call inside the same course write transaction as the authorized post deletion.
 * The two-argument form is also safe to retry after a completed post deletion. */
export async function removePostData(courseId: string, postId: string, session?: ClientSession): Promise<void> {
  if (!session) return withCourse(courseId, true, s => removePostData(courseId, postId, s));
  const threads = await Discussions.distinct("_id", { courseId, postId }).session(session);
  await Replies.deleteMany({ courseId, discussionId: { $in: threads } }, { session });
  await Discussions.deleteMany({ courseId, postId }, { session });
  await Answers.deleteMany({ courseId, postId }, { session });
}
