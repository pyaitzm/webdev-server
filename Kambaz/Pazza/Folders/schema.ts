import { Schema } from "mongoose";
import type { PazzaFolder } from "../types";

const schema = new Schema<PazzaFolder>({
  _id: { type: String, required: true },
  courseId: { type: String, required: true },
  name: { type: String, required: true },
}, { collection: "pazzaFolders", versionKey: false });
schema.index({ courseId: 1 });
export default schema;
