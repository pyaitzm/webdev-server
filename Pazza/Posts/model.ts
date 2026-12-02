import mongoose from "mongoose";
import schema from "./schema";

const model = mongoose.model("PazzaPostModel", schema);

export default model;
