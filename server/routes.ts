import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { insertCommunitySchema, insertPostSchema, insertCommentSchema } from "@shared/schema";
import { z } from "zod";

// Helper to safely get string param
const getParam = (param: string | string[] | undefined): string => {
  if (Array.isArray(param)) return param[0] || "";
  return param || "";
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup authentication
  await setupAuth(app);
  registerAuthRoutes(app);

  // Get current user ID from request
  const getUserId = (req: any): string | undefined => {
    return req.user?.claims?.sub;
  };

  // ============ COMMUNITIES ============

  // Get all communities
  app.get("/api/communities", async (req, res) => {
    try {
      const userId = getUserId(req);
      const communities = await storage.getCommunities();
      
      // Add membership info if user is logged in
      if (userId) {
        const userCommunities = await storage.getUserCommunities(userId);
        const memberIds = new Set(userCommunities.map(c => c.id));
        communities.forEach(c => {
          c.isMember = memberIds.has(c.id);
          const userCom = userCommunities.find(uc => uc.id === c.id);
          if (userCom) c.userRole = userCom.userRole;
        });
      }
      
      res.json(communities);
    } catch (error) {
      console.error("Error fetching communities:", error);
      res.status(500).json({ message: "Failed to fetch communities" });
    }
  });

  // Get user's joined communities
  app.get("/api/communities/joined", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const communities = await storage.getUserCommunities(userId);
      res.json(communities);
    } catch (error) {
      console.error("Error fetching user communities:", error);
      res.status(500).json({ message: "Failed to fetch communities" });
    }
  });

  // Get single community
  app.get("/api/communities/:name", async (req, res) => {
    try {
      const userId = getUserId(req);
      const community = await storage.getCommunityWithMeta(getParam(req.params.name), userId);
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      // Enforce private community access
      if (community.visibility === "private" && !community.isMember) {
        return res.status(403).json({ message: "This is a private community" });
      }
      
      res.json(community);
    } catch (error) {
      console.error("Error fetching community:", error);
      res.status(500).json({ message: "Failed to fetch community" });
    }
  });

  // Create community
  app.post("/api/communities", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const data = insertCommunitySchema.parse({ ...req.body, ownerId: userId });
      
      // Check if name is taken
      const existing = await storage.getCommunity(data.name);
      if (existing) {
        return res.status(400).json({ message: "Community name already taken" });
      }
      
      const community = await storage.createCommunity(data);
      res.json(community);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating community:", error);
      res.status(500).json({ message: "Failed to create community" });
    }
  });

  // Join community
  app.post("/api/communities/:id/join", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const community = await storage.getCommunityById(getParam(req.params.id));
      
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      // Check if banned
      const ban = await storage.getBan(userId, community.id);
      if (ban) {
        return res.status(403).json({ message: "You are banned from this community" });
      }
      
      // Check if private
      if (community.visibility === "private") {
        return res.status(403).json({ message: "This is a private community" });
      }
      
      // Check if already a member
      const existing = await storage.getMembership(userId, community.id);
      if (existing) {
        return res.status(400).json({ message: "Already a member" });
      }
      
      const membership = await storage.createMembership({
        userId,
        communityId: community.id,
        role: "member"
      });
      
      res.json(membership);
    } catch (error) {
      console.error("Error joining community:", error);
      res.status(500).json({ message: "Failed to join community" });
    }
  });

  // Leave community
  app.post("/api/communities/:id/leave", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const community = await storage.getCommunityById(getParam(req.params.id));
      
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      const membership = await storage.getMembership(userId, community.id);
      if (!membership) {
        return res.status(400).json({ message: "Not a member" });
      }
      
      if (membership.role === "owner") {
        return res.status(400).json({ message: "Owner cannot leave the community" });
      }
      
      await storage.deleteMembership(userId, community.id);
      res.json({ message: "Left community" });
    } catch (error) {
      console.error("Error leaving community:", error);
      res.status(500).json({ message: "Failed to leave community" });
    }
  });

  // Get community members
  app.get("/api/communities/:id/members", isAuthenticated, async (req, res) => {
    try {
      const members = await storage.getCommunityMembers(getParam(req.params.id));
      res.json(members);
    } catch (error) {
      console.error("Error fetching members:", error);
      res.status(500).json({ message: "Failed to fetch members" });
    }
  });

  // Promote to moderator
  app.post("/api/communities/:id/promote", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const { userId: targetUserId } = req.body;
      
      const community = await storage.getCommunityById(getParam(req.params.id));
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      const membership = await storage.getMembership(userId, community.id);
      if (!membership || membership.role !== "owner") {
        return res.status(403).json({ message: "Only owner can promote moderators" });
      }
      
      await storage.updateMembershipRole(targetUserId, community.id, "moderator");
      res.json({ message: "User promoted" });
    } catch (error) {
      console.error("Error promoting user:", error);
      res.status(500).json({ message: "Failed to promote user" });
    }
  });

  // Demote moderator
  app.post("/api/communities/:id/demote", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const { userId: targetUserId } = req.body;
      
      const community = await storage.getCommunityById(getParam(req.params.id));
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      const membership = await storage.getMembership(userId, community.id);
      if (!membership || membership.role !== "owner") {
        return res.status(403).json({ message: "Only owner can demote moderators" });
      }
      
      await storage.updateMembershipRole(targetUserId, community.id, "member");
      res.json({ message: "User demoted" });
    } catch (error) {
      console.error("Error demoting user:", error);
      res.status(500).json({ message: "Failed to demote user" });
    }
  });

  // Ban user
  app.post("/api/communities/:id/ban", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const { userId: targetUserId, reason } = req.body;
      
      const community = await storage.getCommunityById(getParam(req.params.id));
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      const membership = await storage.getMembership(userId, community.id);
      if (!membership || (membership.role !== "owner" && membership.role !== "moderator")) {
        return res.status(403).json({ message: "Only moderators can ban users" });
      }
      
      // Can't ban owner
      const targetMembership = await storage.getMembership(targetUserId, community.id);
      if (targetMembership?.role === "owner") {
        return res.status(403).json({ message: "Cannot ban the owner" });
      }
      
      const ban = await storage.createBan({
        userId: targetUserId,
        communityId: community.id,
        reason,
        bannedBy: userId
      });
      
      res.json(ban);
    } catch (error) {
      console.error("Error banning user:", error);
      res.status(500).json({ message: "Failed to ban user" });
    }
  });

  // Unban user
  app.post("/api/communities/:id/unban", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const { userId: targetUserId } = req.body;
      
      const community = await storage.getCommunityById(getParam(req.params.id));
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      const membership = await storage.getMembership(userId, community.id);
      if (!membership || (membership.role !== "owner" && membership.role !== "moderator")) {
        return res.status(403).json({ message: "Only moderators can unban users" });
      }
      
      await storage.deleteBan(targetUserId, community.id);
      res.json({ message: "User unbanned" });
    } catch (error) {
      console.error("Error unbanning user:", error);
      res.status(500).json({ message: "Failed to unban user" });
    }
  });

  // Get banned users
  app.get("/api/communities/:id/bans", isAuthenticated, async (req, res) => {
    try {
      const bans = await storage.getCommunityBans(getParam(req.params.id));
      res.json(bans);
    } catch (error) {
      console.error("Error fetching bans:", error);
      res.status(500).json({ message: "Failed to fetch bans" });
    }
  });

  // ============ POSTS ============

  // Get all posts (feed)
  app.get("/api/posts", async (req, res) => {
    try {
      const userId = getUserId(req);
      const posts = await storage.getPosts(userId);
      res.json(posts);
    } catch (error) {
      console.error("Error fetching posts:", error);
      res.status(500).json({ message: "Failed to fetch posts" });
    }
  });

  // Get single post
  app.get("/api/posts/:id", async (req, res) => {
    try {
      const userId = getUserId(req);
      const post = await storage.getPost(getParam(req.params.id), userId);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      // Enforce private community access
      const community = await storage.getCommunityById(post.communityId);
      if (community && community.visibility === "private") {
        if (!userId) {
          return res.status(403).json({ message: "This is a private community" });
        }
        const membership = await storage.getMembership(userId, community.id);
        if (!membership) {
          return res.status(403).json({ message: "This is a private community" });
        }
      }
      
      res.json(post);
    } catch (error) {
      console.error("Error fetching post:", error);
      res.status(500).json({ message: "Failed to fetch post" });
    }
  });

  // Get community posts
  app.get("/api/communities/:name/posts", async (req, res) => {
    try {
      const userId = getUserId(req);
      const communityName = getParam(req.params.name);
      
      // Check community exists and enforce visibility
      const community = await storage.getCommunityByName(communityName);
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      // Enforce private community access
      if (community.visibility === "private") {
        if (!userId) {
          return res.status(403).json({ message: "This is a private community" });
        }
        const membership = await storage.getMembership(userId, community.id);
        if (!membership) {
          return res.status(403).json({ message: "This is a private community" });
        }
      }
      
      const posts = await storage.getCommunityPosts(community.id, userId);
      res.json(posts);
    } catch (error) {
      console.error("Error fetching community posts:", error);
      res.status(500).json({ message: "Failed to fetch posts" });
    }
  });

  // Create post
  app.post("/api/posts", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const data = insertPostSchema.parse({ ...req.body, authorId: userId });
      
      // Check community exists
      const community = await storage.getCommunityById(data.communityId);
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      // Check if banned
      const ban = await storage.getBan(userId, community.id);
      if (ban) {
        return res.status(403).json({ message: "You are banned from this community" });
      }
      
      // Check permissions
      if (community.visibility === "restricted" || community.visibility === "private") {
        const membership = await storage.getMembership(userId, community.id);
        if (!membership) {
          return res.status(403).json({ message: "You must be a member to post" });
        }
      }
      
      const post = await storage.createPost(data);
      res.json(post);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating post:", error);
      res.status(500).json({ message: "Failed to create post" });
    }
  });

  // Vote on post
  app.post("/api/posts/:id/vote", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const { value } = req.body;
      const postId = getParam(req.params.id);
      
      // Validate vote value
      if (value !== -1 && value !== 0 && value !== 1) {
        return res.status(400).json({ message: "Vote value must be -1, 0, or 1" });
      }
      
      // Get post and check community access
      const post = await storage.getPost(postId);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      // Check community access for private
      const community = await storage.getCommunityById(post.communityId);
      if (community && community.visibility === "private") {
        const membership = await storage.getMembership(userId, community.id);
        if (!membership) {
          return res.status(403).json({ message: "You must be a member to vote in this community" });
        }
      }
      
      // Check if user is banned from community
      const ban = await storage.getBan(userId, post.communityId);
      if (ban) {
        return res.status(403).json({ message: "You are banned from this community" });
      }
      
      if (value === 0) {
        await storage.deleteVote(userId, postId, undefined);
        return res.json({ message: "Vote removed" });
      }
      
      const vote = await storage.upsertVote({
        userId,
        postId,
        commentId: null,
        value
      });
      
      res.json(vote);
    } catch (error) {
      console.error("Error voting:", error);
      res.status(500).json({ message: "Failed to vote" });
    }
  });

  // Pin/unpin post
  app.post("/api/posts/:id/pin", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const post = await storage.getPost(getParam(req.params.id));
      
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      const community = await storage.getCommunityById(post.communityId);
      if (!community) {
        return res.status(404).json({ message: "Community not found" });
      }
      
      const membership = await storage.getMembership(userId, community.id);
      if (!membership || (membership.role !== "owner" && membership.role !== "moderator")) {
        return res.status(403).json({ message: "Only moderators can pin posts" });
      }
      
      const updated = await storage.updatePost(getParam(req.params.id), { isPinned: !post.isPinned });
      res.json(updated);
    } catch (error) {
      console.error("Error pinning post:", error);
      res.status(500).json({ message: "Failed to pin post" });
    }
  });

  // Delete/remove post
  app.delete("/api/posts/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const post = await storage.getPost(getParam(req.params.id));
      
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      // Check if author or moderator
      const community = await storage.getCommunityById(post.communityId);
      const membership = community ? await storage.getMembership(userId, community.id) : null;
      const isMod = membership?.role === "owner" || membership?.role === "moderator";
      
      if (post.authorId !== userId && !isMod) {
        return res.status(403).json({ message: "Not authorized to delete this post" });
      }
      
      await storage.deletePost(getParam(req.params.id));
      res.json({ message: "Post removed" });
    } catch (error) {
      console.error("Error deleting post:", error);
      res.status(500).json({ message: "Failed to delete post" });
    }
  });

  // ============ COMMENTS ============

  // Get post comments
  app.get("/api/posts/:id/comments", async (req, res) => {
    try {
      const userId = getUserId(req);
      const postId = getParam(req.params.id);
      
      // Check post exists and enforce private community access
      const post = await storage.getPost(postId);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      const community = await storage.getCommunityById(post.communityId);
      if (community && community.visibility === "private") {
        if (!userId) {
          return res.status(403).json({ message: "This is a private community" });
        }
        const membership = await storage.getMembership(userId, community.id);
        if (!membership) {
          return res.status(403).json({ message: "This is a private community" });
        }
      }
      
      const comments = await storage.getPostComments(postId, userId);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  // Create comment
  app.post("/api/posts/:id/comments", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const data = insertCommentSchema.parse({
        ...req.body,
        authorId: userId,
        postId: getParam(req.params.id)
      });
      
      // Check post exists
      const post = await storage.getPost(getParam(req.params.id));
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      // Check community access for private/restricted
      const community = await storage.getCommunityById(post.communityId);
      if (community) {
        const membership = await storage.getMembership(userId, community.id);
        if (community.visibility === "private" && !membership) {
          return res.status(403).json({ message: "You must be a member to comment in this community" });
        }
        if (community.visibility === "restricted" && !membership) {
          return res.status(403).json({ message: "You must be a member to comment in this community" });
        }
      }
      
      // Check if banned
      const ban = await storage.getBan(userId, post.communityId);
      if (ban) {
        return res.status(403).json({ message: "You are banned from this community" });
      }
      
      const comment = await storage.createComment(data);
      res.json(comment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating comment:", error);
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  // Vote on comment
  app.post("/api/comments/:id/vote", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const { value } = req.body;
      const commentId = getParam(req.params.id);
      
      // Validate vote value
      if (value !== -1 && value !== 0 && value !== 1) {
        return res.status(400).json({ message: "Vote value must be -1, 0, or 1" });
      }
      
      // Get comment and check for bans
      const comment = await storage.getComment(commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      
      // Get the post to find community
      const post = await storage.getPost(comment.postId);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      // Check community access for private
      const community = await storage.getCommunityById(post.communityId);
      if (community && community.visibility === "private") {
        const membership = await storage.getMembership(userId, community.id);
        if (!membership) {
          return res.status(403).json({ message: "You must be a member to vote in this community" });
        }
      }
      
      // Check if banned from community
      const ban = await storage.getBan(userId, post.communityId);
      if (ban) {
        return res.status(403).json({ message: "You are banned from this community" });
      }
      
      if (value === 0) {
        await storage.deleteVote(userId, undefined, commentId);
        return res.json({ message: "Vote removed" });
      }
      
      const vote = await storage.upsertVote({
        userId,
        postId: null,
        commentId,
        value
      });
      
      res.json(vote);
    } catch (error) {
      console.error("Error voting:", error);
      res.status(500).json({ message: "Failed to vote" });
    }
  });

  // Delete comment (moderators only or author)
  app.delete("/api/comments/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req)!;
      const commentId = getParam(req.params.id);
      
      // Get comment to check author and community
      const comment = await storage.getComment(commentId);
      if (!comment) {
        return res.status(404).json({ message: "Comment not found" });
      }
      
      // Get the post to find community
      const post = await storage.getPost(comment.postId);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      // Check if user is author or moderator
      const isAuthor = comment.authorId === userId;
      const membership = await storage.getMembership(userId, post.communityId);
      const isMod = membership && (membership.role === "owner" || membership.role === "moderator");
      
      if (!isAuthor && !isMod) {
        return res.status(403).json({ message: "Not authorized to delete this comment" });
      }
      
      await storage.deleteComment(commentId);
      res.json({ message: "Comment removed" });
    } catch (error) {
      console.error("Error deleting comment:", error);
      res.status(500).json({ message: "Failed to delete comment" });
    }
  });

  return httpServer;
}
