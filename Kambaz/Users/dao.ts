import model from "./model";
import { v4 as uuidv4 } from "uuid";
import type database from "../Database";
import EnrollmentsDao from "../Enrollments/dao";

type Database = typeof database;
type User = Database["users"][number];
type Role = "STUDENT" | "TA" | "FACULTY" | "ADMIN" | "USER";

const isRole = (role: string): role is Role =>
  role === "STUDENT" ||
  role === "TA" ||
  role === "FACULTY" ||
  role === "ADMIN" ||
  role === "USER";

export default function UsersDao() {
  const enrollmentsDao = EnrollmentsDao();
  const findAllUsers = () => model.find();

  const findUsersByRole = async (role: string) => {
    if (!isRole(role)) return [];
    return model.find({ role });
  };

  const findUsersByPartialName = (partialName: string) => {
    const regex = new RegExp(partialName, "i");

    return model.find({
      $or: [{ firstName: { $regex: regex } }, { lastName: { $regex: regex } }],
    });
  };

  const findUserById = (userId: string) => model.findById(userId);

  const findUserByUsername = (username: string) => model.findOne({ username });

  const findUserByCredentials = (username: string, password: string) =>
    model.findOne({ username, password }).select("+password");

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
    await enrollmentsDao.unenrollUserFromAllCourses(userId);

    return model.deleteOne({ _id: userId });
  };

  const createUser = async (user: Partial<User>) => {
    const { role, ...fields } = user;

    if (role !== undefined && !isRole(role)) {
      throw new Error("Invalid user role");
    }

    const newUser: Partial<Omit<User, "role">> & {
      _id: string;
      role?: Role;
    } = {
      ...fields,
      role: role === undefined ? undefined : (role as Role),
      _id: uuidv4(),
    };

    await model.create(newUser);

    return model.findById(newUser._id);
  };

  return {
    createUser,
    findAllUsers,
    findUserById,
    findUserByUsername,
    findUserByCredentials,
    updateUser,
    deleteUser,
    findUsersByRole,
    findUsersByPartialName,
  };
}
