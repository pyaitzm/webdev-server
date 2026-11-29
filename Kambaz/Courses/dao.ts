import { v4 as uuidv4 } from "uuid";
import type database from "../Database";
import model from "./model";

type Database = typeof database;
type Course = Database["courses"][number];

export default function CoursesDao(db: Database) {
  function findAllCourses() {
    return model.find();
  }

  function findCourseById(courseId: string) {
    return model.findById(courseId);
  }

  async function findCoursesForEnrolledUser(userId: string) {
    const courses = await model.find();

    return courses.filter((course) =>
      db.enrollments.some((e) => e.user === userId && e.course === course._id),
    );
  }

  function createCourse(course: Course) {
    const newCourse = { ...course, _id: uuidv4() };

    return model.create(newCourse);
  }

  async function deleteCourse(courseId: string) {
    const status = await model.deleteOne({ _id: courseId });

    db.enrollments = db.enrollments.filter((e) => e.course !== courseId);

    return status;
  }

  function updateCourse(courseId: string, courseUpdates: Partial<Course>) {
    const updates = { ...courseUpdates };
    delete updates._id;

    return model.updateOne({ _id: courseId }, { $set: updates });
  }

  return {
    findAllCourses,
    findCourseById,
    findCoursesForEnrolledUser,
    createCourse,
    deleteCourse,
    updateCourse,
  };
}
