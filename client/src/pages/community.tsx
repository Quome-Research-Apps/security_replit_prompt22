import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator,
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  Plus, TrendingUp, Clock, Users, Globe, Lock, 
  MessageSquare, ArrowBigUp, ArrowBigDown, Pin,
  Settings, MoreHorizontal, Shield, UserMinus
} from "lucide-react";
import { Header } from "@/components/header";
import { CreatePostDialog } from "@/components/create-post-dialog";
import { ManageCommunityDialog } from "@/components/manage-community-dialog";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { CommunityWithMeta, PostWithMeta } from "@shared/schema";

export default function CommunityPage() {
  const [, params] = useRoute("/c/:name");
  const communityName = params?.name;
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);

  const { data: community, isLoading: communityLoading } = useQuery<CommunityWithMeta>({
    queryKey: ["/api/communities", communityName],
    enabled: !!communityName,
  });

  const { data: posts, isLoading: postsLoading } = useQuery<PostWithMeta[]>({
    queryKey: ["/api/communities", communityName, "posts"],
    enabled: !!communityName,
  });

  const joinMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/communities/${community?.id}/join`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", communityName] });
      queryClient.invalidateQueries({ queryKey: ["/api/communities/joined"] });
      toast({
        title: "Joined!",
        description: `You are now a member of r/${communityName}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to join community",
        variant: "destructive",
      });
    },
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/communities/${community?.id}/leave`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", communityName] });
      queryClient.invalidateQueries({ queryKey: ["/api/communities/joined"] });
      toast({
        title: "Left community",
        description: `You have left r/${communityName}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to leave community",
        variant: "destructive",
      });
    },
  });

  if (communityLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="max-w-7xl mx-auto px-4 py-6">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Skeleton className="h-32 w-full mb-6" />
              <Skeleton className="h-64 w-full" />
            </div>
            <div>
              <Skeleton className="h-48 w-full" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!community) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="max-w-7xl mx-auto px-4 py-20 text-center">
          <MessageSquare className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Community not found</h1>
          <p className="text-muted-foreground mb-6">
            The community r/{communityName} does not exist.
          </p>
          <Button asChild>
            <Link href="/">Go Home</Link>
          </Button>
        </main>
      </div>
    );
  }

  const isOwner = community.userRole === "owner";
  const isModerator = community.userRole === "moderator" || isOwner;
  const isMember = community.isMember;
  const canPost = community.visibility === "public" || isMember;

  const getVisibilityIcon = () => {
    switch (community.visibility) {
      case "public": return <Globe className="w-4 h-4" />;
      case "restricted": return <Users className="w-4 h-4" />;
      case "private": return <Lock className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="bg-primary/10 h-24" />

      <main className="max-w-7xl mx-auto px-4 -mt-12">
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Card className="p-6">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center shrink-0">
                    <Users className="w-8 h-8 text-primary-foreground" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-2xl font-bold" data-testid="text-community-name">
                        r/{community.name}
                      </h1>
                      <Badge variant="secondary" className="text-xs">
                        {getVisibilityIcon()}
                        <span className="ml-1 capitalize">{community.visibility}</span>
                      </Badge>
                      {community.userRole && (
                        <Badge variant="outline" className="text-xs capitalize">
                          {community.userRole}
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground mt-1">
                      {community.memberCount} members
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isMember ? (
                    <>
                      {canPost && (
                        <Button onClick={() => setCreatePostOpen(true)} data-testid="button-create-post">
                          <Plus className="w-4 h-4 mr-2" />
                          Create Post
                        </Button>
                      )}
                      {isModerator && (
                        <Button 
                          variant="outline" 
                          size="icon"
                          onClick={() => setManageOpen(true)}
                          data-testid="button-manage-community"
                        >
                          <Settings className="w-4 h-4" />
                        </Button>
                      )}
                      {!isOwner && (
                        <Button 
                          variant="outline" 
                          onClick={() => leaveMutation.mutate()}
                          disabled={leaveMutation.isPending}
                          data-testid="button-leave"
                        >
                          Leave
                        </Button>
                      )}
                    </>
                  ) : community.visibility !== "private" ? (
                    <Button 
                      onClick={() => joinMutation.mutate()}
                      disabled={joinMutation.isPending}
                      data-testid="button-join"
                    >
                      {joinMutation.isPending ? "Joining..." : "Join Community"}
                    </Button>
                  ) : (
                    <Badge variant="secondary">Invite Only</Badge>
                  )}
                </div>
              </div>
              {community.description && (
                <p className="mt-4 text-muted-foreground">{community.description}</p>
              )}
            </Card>

            <Tabs defaultValue="hot" className="w-full">
              <TabsList>
                <TabsTrigger value="hot" data-testid="tab-hot">
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Hot
                </TabsTrigger>
                <TabsTrigger value="new" data-testid="tab-new">
                  <Clock className="w-4 h-4 mr-2" />
                  New
                </TabsTrigger>
              </TabsList>
              <TabsContent value="hot" className="mt-4 space-y-3">
                {postsLoading ? (
                  <PostsLoading />
                ) : posts && posts.length > 0 ? (
                  posts.map((post) => (
                    <PostCard 
                      key={post.id} 
                      post={post} 
                      communityName={community.name} 
                      isModerator={isModerator}
                    />
                  ))
                ) : (
                  <EmptyState 
                    title="No posts yet"
                    description={canPost ? "Be the first to post!" : "No one has posted here yet."}
                    action={canPost ? (
                      <Button onClick={() => setCreatePostOpen(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create Post
                      </Button>
                    ) : undefined}
                  />
                )}
              </TabsContent>
              <TabsContent value="new" className="mt-4 space-y-3">
                {postsLoading ? (
                  <PostsLoading />
                ) : posts && posts.length > 0 ? (
                  [...posts].reverse().map((post) => (
                    <PostCard 
                      key={post.id} 
                      post={post} 
                      communityName={community.name}
                      isModerator={isModerator}
                    />
                  ))
                ) : (
                  <EmptyState 
                    title="No posts yet"
                    description={canPost ? "Be the first to post!" : "No one has posted here yet."}
                  />
                )}
              </TabsContent>
            </Tabs>
          </div>

          <div className="space-y-4">
            <Card className="p-4">
              <h2 className="font-semibold mb-4">About Community</h2>
              <p className="text-sm text-muted-foreground mb-4">
                {community.description || "No description yet."}
              </p>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Members</span>
                  <span className="font-medium">{community.memberCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Visibility</span>
                  <span className="font-medium capitalize">{community.visibility}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="font-medium">
                    {community.createdAt ? new Date(community.createdAt).toLocaleDateString() : "Unknown"}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-4">
              <h2 className="font-semibold mb-4">Community Rules</h2>
              <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                <li>Be respectful to other members</li>
                <li>No spam or self-promotion</li>
                <li>Keep discussions on topic</li>
                <li>Follow site-wide rules</li>
              </ol>
            </Card>
          </div>
        </div>
      </main>

      <CreatePostDialog 
        open={createPostOpen} 
        onOpenChange={setCreatePostOpen} 
        communities={[community]}
        defaultCommunityId={community.id}
      />
      
      {isModerator && (
        <ManageCommunityDialog
          open={manageOpen}
          onOpenChange={setManageOpen}
          community={community}
        />
      )}
    </div>
  );
}

function PostCard({ post, communityName, isModerator }: { post: PostWithMeta; communityName: string; isModerator: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const voteMutation = useMutation({
    mutationFn: async (value: number) => {
      const res = await apiRequest("POST", `/api/posts/${post.id}/vote`, { value });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", communityName, "posts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
    },
  });

  const pinMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/posts/${post.id}/pin`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", communityName, "posts"] });
      toast({ title: post.isPinned ? "Post unpinned" : "Post pinned" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/posts/${post.id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", communityName, "posts"] });
      toast({ title: "Post removed" });
    },
  });

  const handleVote = (e: React.MouseEvent, value: number) => {
    e.preventDefault();
    e.stopPropagation();
    const newValue = post.userVote === value ? 0 : value;
    voteMutation.mutate(newValue);
  };

  return (
    <Card className="overflow-hidden hover-elevate">
      <Link href={`/c/${communityName}/post/${post.id}`} data-testid={`link-post-${post.id}`}>
        <div className="flex">
          <div className="flex flex-col items-center gap-1 p-3 bg-muted/30">
            <button 
              className="p-1 rounded hover:bg-muted" 
              onClick={(e) => handleVote(e, 1)}
              data-testid={`button-upvote-${post.id}`}
            >
              <ArrowBigUp className={`w-5 h-5 ${post.userVote === 1 ? "text-primary fill-primary" : "text-muted-foreground"}`} />
            </button>
            <span className="text-sm font-medium" data-testid={`text-score-${post.id}`}>{post.voteScore}</span>
            <button 
              className="p-1 rounded hover:bg-muted" 
              onClick={(e) => handleVote(e, -1)}
              data-testid={`button-downvote-${post.id}`}
            >
              <ArrowBigDown className={`w-5 h-5 ${post.userVote === -1 ? "text-blue-500 fill-blue-500" : "text-muted-foreground"}`} />
            </button>
          </div>
          <div className="flex-1 p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2 flex-wrap">
              <span>Posted by u/{post.author?.firstName || "Anonymous"}</span>
              <span>•</span>
              <span>{formatTimeAgo(post.createdAt)}</span>
              {post.isPinned && (
                <>
                  <span>•</span>
                  <Badge variant="secondary" className="text-xs">
                    <Pin className="w-3 h-3 mr-1" />
                    Pinned
                  </Badge>
                </>
              )}
            </div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-lg line-clamp-2" data-testid={`text-title-${post.id}`}>
                {post.title}
              </h3>
              {isModerator && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.preventDefault()}>
                    <Button variant="ghost" size="icon" className="shrink-0" data-testid={`button-post-menu-${post.id}`}>
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); pinMutation.mutate(); }}>
                      <Pin className="w-4 h-4 mr-2" />
                      {post.isPinned ? "Unpin Post" : "Pin Post"}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem 
                      className="text-destructive" 
                      onClick={(e) => { e.stopPropagation(); removeMutation.mutate(); }}
                    >
                      <Shield className="w-4 h-4 mr-2" />
                      Remove Post
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            {post.content && (
              <p className="text-sm text-muted-foreground line-clamp-3 mt-2">
                {post.content}
              </p>
            )}
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-3">
              <div className="flex items-center gap-1">
                <MessageSquare className="w-4 h-4" />
                <span data-testid={`text-comments-${post.id}`}>{post.commentCount} comments</span>
              </div>
            </div>
          </div>
        </div>
      </Link>
    </Card>
  );
}

function PostsLoading() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <Card key={i} className="p-4">
          <div className="flex gap-4">
            <div className="flex flex-col items-center gap-2">
              <Skeleton className="w-6 h-6" />
              <Skeleton className="w-4 h-4" />
              <Skeleton className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <Skeleton className="h-4 w-48 mb-2" />
              <Skeleton className="h-6 w-full mb-2" />
              <Skeleton className="h-4 w-3/4 mb-4" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <Card className="p-12 text-center">
      <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-muted-foreground mb-4">{description}</p>
      {action}
    </Card>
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
