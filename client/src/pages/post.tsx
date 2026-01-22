import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator,
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  MessageSquare, ArrowBigUp, ArrowBigDown, Pin, ChevronLeft,
  MoreHorizontal, Shield, Reply, Trash2
} from "lucide-react";
import { Header } from "@/components/header";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { PostWithMeta, CommentWithMeta, CommunityWithMeta } from "@shared/schema";

const commentSchema = z.object({
  content: z.string().min(1, "Comment cannot be empty").max(10000),
});

type CommentFormData = z.infer<typeof commentSchema>;

export default function PostPage() {
  const [, params] = useRoute("/c/:name/post/:postId");
  const communityName = params?.name;
  const postId = params?.postId;
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: community } = useQuery<CommunityWithMeta>({
    queryKey: ["/api/communities", communityName],
    enabled: !!communityName,
  });

  const { data: post, isLoading: postLoading } = useQuery<PostWithMeta>({
    queryKey: ["/api/posts", postId],
    enabled: !!postId,
  });

  const { data: comments, isLoading: commentsLoading } = useQuery<CommentWithMeta[]>({
    queryKey: ["/api/posts", postId, "comments"],
    enabled: !!postId,
  });

  const isModerator = community?.userRole === "owner" || community?.userRole === "moderator";

  if (postLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="max-w-4xl mx-auto px-4 py-6">
          <Skeleton className="h-8 w-32 mb-4" />
          <Skeleton className="h-64 w-full" />
        </main>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="max-w-4xl mx-auto px-4 py-20 text-center">
          <MessageSquare className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Post not found</h1>
          <p className="text-muted-foreground mb-6">
            This post may have been removed or doesn't exist.
          </p>
          <Button asChild>
            <Link href="/">Go Home</Link>
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="max-w-4xl mx-auto px-4 py-6">
        <Link 
          href={`/c/${communityName}`}
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4"
          data-testid="link-back"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to r/{communityName}
        </Link>

        <PostContent post={post} communityName={communityName!} isModerator={isModerator} />

        <div className="mt-6">
          <h2 className="font-semibold text-lg mb-4" data-testid="text-comments-heading">
            Comments ({post.commentCount})
          </h2>

          {user && community?.isMember && (
            <CommentForm postId={post.id} communityName={communityName!} />
          )}

          <div className="mt-6 space-y-4">
            {commentsLoading ? (
              <CommentsLoading />
            ) : comments && comments.length > 0 ? (
              comments
                .filter(c => !c.parentId)
                .map((comment) => (
                  <CommentThread 
                    key={comment.id} 
                    comment={comment} 
                    allComments={comments}
                    postId={post.id}
                    communityName={communityName!}
                    isModerator={isModerator}
                    depth={0}
                  />
                ))
            ) : (
              <Card className="p-8 text-center">
                <MessageSquare className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">No comments yet. Be the first to comment!</p>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function PostContent({ post, communityName, isModerator }: { post: PostWithMeta; communityName: string; isModerator: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const voteMutation = useMutation({
    mutationFn: async (value: number) => {
      const res = await apiRequest("POST", `/api/posts/${post.id}/vote`, { value });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts", post.id] });
    },
  });

  const pinMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/posts/${post.id}/pin`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts", post.id] });
      toast({ title: post.isPinned ? "Post unpinned" : "Post pinned" });
    },
  });

  const handleVote = (value: number) => {
    const newValue = post.userVote === value ? 0 : value;
    voteMutation.mutate(newValue);
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex">
        <div className="flex flex-col items-center gap-1 p-4 bg-muted/30">
          <button 
            className="p-1 rounded hover:bg-muted" 
            onClick={() => handleVote(1)}
            data-testid="button-upvote"
          >
            <ArrowBigUp className={`w-6 h-6 ${post.userVote === 1 ? "text-primary fill-primary" : "text-muted-foreground"}`} />
          </button>
          <span className="text-lg font-medium" data-testid="text-score">{post.voteScore}</span>
          <button 
            className="p-1 rounded hover:bg-muted" 
            onClick={() => handleVote(-1)}
            data-testid="button-downvote"
          >
            <ArrowBigDown className={`w-6 h-6 ${post.userVote === -1 ? "text-blue-500 fill-blue-500" : "text-muted-foreground"}`} />
          </button>
        </div>
        <div className="flex-1 p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3 flex-wrap">
            <Link 
              href={`/c/${communityName}`} 
              className="font-medium text-foreground hover:underline"
            >
              r/{communityName}
            </Link>
            <span>•</span>
            <span>Posted by u/{post.author?.firstName || "Anonymous"}</span>
            <span>•</span>
            <span>{formatTimeAgo(post.createdAt)}</span>
            {post.isPinned && (
              <>
                <span>•</span>
                <Badge variant="secondary">
                  <Pin className="w-3 h-3 mr-1" />
                  Pinned
                </Badge>
              </>
            )}
          </div>
          
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-2xl font-bold" data-testid="text-post-title">{post.title}</h1>
            {isModerator && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" data-testid="button-post-menu">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => pinMutation.mutate()}>
                    <Pin className="w-4 h-4 mr-2" />
                    {post.isPinned ? "Unpin Post" : "Pin Post"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive">
                    <Shield className="w-4 h-4 mr-2" />
                    Remove Post
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          
          {post.content && (
            <div className="mt-4 prose prose-sm dark:prose-invert max-w-none" data-testid="text-post-content">
              <p className="whitespace-pre-wrap">{post.content}</p>
            </div>
          )}
          
          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-6 pt-4 border-t">
            <div className="flex items-center gap-1">
              <MessageSquare className="w-4 h-4" />
              <span>{post.commentCount} comments</span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function CommentForm({ postId, communityName, parentId, onCancel }: { 
  postId: string; 
  communityName: string; 
  parentId?: string;
  onCancel?: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [content, setContent] = useState("");

  const createMutation = useMutation({
    mutationFn: async (data: { content: string; parentId?: string }) => {
      const res = await apiRequest("POST", `/api/posts/${postId}/comments`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts", postId, "comments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/posts", postId] });
      setContent("");
      if (onCancel) onCancel();
      toast({ title: "Comment posted!" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to post comment",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    createMutation.mutate({ content: content.trim(), parentId });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        placeholder={parentId ? "Write a reply..." : "What are your thoughts?"}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="min-h-[100px] resize-none"
        data-testid={parentId ? `input-reply-${parentId}` : "input-comment"}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button 
          type="submit" 
          disabled={!content.trim() || createMutation.isPending}
          data-testid={parentId ? `button-submit-reply-${parentId}` : "button-submit-comment"}
        >
          {createMutation.isPending ? "Posting..." : parentId ? "Reply" : "Comment"}
        </Button>
      </div>
    </form>
  );
}

function CommentThread({ 
  comment, 
  allComments, 
  postId, 
  communityName,
  isModerator,
  depth 
}: { 
  comment: CommentWithMeta; 
  allComments: CommentWithMeta[];
  postId: string;
  communityName: string;
  isModerator: boolean;
  depth: number;
}) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  const replies = allComments.filter(c => c.parentId === comment.id);

  const voteMutation = useMutation({
    mutationFn: async (value: number) => {
      const res = await apiRequest("POST", `/api/comments/${comment.id}/vote`, { value });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts", postId, "comments"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/comments/${comment.id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts", postId, "comments"] });
      toast({ title: "Comment removed" });
    },
  });

  const handleVote = (value: number) => {
    const newValue = comment.userVote === value ? 0 : value;
    voteMutation.mutate(newValue);
  };

  const maxDepth = 6;

  return (
    <div className={`${depth > 0 ? "ml-4 pl-4 border-l-2 border-muted" : ""}`}>
      <div className="flex gap-3">
        <Avatar className="w-8 h-8 shrink-0">
          <AvatarImage src={comment.author?.profileImageUrl || undefined} />
          <AvatarFallback>
            {comment.author?.firstName?.[0] || "U"}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm flex-wrap">
            <span className="font-medium">
              {comment.author?.firstName || "Anonymous"}
            </span>
            <span className="text-muted-foreground">•</span>
            <span className="text-muted-foreground">
              {formatTimeAgo(comment.createdAt)}
            </span>
          </div>
          
          <div className="mt-1" data-testid={`text-comment-${comment.id}`}>
            <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
          </div>

          <div className="flex items-center gap-2 mt-2">
            <div className="flex items-center">
              <button 
                className="p-1 rounded hover:bg-muted" 
                onClick={() => handleVote(1)}
                data-testid={`button-upvote-comment-${comment.id}`}
              >
                <ArrowBigUp className={`w-4 h-4 ${comment.userVote === 1 ? "text-primary fill-primary" : "text-muted-foreground"}`} />
              </button>
              <span className="text-xs font-medium mx-1" data-testid={`text-comment-score-${comment.id}`}>
                {comment.voteScore}
              </span>
              <button 
                className="p-1 rounded hover:bg-muted" 
                onClick={() => handleVote(-1)}
                data-testid={`button-downvote-comment-${comment.id}`}
              >
                <ArrowBigDown className={`w-4 h-4 ${comment.userVote === -1 ? "text-blue-500 fill-blue-500" : "text-muted-foreground"}`} />
              </button>
            </div>
            
            {user && depth < maxDepth && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-7 px-2 text-xs"
                onClick={() => setShowReplyForm(!showReplyForm)}
                data-testid={`button-reply-${comment.id}`}
              >
                <Reply className="w-3 h-3 mr-1" />
                Reply
              </Button>
            )}

            {isModerator && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-7 px-2 text-xs text-destructive"
                onClick={() => removeMutation.mutate()}
                data-testid={`button-remove-comment-${comment.id}`}
              >
                <Trash2 className="w-3 h-3 mr-1" />
                Remove
              </Button>
            )}
          </div>

          {showReplyForm && (
            <div className="mt-3">
              <CommentForm 
                postId={postId} 
                communityName={communityName}
                parentId={comment.id}
                onCancel={() => setShowReplyForm(false)}
              />
            </div>
          )}

          {replies.length > 0 && (
            <div className="mt-4 space-y-4">
              {replies.map((reply) => (
                <CommentThread
                  key={reply.id}
                  comment={reply}
                  allComments={allComments}
                  postId={postId}
                  communityName={communityName}
                  isModerator={isModerator}
                  depth={depth + 1}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CommentsLoading() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="w-8 h-8 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-4 w-32 mb-2" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function formatTimeAgo(date: Date | string | null | undefined): string {
  if (!date) return "Unknown";
  const now = new Date();
  const then = new Date(date);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return then.toLocaleDateString();
}
