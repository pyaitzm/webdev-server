import type { Express, Request, Response } from "express";
import ModulesDao from "./dao";

export default function ModuleRoutes(app: Express) {
  const dao = ModulesDao();

  const findModulesForCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const modules = await dao.findModulesForCourse(req.params.courseId);

    res.json(modules);
  };

  const createModuleForCourse = async (
    req: Request<{ courseId: string }>,
    res: Response,
  ) => {
    const module = {
      ...req.body,
      course: req.params.courseId,
    };

    const created = await dao.createModule(module);
    res.json(created);
  };

  const deleteModule = async (
    req: Request<{ moduleId: string }>,
    res: Response,
  ) => {
    const status = await dao.deleteModule(req.params.moduleId);
    res.json(status);
  };

  const updateModule = async (
    req: Request<{ moduleId: string }>,
    res: Response,
  ) => {
    const { moduleId } = req.params;

    const status = await dao.updateModule(moduleId, req.body);

    if (status.matchedCount === 0) {
      res.status(404).json({
        message: "Module not found",
      });
      return;
    }

    const saved = await dao.findModuleById(moduleId);
    res.json(saved);
  };

  app.get("/api/courses/:courseId/modules", findModulesForCourse);
  app.post("/api/courses/:courseId/modules", createModuleForCourse);
  app.delete("/api/modules/:moduleId", deleteModule);
  app.put("/api/modules/:moduleId", updateModule);
}
