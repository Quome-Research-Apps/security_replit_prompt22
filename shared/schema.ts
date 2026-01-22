import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";

// Community visibility enum
export const visibilityEnum = pgEnum("visibility", ["public", "restricted", "private"]);

// Community role enum
export const roleEnum = pgEnum("role", ["owner", "moderator", "member"]);

// Communities table
export const communities = pgTable("communities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 50 }).notNull().unique(),
  description: text("description"),
  visibility: visibilityEnum("visibility").notNull().default("public"),
  ownerId: varchar("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Community memberships
export const memberships = pgTable("memberships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  communityId: varchar("community_id").notNull(),
  role: roleEnum("role").notNull().default("member"),
  joinedAt: timestamp("joined_at").defaultNow(),
});

// Posts
export const posts = pgTable("posts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 300 }).notNull(),
  content: text("content"),
  authorId: varchar("author_id").notNull(),
  communityId: varchar("community_id").notNull(),
  isPinned: boolean("is_pinned").default(false),
  isRemoved: boolean("is_removed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Comments
export const comments = pgTable("comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  content: text("content").notNull(),
  authorId: varchar("author_id").notNull(),
  postId: varchar("post_id").notNull(),
  parentId: varchar("parent_id"),
  isRemoved: boolean("is_removed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Votes (for posts and comments)
export const votes = pgTable("votes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  postId: varchar("post_id"),
  commentId: varchar("comment_id"),
  value: integer("value").notNull(), // 1 for upvote, -1 for downvote
});

// Bans
export const bans = pgTable("bans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  communityId: varchar("community_id").notNull(),
  reason: text("reason"),
  bannedBy: varchar("banned_by").notNull(),
  bannedAt: timestamp("banned_at").defaultNow(),
});

// Community invites (for private communities)
export const invites = pgTable("invites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  communityId: varchar("community_id").notNull(),
  invitedUserId: varchar("invited_user_id").notNull(),
  invitedBy: varchar("invited_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const communitiesRelations = relations(communities, ({ many }) => ({
  memberships: many(memberships),
  posts: many(posts),
  bans: many(bans),
  invites: many(invites),
}));

export const membershipsRelations = relations(memberships, ({ one }) => ({
  community: one(communities, { fields: [memberships.communityId], references: [communities.id] }),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  community: one(communities, { fields: [posts.communityId], references: [communities.id] }),
  comments: many(comments),
  votes: many(votes),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  post: one(posts, { fields: [comments.postId], references: [posts.id] }),
  parent: one(comments, { fields: [comments.parentId], references: [comments.id], relationName: "replies" }),
  replies: many(comments, { relationName: "replies" }),
  votes: many(votes),
}));

export const votesRelations = relations(votes, ({ one }) => ({
  post: one(posts, { fields: [votes.postId], references: [posts.id] }),
  comment: one(comments, { fields: [votes.commentId], references: [comments.id] }),
}));

// Insert schemas
export const insertCommunitySchema = createInsertSchema(communities).omit({
  id: true,
  createdAt: true,
}).extend({
  name: z.string().min(3).max(50).regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores allowed"),
  description: z.string().max(500).optional(),
});

export const insertPostSchema = createInsertSchema(posts).omit({
  id: true,
  createdAt: true,
  isPinned: true,
  isRemoved: true,
}).extend({
  title: z.string().min(1).max(300),
  content: z.string().optional(),
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  createdAt: true,
  isRemoved: true,
}).extend({
  content: z.string().min(1).max(10000),
});

export const insertVoteSchema = createInsertSchema(votes).omit({
  id: true,
}).extend({
  value: z.number().refine(v => v === 1 || v === -1, "Value must be 1 or -1"),
});

export const insertMembershipSchema = createInsertSchema(memberships).omit({
  id: true,
  joinedAt: true,
});

export const insertBanSchema = createInsertSchema(bans).omit({
  id: true,
  bannedAt: true,
}).extend({
  reason: z.string().max(500).optional(),
});

export const insertInviteSchema = createInsertSchema(invites).omit({
  id: true,
  createdAt: true,
});

// Types
export type Community = typeof communities.$inferSelect;
export type InsertCommunity = z.infer<typeof insertCommunitySchema>;
export type Post = typeof posts.$inferSelect;
export type InsertPost = z.infer<typeof insertPostSchema>;
export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Vote = typeof votes.$inferSelect;
export type InsertVote = z.infer<typeof insertVoteSchema>;
export type Membership = typeof memberships.$inferSelect;
export type InsertMembership = z.infer<typeof insertMembershipSchema>;
export type Ban = typeof bans.$inferSelect;
export type InsertBan = z.infer<typeof insertBanSchema>;
export type Invite = typeof invites.$inferSelect;
export type InsertInvite = z.infer<typeof insertInviteSchema>;

// Extended types for frontend
export type CommunityWithMeta = Community & {
  memberCount: number;
  userRole?: "owner" | "moderator" | "member" | null;
  isMember?: boolean;
  isBanned?: boolean;
};

export type PostWithMeta = Post & {
  author: { id: string; firstName: string | null; lastName: string | null; profileImageUrl: string | null } | null;
  community: { id: string; name: string } | null;
  voteScore: number;
  userVote: number | null;
  commentCount: number;
};

export type CommentWithMeta = Comment & {
  author: { id: string; firstName: string | null; lastName: string | null; profileImageUrl: string | null } | null;
  voteScore: number;
  userVote: number | null;
  replies?: CommentWithMeta[];
  replyCount: number;
};
