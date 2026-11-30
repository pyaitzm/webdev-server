import type { ClientSession, Model } from "mongoose";

export function recordsDao<T extends { _id: string; courseId: string }>(model: Model<T>) {
  return {
    list(courseId: string, session: ClientSession) {
      return model.find({ courseId }).session(session).lean<T[]>().exec();
    },
    async save(record: T, session: ClientSession) {
      await model.replaceOne({ _id: record._id, courseId: record.courseId }, record,
        { session, upsert: true, runValidators: true });
    },
    async remove(courseId: string, ids: string[], session: ClientSession) {
      if (ids.length) await model.deleteMany({ courseId, _id: { $in: ids } }, { session });
    },
  };
}
