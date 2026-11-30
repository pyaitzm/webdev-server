import type { Express, Request, Response } from "express";
import UsersDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import CoursesDao from "../Courses/dao";

declare module "express-session" {
  interface SessionData {
    currentUser?: { _id: string };
  }
}

export default function UserRoutes(app: Express) {
  const dao = UsersDao();
  const enrollments = EnrollmentsDao();
  const courses = CoursesDao();

  const actorFor = (req: Request) =>
    dao.findUserById(req.session.currentUser?._id ?? "");

  const signin = async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username ||
      !password
    ) {
      res.status(401).json({
        message: "Unable to login. Try again later.",
      });
      return;
    }

    const currentUser = await dao.findUserByCredentials(username, password);

    if (!currentUser?._id) {
      res.status(401).json({
        message: "Unable to login. Try again later.",
      });
      return;
    }

    req.session.currentUser = { _id: currentUser._id };
    // Authentication needs the password for matching, but never return it.
    const { password: _password, ...publicUser } = currentUser.toObject();
    res.json(publicUser);
  };

  const signup = async (req: Request, res: Response) => {
    const user = await dao.findUserByUsername(req.body.username);

    if (user) {
      res.status(400).json({
        message: "Username already in use",
      });
      return;
    }

    const currentUser = await dao.createUser({
      ...req.body,
      role: "STUDENT",
    });

    if (!currentUser?._id) {
      res.sendStatus(500);
      return;
    }

    req.session.currentUser = { _id: currentUser._id };
    res.json(currentUser);
  };

  const updateUser = async (
    req: Request<{ userId: string }>,
    res: Response,
  ) => {
    const { userId } = req.params;
    const actor = await actorFor(req);

    if (!actor) {
      res.sendStatus(401);
      return;
    }

    if (
      actor._id !== userId &&
      actor.role !== "FACULTY" &&
      actor.role !== "ADMIN"
    ) {
      res.sendStatus(403);
      return;
    }

    const existing = await dao.findUserById(userId);

    if (!existing) {
      res.sendStatus(404);
      return;
    }

    const updates = { ...req.body };

    // Preserve the existing role restriction.
    if (actor._id === userId) delete updates.role;

    if (
      updates.username &&
      updates.username !== existing.username &&
      (await dao.findUserByUsername(updates.username))
    ) {
      res.status(400).json({
        message: "Username already in use",
      });
      return;
    }

    await dao.updateUser(userId, updates);

    const updatedUser = await dao.findUserById(userId);

    if (!updatedUser?._id) {
      res.sendStatus(404);
      return;
    }

    if (actor._id === userId) {
      req.session.currentUser = { _id: updatedUser._id };
    }

    res.json(updatedUser);
  };

  const profile = async (req: Request, res: Response) => {
    const currentUser = await actorFor(req);

    if (!currentUser?._id) {
      res.sendStatus(401);
      return;
    }

    req.session.currentUser = { _id: currentUser._id };
    res.json(currentUser);
  };

  const findUsersForCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    if (!(await actorFor(req))) {
      res.sendStatus(401);
      return;
    }

    const users = await enrollments.findUsersForCourse(req.params.courseId);

    res.json(users);
  };

  const createUserForCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const actor = await actorFor(req);

    if (!actor) {
      res.sendStatus(401);
      return;
    }

    if (actor.role !== "FACULTY") {
      res.sendStatus(403);
      return;
    }

    const { courseId } = req.params;

    if (!(await courses.findCourseById(courseId))) {
      res.sendStatus(404);
      return;
    }

    const { username, password, firstName, lastName } = req.body;

    if (
      ![username, password, firstName, lastName].every(
        (v) => typeof v === "string" && v.trim(),
      )
    ) {
      res.status(400).json({
        message: "Name, username and password are required",
      });
      return;
    }

    if (await dao.findUserByUsername(username)) {
      res.status(400).json({
        message: "Username already in use",
      });
      return;
    }

    const created = await dao.createUser(req.body);

    if (!created?._id) {
      res.sendStatus(500);
      return;
    }

    await enrollments.enrollUserInCourse(created._id, courseId);
    res.json(created);
  };

  const deleteUser = async (
    req: Request<{ userId: string }>,
    res: Response,
  ) => {
    const actor = await actorFor(req);

    if (!actor) {
      res.sendStatus(401);
      return;
    }

    if (
      (actor.role !== "FACULTY" && actor.role !== "ADMIN") ||
      actor._id === req.params.userId
    ) {
      res.sendStatus(403);
      return;
    }

    if (!(await dao.findUserById(req.params.userId))) {
      res.sendStatus(404);
      return;
    }

    await dao.deleteUser(req.params.userId);
    res.sendStatus(200);
  };

  const signout = (req: Request, res: Response) => {
    req.session.destroy((error) => {
      if (error) {
        res.status(500).json({
          message: "Unable to sign out",
        });
        return;
      }

      res.sendStatus(200);
    });
  };

  const findAllUsers = async (req: Request, res: Response) => {
    const { role, name } = req.query;

    if (typeof role === "string" && role) {
      res.json(await dao.findUsersByRole(role));
      return;
    }

    if (typeof name === "string" && name) {
      res.json(await dao.findUsersByPartialName(name));
      return;
    }

    res.json(await dao.findAllUsers());
  };

  const findUserById = async (
    req: Request<{ userId: string }>,
    res: Response,
  ) => {
    const user = await dao.findUserById(req.params.userId);

    if (!user) {
      res.sendStatus(404);
      return;
    }

    res.json(user);
  };

  const createUser = async (req: Request, res: Response) => {
    const actor = await actorFor(req);

    if (!actor) {
      res.sendStatus(401);
      return;
    }

    if (actor.role !== "ADMIN") {
      res.sendStatus(403);
      return;
    }

    const user = await dao.findUserByUsername(req.body.username);

    if (user) {
      res.status(400).json({
        message: "Username already in use",
      });
      return;
    }

    const created = await dao.createUser(req.body);
    res.json(created);
  };

  app.get("/api/courses/:courseId/users", findUsersForCourse);
  app.post("/api/courses/:courseId/users", createUserForCourse);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signup", signup);
  app.get("/api/users/profile", profile);
  app.post("/api/users/signout", signout);
  app.get("/api/users", findAllUsers);
  app.post("/api/users", createUser);
  app.get("/api/users/:userId", findUserById);
  app.put("/api/users/:userId", updateUser);
  app.delete("/api/users/:userId", deleteUser);
}
