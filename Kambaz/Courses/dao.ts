import { v4 as uuidv4 } from "uuid";
import type database from "../Database";
import model from "./model";

type Course = (typeof database)["courses"][number];

export default function CoursesDao() {
  function findAllCourses() {
    return model.find();
  }

  function findCourseById(courseId: string) {
    return model.findById(courseId);
  }

  function createCourse(course: Course) {
    const newCourse = { ...course, _id: uuidv4() };

    return model.create(newCourse);
  }

  function deleteCourse(courseId: string) {
    return model.deleteOne({ _id: courseId });
  }

  function updateCourse(courseId: string, courseUpdates: Partial<Course>) {
    const updates = { ...courseUpdates };
    delete updates._id;

    return model.updateOne({ _id: courseId }, { $set: updates });
  }

  return {
    findAllCourses,
    findCourseById,
    createCourse,
    deleteCourse,
    updateCourse,
  };
}
