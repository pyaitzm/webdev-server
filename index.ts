import "dotenv/config";
import session, { type SessionOptions } from "express-session";
import cors from "cors";
import express from "express";
import CourseRoutes from "./Kambaz/Courses/routes";
import UserRoutes from "./Kambaz/Users/routes";
import ModuleRoutes from "./Kambaz/Modules/routes";
import AssignmentRoutes from "./Kambaz/Assignments/routes";
import EnrollmentRoutes from "./Kambaz/Enrollments/routes";
import mongoose from "mongoose";
import PostRoutes from "./Pazza/Posts/routes";
import PazzaRoutes from "./Kambaz/Pazza/routes";
import Lab6 from "./Lab6";

const CONNECTION_STRING =
  process.env.DATABASE_CONNECTION_STRING || "mongodb://127.0.0.1:27017/kambaz";

await mongoose.connect(CONNECTION_STRING);

const app = express();

// Allow the normal client and the existing Playwright development/production ports.
// CLIENT_URL may contain a comma-separated list of explicit origins.
const clientOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim());

app.use(
  cors({
    credentials: true,
    origin: clientOrigins,
  }),
);

const sessionOptions: SessionOptions = {
  secret: process.env.SESSION_SECRET || "kambaz",
  resave: false,
  saveUninitialized: false,
};
if (process.env.SERVER_ENV !== "development") {
  sessionOptions.proxy = true;
  sessionOptions.cookie = {
    sameSite: "none",
    secure: true,
  };
}
app.use(session(sessionOptions));

app.use(express.json());

UserRoutes(app);
CourseRoutes(app);
EnrollmentRoutes(app);
ModuleRoutes(app);
AssignmentRoutes(app);
PostRoutes(app);
PazzaRoutes(app);
Lab6(app);

app.listen(process.env.PORT || 4000);
