import { Schema } from "mongoose";
import type { PazzaAnswer } from "../types";

const schema = new Schema<PazzaAnswer>({
  _id: { type: String, required: true },
  courseId: { type: String, required: true },
  postId: { type: String, required: true },
  kind: { type: String, enum: ["STUDENT", "INSTRUCTOR"], required: true },
  authorId: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
}, { collection: "pazzaAnswers", versionKey: false });
schema.index({ courseId: 1, postId: 1 });
export default schema;
