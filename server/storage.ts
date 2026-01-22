import { 
  communities, memberships, posts, comments, votes, bans, invites,
  type Community, type InsertCommunity, 
  type Post, type InsertPost,
  type Comment, type InsertComment,
  type Membership, type InsertMembership,
  type Vote, type InsertVote,
  type Ban, type InsertBan,
  type Invite, type InsertInvite,
  type CommunityWithMeta, type PostWithMeta, type CommentWithMeta
} from "@shared/schema";
import { users, type User } from "@shared/models/auth";
import { db } from "./db";
import { eq, and, desc, sql, isNull, or } from "drizzle-orm";

export interface IStorage {
  // Communities
  getCommunities(): Promise<CommunityWithMeta[]>;
  getCommunity(name: string): Promise<Community | undefined>;
  getCommunityById(id: string): Promise<Community | undefined>;
  getCommunityWithMeta(name: string, userId?: string): Promise<CommunityWithMeta | undefined>;
  createCommunity(data: InsertCommunity): Promise<Community>;
  getUserCommunities(userId: string): Promise<CommunityWithMeta[]>;
  
  // Memberships
  getMembership(userId: string, communityId: string): Promise<Membership | undefined>;
  getCommunityMembers(communityId: string): Promise<(Membership & { user: User })[]>;
  createMembership(data: InsertMembership): Promise<Membership>;
  deleteMembership(userId: string, communityId: string): Promise<void>;
  updateMembershipRole(userId: string, communityId: string, role: "member" | "moderator"): Promise<void>;
  
  // Posts
  getPosts(userId?: string): Promise<PostWithMeta[]>;
  getPost(id: string, userId?: string): Promise<PostWithMeta | undefined>;
  getCommunityPosts(communityName: string, userId?: string): Promise<PostWithMeta[]>;
  createPost(data: InsertPost): Promise<Post>;
  updatePost(id: string, data: Partial<Post>): Promise<Post | undefined>;
  deletePost(id: string): Promise<void>;
  
  // Comments
  getPostComments(postId: string, userId?: string): Promise<CommentWithMeta[]>;
  createComment(data: InsertComment): Promise<Comment>;
  getComment(id: string): Promise<Comment | undefined>;
  deleteComment(id: string): Promise<void>;
  
  // Votes
  getVote(userId: string, postId?: string, commentId?: string): Promise<Vote | undefined>;
  upsertVote(data: InsertVote): Promise<Vote>;
  deleteVote(userId: string, postId?: string, commentId?: string): Promise<void>;
  
  // Bans
  getCommunityBans(communityId: string): Promise<(Ban & { user: User })[]>;
  getBan(userId: string, communityId: string): Promise<Ban | undefined>;
  createBan(data: InsertBan): Promise<Ban>;
  deleteBan(userId: string, communityId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Communities
  async getCommunities(): Promise<CommunityWithMeta[]> {
    const result = await db.select().from(communities).orderBy(desc(communities.createdAt));
    
    const withMeta = await Promise.all(result.map(async (c) => {
      const [{ count }] = await db.select({ count: sql<number>`count(*)` })
        .from(memberships)
        .where(eq(memberships.communityId, c.id));
      return { ...c, memberCount: Number(count), isMember: false };
    }));
    
    return withMeta;
  }
  
  async getCommunity(name: string): Promise<Community | undefined> {
    const [community] = await db.select().from(communities).where(eq(communities.name, name));
    return community;
  }
  
  async getCommunityById(id: string): Promise<Community | undefined> {
    const [community] = await db.select().from(communities).where(eq(communities.id, id));
    return community;
  }
  
  async getCommunityWithMeta(name: string, userId?: string): Promise<CommunityWithMeta | undefined> {
    const [community] = await db.select().from(communities).where(eq(communities.name, name));
    if (!community) return undefined;
    
    const [{ count }] = await db.select({ count: sql<number>`count(*)` })
      .from(memberships)
      .where(eq(memberships.communityId, community.id));
    
    let userRole: "owner" | "moderator" | "member" | null = null;
    let isMember = false;
    let isBanned = false;
    
    if (userId) {
      const membership = await this.getMembership(userId, community.id);
      if (membership) {
        userRole = membership.role as "owner" | "moderator" | "member";
        isMember = true;
      }
      const ban = await this.getBan(userId, community.id);
      isBanned = !!ban;
    }
    
    return { ...community, memberCount: Number(count), userRole, isMember, isBanned };
  }
  
  async createCommunity(data: InsertCommunity): Promise<Community> {
    const [community] = await db.insert(communities).values(data).returning();
    // Auto-create owner membership
    await db.insert(memberships).values({
      userId: data.ownerId,
      communityId: community.id,
      role: "owner"
    });
    return community;
  }
  
  async getUserCommunities(userId: string): Promise<CommunityWithMeta[]> {
    const result = await db.select({
      community: communities,
      membership: memberships
    })
      .from(memberships)
      .innerJoin(communities, eq(memberships.communityId, communities.id))
      .where(eq(memberships.userId, userId));
    
    const withMeta = await Promise.all(result.map(async ({ community, membership }) => {
      const [{ count }] = await db.select({ count: sql<number>`count(*)` })
        .from(memberships)
        .where(eq(memberships.communityId, community.id));
      return { 
        ...community, 
        memberCount: Number(count), 
        userRole: membership.role as "owner" | "moderator" | "member",
        isMember: true 
      };
    }));
    
    return withMeta;
  }
  
  // Memberships
  async getMembership(userId: string, communityId: string): Promise<Membership | undefined> {
    const [membership] = await db.select().from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.communityId, communityId)));
    return membership;
  }
  
  async getCommunityMembers(communityId: string): Promise<(Membership & { user: User })[]> {
    const result = await db.select({
      membership: memberships,
      user: users
    })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.communityId, communityId));
    
    return result.map(({ membership, user }) => ({ ...membership, user }));
  }
  
  async createMembership(data: InsertMembership): Promise<Membership> {
    const [membership] = await db.insert(memberships).values(data).returning();
    return membership;
  }
  
  async deleteMembership(userId: string, communityId: string): Promise<void> {
    await db.delete(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.communityId, communityId)));
  }
  
  async updateMembershipRole(userId: string, communityId: string, role: "member" | "moderator"): Promise<void> {
    await db.update(memberships)
      .set({ role })
      .where(and(eq(memberships.userId, userId), eq(memberships.communityId, communityId)));
  }
  
  // Posts
  async getPosts(userId?: string): Promise<PostWithMeta[]> {
    const result = await db.select({
      post: posts,
      author: users,
      community: communities
    })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .leftJoin(communities, eq(posts.communityId, communities.id))
      .where(eq(posts.isRemoved, false))
      .orderBy(desc(posts.createdAt));
    
    return Promise.all(result.map(async ({ post, author, community }) => {
      const voteScore = await this.getPostVoteScore(post.id);
      const userVote = userId ? await this.getUserPostVote(post.id, userId) : null;
      const commentCount = await this.getPostCommentCount(post.id);
      
      return {
        ...post,
        author: author ? { id: author.id, firstName: author.firstName, lastName: author.lastName, profileImageUrl: author.profileImageUrl } : null,
        community: community ? { id: community.id, name: community.name } : null,
        voteScore,
        userVote,
        commentCount
      };
    }));
  }
  
  async getPost(id: string, userId?: string): Promise<PostWithMeta | undefined> {
    const [result] = await db.select({
      post: posts,
      author: users,
      community: communities
    })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .leftJoin(communities, eq(posts.communityId, communities.id))
      .where(eq(posts.id, id));
    
    if (!result) return undefined;
    
    const { post, author, community } = result;
    const voteScore = await this.getPostVoteScore(post.id);
    const userVote = userId ? await this.getUserPostVote(post.id, userId) : null;
    const commentCount = await this.getPostCommentCount(post.id);
    
    return {
      ...post,
      author: author ? { id: author.id, firstName: author.firstName, lastName: author.lastName, profileImageUrl: author.profileImageUrl } : null,
      community: community ? { id: community.id, name: community.name } : null,
      voteScore,
      userVote,
      commentCount
    };
  }
  
  async getCommunityPosts(communityName: string, userId?: string): Promise<PostWithMeta[]> {
    const community = await this.getCommunity(communityName);
    if (!community) return [];
    
    const result = await db.select({
      post: posts,
      author: users,
      community: communities
    })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .leftJoin(communities, eq(posts.communityId, communities.id))
      .where(and(eq(posts.communityId, community.id), eq(posts.isRemoved, false)))
      .orderBy(desc(posts.isPinned), desc(posts.createdAt));
    
    return Promise.all(result.map(async ({ post, author, community: comm }) => {
      const voteScore = await this.getPostVoteScore(post.id);
      const userVote = userId ? await this.getUserPostVote(post.id, userId) : null;
      const commentCount = await this.getPostCommentCount(post.id);
      
      return {
        ...post,
        author: author ? { id: author.id, firstName: author.firstName, lastName: author.lastName, profileImageUrl: author.profileImageUrl } : null,
        community: comm ? { id: comm.id, name: comm.name } : null,
        voteScore,
        userVote,
        commentCount
      };
    }));
  }
  
  async createPost(data: InsertPost): Promise<Post> {
    const [post] = await db.insert(posts).values(data).returning();
    return post;
  }
  
  async updatePost(id: string, data: Partial<Post>): Promise<Post | undefined> {
    const [post] = await db.update(posts).set(data).where(eq(posts.id, id)).returning();
    return post;
  }
  
  async deletePost(id: string): Promise<void> {
    await db.update(posts).set({ isRemoved: true }).where(eq(posts.id, id));
  }
  
  private async getPostVoteScore(postId: string): Promise<number> {
    const [result] = await db.select({ score: sql<number>`coalesce(sum(${votes.value}), 0)` })
      .from(votes)
      .where(eq(votes.postId, postId));
    return Number(result?.score || 0);
  }
  
  private async getUserPostVote(postId: string, userId: string): Promise<number | null> {
    const [vote] = await db.select().from(votes)
      .where(and(eq(votes.postId, postId), eq(votes.userId, userId)));
    return vote?.value || null;
  }
  
  private async getPostCommentCount(postId: string): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)` })
      .from(comments)
      .where(and(eq(comments.postId, postId), eq(comments.isRemoved, false)));
    return Number(result?.count || 0);
  }
  
  // Comments
  async getPostComments(postId: string, userId?: string): Promise<CommentWithMeta[]> {
    const result = await db.select({
      comment: comments,
      author: users
    })
      .from(comments)
      .leftJoin(users, eq(comments.authorId, users.id))
      .where(and(eq(comments.postId, postId), eq(comments.isRemoved, false)))
      .orderBy(desc(comments.createdAt));
    
    return Promise.all(result.map(async ({ comment, author }) => {
      const voteScore = await this.getCommentVoteScore(comment.id);
      const userVote = userId ? await this.getUserCommentVote(comment.id, userId) : null;
      const replyCount = await this.getCommentReplyCount(comment.id);
      
      return {
        ...comment,
        author: author ? { id: author.id, firstName: author.firstName, lastName: author.lastName, profileImageUrl: author.profileImageUrl } : null,
        voteScore,
        userVote,
        replyCount
      };
    }));
  }
  
  async createComment(data: InsertComment): Promise<Comment> {
    const [comment] = await db.insert(comments).values(data).returning();
    return comment;
  }
  
  async getComment(id: string): Promise<Comment | undefined> {
    const [comment] = await db.select().from(comments).where(eq(comments.id, id));
    return comment;
  }
  
  async deleteComment(id: string): Promise<void> {
    await db.update(comments).set({ isRemoved: true }).where(eq(comments.id, id));
  }
  
  private async getCommentVoteScore(commentId: string): Promise<number> {
    const [result] = await db.select({ score: sql<number>`coalesce(sum(${votes.value}), 0)` })
      .from(votes)
      .where(eq(votes.commentId, commentId));
    return Number(result?.score || 0);
  }
  
  private async getUserCommentVote(commentId: string, userId: string): Promise<number | null> {
    const [vote] = await db.select().from(votes)
      .where(and(eq(votes.commentId, commentId), eq(votes.userId, userId)));
    return vote?.value || null;
  }
  
  private async getCommentReplyCount(commentId: string): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)` })
      .from(comments)
      .where(and(eq(comments.parentId, commentId), eq(comments.isRemoved, false)));
    return Number(result?.count || 0);
  }
  
  // Votes
  async getVote(userId: string, postId?: string, commentId?: string): Promise<Vote | undefined> {
    if (postId) {
      const [vote] = await db.select().from(votes)
        .where(and(eq(votes.userId, userId), eq(votes.postId, postId)));
      return vote;
    }
    if (commentId) {
      const [vote] = await db.select().from(votes)
        .where(and(eq(votes.userId, userId), eq(votes.commentId, commentId)));
      return vote;
    }
    return undefined;
  }
  
  async upsertVote(data: InsertVote): Promise<Vote> {
    const existing = await this.getVote(data.userId, data.postId || undefined, data.commentId || undefined);
    
    if (existing) {
      const [vote] = await db.update(votes)
        .set({ value: data.value })
        .where(eq(votes.id, existing.id))
        .returning();
      return vote;
    }
    
    const [vote] = await db.insert(votes).values(data).returning();
    return vote;
  }
  
  async deleteVote(userId: string, postId?: string, commentId?: string): Promise<void> {
    if (postId) {
      await db.delete(votes).where(and(eq(votes.userId, userId), eq(votes.postId, postId)));
    }
    if (commentId) {
      await db.delete(votes).where(and(eq(votes.userId, userId), eq(votes.commentId, commentId)));
    }
  }
  
  // Bans
  async getCommunityBans(communityId: string): Promise<(Ban & { user: User })[]> {
    const result = await db.select({
      ban: bans,
      user: users
    })
      .from(bans)
      .innerJoin(users, eq(bans.userId, users.id))
      .where(eq(bans.communityId, communityId));
    
    return result.map(({ ban, user }) => ({ ...ban, user }));
  }
  
  async getBan(userId: string, communityId: string): Promise<Ban | undefined> {
    const [ban] = await db.select().from(bans)
      .where(and(eq(bans.userId, userId), eq(bans.communityId, communityId)));
    return ban;
  }
  
  async createBan(data: InsertBan): Promise<Ban> {
    // Remove membership first
    await this.deleteMembership(data.userId, data.communityId);
    const [ban] = await db.insert(bans).values(data).returning();
    return ban;
  }
  
  async deleteBan(userId: string, communityId: string): Promise<void> {
    await db.delete(bans).where(and(eq(bans.userId, userId), eq(bans.communityId, communityId)));
  }
}

export const storage = new DatabaseStorage();
