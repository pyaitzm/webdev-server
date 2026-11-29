import model from "./model";

export default function EnrollmentsDao() {
  async function findCoursesForUser(userId: string) {
    const enrollments = await model.find({ user: userId }).populate("course");

    return enrollments
      .map((enrollment) => enrollment.course)
      .filter((course) => course !== null);
  }

  async function findUsersForCourse(courseId: string) {
    const enrollments = await model.find({ course: courseId }).populate("user");

    return enrollments
      .map((enrollment) => enrollment.user)
      .filter((user) => user !== null);
  }

  async function enrollUserInCourse(userId: string, courseId: string) {
    const existing = await model.findOne({
      user: userId,
      course: courseId,
    });

    if (existing) return existing;

    return model.create({
      _id: `${userId}-${courseId}`,
      user: userId,
      course: courseId,
    });
  }

  function unenrollUserFromCourse(userId: string, courseId: string) {
    return model.deleteOne({
      user: userId,
      course: courseId,
    });
  }

  function unenrollAllUsersFromCourse(courseId: string) {
    return model.deleteMany({ course: courseId });
  }

  function unenrollUserFromAllCourses(userId: string) {
    return model.deleteMany({ user: userId });
  }

  return {
    findCoursesForUser,
    findUsersForCourse,
    enrollUserInCourse,
    unenrollUserFromCourse,
    unenrollAllUsersFromCourse,
    unenrollUserFromAllCourses,
  };
}
