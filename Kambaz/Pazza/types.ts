export type PazzaId = string;
export type IsoDateTime = string; // ISO 8601 UTC timestamp, e.g. 2026-11-21T19:00:00.000Z

export type KambazRole = "STUDENT" | "TA" | "FACULTY" | "ADMIN";

export interface PazzaUser {
  _id: PazzaId;
  firstName: string;
  lastName: string;
  role: KambazRole;
}

export interface PazzaCourse {
  _id: PazzaId;
  name: string;
}

export interface PazzaFolder {
  _id: PazzaId;
  courseId: PazzaId;
  name: string;
}

export type PostType = "QUESTION" | "NOTE";
export type PostAudience = "ENTIRE_CLASS" | "SELECTED_USERS";

export interface PazzaPost {
  _id: PazzaId;
  courseId: PazzaId;
  authorId: PazzaId;
  type: PostType;
  audience: PostAudience;
  recipientIds: PazzaId[];
  folderIds: PazzaId[]; // Must contain at least one folder on submission
  summary: string; // Required; maximum 100 characters
  details: string; // Rich-text editor content; content format chosen later
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  viewCount: number;
  readByUserIds: PazzaId[];
}

export type AnswerKind = "STUDENT" | "INSTRUCTOR";

export interface PazzaAnswer {
  _id: PazzaId;
  courseId: PazzaId;
  postId: PazzaId;
  authorId: PazzaId;
  kind: AnswerKind;
  content: string; // Rich-text content format chosen later
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface PazzaDiscussion {
  _id: PazzaId;
  courseId: PazzaId;
  postId: PazzaId;
  authorId: PazzaId;
  content: string;
  resolved: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface PazzaReply {
  _id: PazzaId;
  courseId: PazzaId;
  discussionId: PazzaId;
  parentReplyId: PazzaId | null;
  authorId: PazzaId;
  content: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}
