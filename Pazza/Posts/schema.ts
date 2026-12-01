import mongoose from "mongoose";

/** Persist the fields in the client's existing PazzaPost interface. */
const schema = new mongoose.Schema(
  {
    _id: String,
    courseId: { type: String, required: true },
    authorId: { type: String, required: true },
    type: { type: String, enum: ["QUESTION", "NOTE"], required: true },
    audience: {
      type: String,
      enum: ["ENTIRE_CLASS", "SELECTED_USERS"],
      required: true,
    },
    recipientIds: { type: [String], default: [] },
    folderIds: { type: [String], required: true },
    summary: { type: String, required: true, maxlength: 100 },
    details: { type: String, required: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    viewCount: { type: Number, default: 0, min: 0 },
    readByUserIds: { type: [String], default: [] },
  },
  { collection: "pazza_posts" },
);

export default schema;
