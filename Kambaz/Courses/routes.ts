import type { Express, Request, Response, RequestHandler } from "express";
import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import UsersDao from "../Users/dao";

export default function CourseRoutes(app: Express) {
  const dao = CoursesDao();
  const enrollmentsDao = EnrollmentsDao();
  const usersDao = UsersDao();

  const findAllCourses = async (req: Request, res: Response) => {
    res.json(await dao.findAllCourses());
  };

  const findCourseById = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const course = await dao.findCourseById(req.params.courseId);

    if (!course) {
      res.sendStatus(404);
      return;
    }

    res.json(course);
  };

  const findCoursesForEnrolledUser = async (
    req: Request<{ userId: string }>,
    res: Response,
  ) => {
    let { userId } = req.params;

    if (userId === "current") {
      const currentUser = req.session.currentUser;

      if (!currentUser || !(await usersDao.findUserById(currentUser._id))) {
        res.sendStatus(401);
        return;
      }

      userId = currentUser._id;
    }

    const courses = await enrollmentsDao.findCoursesForUser(userId);

    res.json(courses);
  };

  const requireInstructor: RequestHandler = async (req, res, next) => {
    const actor = await usersDao.findUserById(
      req.session.currentUser?._id ?? "",
    );
    if (!actor) return void res.sendStatus(401);
    if (!["FACULTY", "ADMIN"].includes(actor.role))
      return void res.sendStatus(403);
    next();
  };

  const createCourse = async (req: Request, res: Response) => {
    const newCourse = await dao.createCourse(req.body);
    await enrollmentsDao.enrollUserInCourse(
      req.session.currentUser!._id,
      newCourse._id!,
    );
    res.json(newCourse);
  };

  const deleteCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const { courseId } = req.params;

    await enrollmentsDao.unenrollAllUsersFromCourse(courseId);

    const status = await dao.deleteCourse(courseId);

    res.json(status);
  };

  const updateCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const { courseId } = req.params;

    const status = await dao.updateCourse(courseId, req.body);

    if (status.matchedCount === 0) {
      res.status(404).json({ message: "Course not found" });
      return;
    }

    const saved = await dao.findCourseById(courseId);
    res.json(saved);
  };

  app.get("/api/courses", findAllCourses);
  app.get("/api/courses/:courseId", findCourseById);
  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);

  app.post("/api/courses", requireInstructor, createCourse);
  app.post("/api/users/current/courses", requireInstructor, createCourse);
  app.delete("/api/courses/:courseId", requireInstructor, deleteCourse);
  app.put("/api/courses/:courseId", requireInstructor, updateCourse);
}
