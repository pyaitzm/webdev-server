import { v4 as uuidv4 } from "uuid";
import type database from "../Database";
import model from "./model";

type CourseModule = (typeof database)["modules"][number];

export default function ModulesDao() {
  function findModulesForCourse(courseId: string) {
    return model.find({ course: courseId });
  }

  function createModule(
    module: Pick<CourseModule, "name" | "course"> & Partial<CourseModule>,
  ) {
    const newModule = {
      description: "",
      lessons: [],
      ...module,
      _id: uuidv4(),
    };

    return model.create(newModule);
  }

  function deleteModule(moduleId: string) {
    return model.deleteOne({ _id: moduleId });
  }

  function updateModule(
    moduleId: string,
    moduleUpdates: Partial<CourseModule>,
  ) {
    const updates = { ...moduleUpdates };
    delete updates._id;
    delete updates.course;

    return model.updateOne({ _id: moduleId }, { $set: updates });
  }

  function findModuleById(moduleId: string) {
    return model.findById(moduleId);
  }

  return {
    findModulesForCourse,
    createModule,
    deleteModule,
    updateModule,
    findModuleById,
  };
}
