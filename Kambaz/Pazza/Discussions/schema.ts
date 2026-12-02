import { Schema } from "mongoose";
import type { PazzaDiscussion } from "../types";

const schema = new Schema<PazzaDiscussion>({
  _id: { type: String, required: true },
  courseId: { type: String, required: true },
  postId: { type: String, required: true },
  resolved: { type: Boolean, required: true },
  authorId: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
}, { collection: "pazzaDiscussions", versionKey: false });
schema.index({ courseId: 1, postId: 1 });
export default schema;
