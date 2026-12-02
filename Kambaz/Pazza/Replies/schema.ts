import { Schema } from "mongoose";
import type { PazzaReply } from "../types";

const schema = new Schema<PazzaReply>({
  _id: { type: String, required: true },
  courseId: { type: String, required: true },
  discussionId: { type: String, required: true },
  parentReplyId: { type: String, default: null },
  authorId: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
}, { collection: "pazzaReplies", versionKey: false });
schema.index({ courseId: 1, discussionId: 1 });
export default schema;
