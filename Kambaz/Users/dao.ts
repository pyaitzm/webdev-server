import model from "./model";
import { v4 as uuidv4 } from "uuid";
import type database from "../Database";

type Database = typeof database;
type User = Database["users"][number];

export default function UsersDao(db: Database) {
  const findAllUsers = () => model.find();

  const findUserById = (userId: string) => model.findById(userId);

  const findUserByUsername = (username: string) => model.findOne({ username });

  const findUserByCredentials = (username: string, password: string) =>
    model.findOne({ username, password });

  const updateUser = (userId: string, user: Partial<User>) => {
    const updates = { ...user };
    delete updates._id;

    return model.updateOne(
      { _id: userId },
      { $set: updates },
      { runValidators: true },
    );
  };

  const deleteUser = async (userId: string) => {
    const result = await model.deleteOne({ _id: userId });

    if (result.deletedCount > 0) {
      db.enrollments = db.enrollments.filter((e) => e.user !== userId);
    }

    return result;
  };

  const createUser = async (user: Partial<User>) => {
    const newUser = { ...user, _id: uuidv4() };
    const created = await model.create(newUser);

    return model.findById(created._id);
  };

  const findUsersForCourse = (courseId: string) => {
    const userIds = db.enrollments
      .filter((e) => e.course === courseId)
      .map((e) => e.user);

    return model.find({ _id: { $in: userIds } });
  };

  return {
    createUser,
    findAllUsers,
    findUserById,
    findUserByUsername,
    findUserByCredentials,
    updateUser,
    deleteUser,
    findUsersForCourse,
  };
}
