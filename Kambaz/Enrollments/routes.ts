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
    let userId = req.params.userId;
    const { courseId } = req.params;

    if (!userId || userId === "current") {
      const currentUser = req.session.currentUser;

      if (!currentUser || !(await users.findUserById(currentUser._id))) {
        res.sendStatus(401);
        return;
      }

      userId = currentUser._id;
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
