import type { Express, Request, Response } from "express";
import EnrollmentsDao from "./dao";
import UsersDao from "../Users/dao";
import CoursesDao from "../Courses/dao";

export default function EnrollmentRoutes(app: Express) {
  const dao = EnrollmentsDao();
  const users = UsersDao();
  const courses = CoursesDao();

  const changeEnrollment = async (
    req: Request<{ userId?: string; courseId: string }>,
    res: Response,
  ) => {
    const actor = await users.findUserById(req.session.currentUser?._id ?? "");

    if (!actor?._id) {
      res.sendStatus(401);
      return;
    }

    const userId =
      !req.params.userId || req.params.userId === "current"
        ? actor._id
        : req.params.userId;

    const { courseId } = req.params;

    if (userId !== actor._id && actor.role !== "FACULTY") {
      res.sendStatus(403);
      return;
    }

    if (
      !(await users.findUserById(userId)) ||
      !(await courses.findCourseById(courseId))
    ) {
      res.sendStatus(404);
      return;
    }

    if (req.method === "POST") {
      await dao.enrollUserInCourse(userId, courseId);
    } else {
      await dao.unenrollUserFromCourse(userId, courseId);
    }

    res.sendStatus(200);
  };

  app.post("/api/users/:userId/courses/:courseId", changeEnrollment);

  app.delete("/api/users/:userId/courses/:courseId", changeEnrollment);

  // Retain the previous URL contract.
  app.post("/api/users/current/courses/:courseId/enroll", changeEnrollment);

  app.delete("/api/users/current/courses/:courseId/enroll", changeEnrollment);
}
