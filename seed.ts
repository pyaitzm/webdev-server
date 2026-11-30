import "dotenv/config";
import mongoose from "mongoose";
import database from "./Kambaz/Database";
import Courses from "./Kambaz/Courses/model";
import Modules from "./Kambaz/Modules/model";
import Assignments from "./Kambaz/Assignments/model";
import Users from "./Kambaz/Users/model";
import Enrollments from "./Kambaz/Enrollments/model";

// Optional one-time seed for a new, empty project database.
// Existing records are never overwritten, so running twice is safe.
const connectionString =
  process.env.DATABASE_CONNECTION_STRING || "mongodb://127.0.0.1:27017/kambaz";

await mongoose.connect(connectionString);
try {
  for (const course of database.courses) {
    await Courses.updateOne({ _id: course._id }, { $setOnInsert: course }, { upsert: true });
  }
  for (const module of database.modules) {
    await Modules.updateOne({ _id: module._id }, { $setOnInsert: module }, { upsert: true });
  }
  for (const assignment of database.assignments) {
    await Assignments.updateOne({ _id: assignment._id }, { $setOnInsert: assignment }, { upsert: true });
  }
  for (const user of database.users) {
    await Users.updateOne({ _id: user._id }, { $setOnInsert: user }, { upsert: true });
  }
  for (const enrollment of database.enrollments) {
    await Enrollments.updateOne({ _id: enrollment._id }, { $setOnInsert: enrollment }, { upsert: true });
  }
  console.log("Kambaz sample records are available in MongoDB.");
} finally {
  await mongoose.disconnect();
}
