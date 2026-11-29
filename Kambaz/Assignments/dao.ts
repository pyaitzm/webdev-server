import { v4 as uuidv4 } from "uuid";
import type database from "../Database";
import model from "./model";

type Assignment = (typeof database)["assignments"][number] & {
  until?: string;
};

export default function AssignmentsDao() {
  function findAssignmentsForCourse(courseId: string) {
    return model.find({ course: courseId });
  }

  function createAssignment(assignment: Omit<Assignment, "_id">) {
    const newAssignment = {
      ...assignment,
      _id: uuidv4(),
    };

    return model.create(newAssignment);
  }

  function updateAssignment(
    assignmentId: string,
    assignmentUpdates: Partial<Assignment>,
  ) {
    const updates = { ...assignmentUpdates };
    delete updates._id;
    delete updates.course;

    return model.updateOne({ _id: assignmentId }, { $set: updates });
  }

  function deleteAssignment(assignmentId: string) {
    return model.deleteOne({ _id: assignmentId });
  }

  function findAssignmentById(assignmentId: string) {
    return model.findById(assignmentId);
  }

  return {
    findAssignmentsForCourse,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    findAssignmentById,
  };
}
