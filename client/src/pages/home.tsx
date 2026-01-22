import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { 
  Plus, TrendingUp, Clock, Users, MessageSquare, 
  ArrowBigUp, ArrowBigDown, ChevronRight, Pin
} from "lucide-react";
import { Header } from "@/components/header";
import { CreateCommunityDialog } from "@/components/create-community-dialog";
import { CreatePostDialog } from "@/components/create-post-dialog";
import type { CommunityWithMeta, PostWithMeta } from "@shared/schema";

export default function Home() {
  const [createCommunityOpen, setCreateCommunityOpen] = useState(false);
  const [createPostOpen, setCreatePostOpen] = useState(false);

  const { data: posts, isLoading: postsLoading } = useQuery<PostWithMeta[]>({
    queryKey: ["/api/posts"],
  });

  const { data: communities, isLoading: communitiesLoading } = useQuery<CommunityWithMeta[]>({
    queryKey: ["/api/communities"],
  });

  const { data: myCommunities } = useQuery<CommunityWithMeta[]>({
    queryKey: ["/api/communities/joined"],
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h1 className="text-2xl font-bold">Feed</h1>
              <Button onClick={() => setCreatePostOpen(true)} data-testid="button-create-post">
                <Plus className="w-4 h-4 mr-2" />
                Create Post
              </Button>
            </div>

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
                    <PostCard key={post.id} post={post} />
                  ))
                ) : (
                  <EmptyState 
                    title="No posts yet"
                    description="Be the first to create a post!"
                    action={
                      <Button onClick={() => setCreatePostOpen(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create Post
                      </Button>
                    }
                  />
                )}
              </TabsContent>
              <TabsContent value="new" className="mt-4 space-y-3">
                {postsLoading ? (
                  <PostsLoading />
                ) : posts && posts.length > 0 ? (
                  [...posts].reverse().map((post) => (
                    <PostCard key={post.id} post={post} />
                  ))
                ) : (
                  <EmptyState 
                    title="No posts yet"
                    description="Be the first to create a post!"
                  />
                )}
              </TabsContent>
            </Tabs>
          </div>

          <div className="space-y-4">
            <Card className="p-4">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="font-semibold">Your Communities</h2>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={() => setCreateCommunityOpen(true)}
                  data-testid="button-create-community"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {myCommunities && myCommunities.length > 0 ? (
                <div className="space-y-2">
                  {myCommunities.slice(0, 5).map((community) => (
                    <Link
                      key={community.id}
                      href={`/c/${community.name}`}
                      className="flex items-center gap-3 p-2 rounded-md hover-elevate"
                      data-testid={`link-community-${community.name}`}
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">r/{community.name}</p>
                        <p className="text-xs text-muted-foreground">{community.memberCount} members</p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  You haven't joined any communities yet.
                </p>
              )}
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="font-semibold">Popular Communities</h2>
                <Link href="/communities" className="text-sm text-primary hover:underline">
                  View All
                </Link>
              </div>
              {communitiesLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-2">
                      <Skeleton className="w-8 h-8 rounded-full" />
                      <div className="flex-1">
                        <Skeleton className="h-4 w-24 mb-1" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : communities && communities.length > 0 ? (
                <div className="space-y-2">
                  {communities.slice(0, 5).map((community) => (
                    <Link
                      key={community.id}
                      href={`/c/${community.name}`}
                      className="flex items-center gap-3 p-2 rounded-md hover-elevate"
                      data-testid={`link-popular-community-${community.name}`}
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">r/{community.name}</p>
                        <p className="text-xs text-muted-foreground">{community.memberCount} members</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No communities yet. Create one!
                </p>
              )}
            </Card>
          </div>
        </div>
      </main>

      <CreateCommunityDialog open={createCommunityOpen} onOpenChange={setCreateCommunityOpen} />
      <CreatePostDialog open={createPostOpen} onOpenChange={setCreatePostOpen} communities={myCommunities || []} />
    </div>
  );
}

function PostCard({ post }: { post: PostWithMeta }) {
  return (
    <Card className="overflow-hidden hover-elevate">
      <Link href={`/c/${post.community?.name}/post/${post.id}`} data-testid={`link-post-${post.id}`}>
        <div className="flex">
          <div className="flex flex-col items-center gap-1 p-3 bg-muted/30">
            <button className="p-1 rounded hover:bg-muted" data-testid={`button-upvote-${post.id}`}>
              <ArrowBigUp className={`w-5 h-5 ${post.userVote === 1 ? "text-primary fill-primary" : "text-muted-foreground"}`} />
            </button>
            <span className="text-sm font-medium" data-testid={`text-score-${post.id}`}>{post.voteScore}</span>
            <button className="p-1 rounded hover:bg-muted" data-testid={`button-downvote-${post.id}`}>
              <ArrowBigDown className={`w-5 h-5 ${post.userVote === -1 ? "text-blue-500 fill-blue-500" : "text-muted-foreground"}`} />
            </button>
          </div>
          <div className="flex-1 p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2 flex-wrap">
              <Link 
                href={`/c/${post.community?.name}`} 
                className="font-medium text-foreground hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                r/{post.community?.name}
              </Link>
              <span>•</span>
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
            <h3 className="font-semibold text-lg mb-2 line-clamp-2" data-testid={`text-title-${post.id}`}>
              {post.title}
            </h3>
            {post.content && (
              <p className="text-sm text-muted-foreground line-clamp-3 mb-3">
                {post.content}
              </p>
            )}
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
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
