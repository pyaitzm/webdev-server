import type { Express, Request, Response } from "express";
import AssignmentsDao from "./dao";

export default function AssignmentRoutes(app: Express) {
  const dao = AssignmentsDao();

  const findAssignmentsForCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const assignments = await dao.findAssignmentsForCourse(req.params.courseId);

    res.json(assignments);
  };

  const createAssignmentForCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const created = await dao.createAssignment({
      ...req.body,
      course: req.params.courseId,
    });

    res.json(created);
  };

  const updateAssignment = async (
    req: Request<{ assignmentId: string }>,
    res: Response,
  ) => {
    const { assignmentId } = req.params;

    const status = await dao.updateAssignment(assignmentId, req.body);

    if (status.matchedCount === 0) {
      res.status(404).json({
        message: "Assignment not found",
      });
      return;
    }

    const saved = await dao.findAssignmentById(assignmentId);
    res.json(saved);
  };

  const deleteAssignment = async (
    req: Request<{ assignmentId: string }>,
    res: Response,
  ) => {
    await dao.deleteAssignment(req.params.assignmentId);
    res.sendStatus(200);
  };

  app.get("/api/courses/:courseId/assignments", findAssignmentsForCourse);
  app.post("/api/courses/:courseId/assignments", createAssignmentForCourse);
  app.put("/api/assignments/:assignmentId", updateAssignment);
  app.delete("/api/assignments/:assignmentId", deleteAssignment);
}
