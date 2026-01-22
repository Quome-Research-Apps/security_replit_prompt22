import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Users, Globe, Lock, Search, ChevronRight } from "lucide-react";
import { Header } from "@/components/header";
import { CreateCommunityDialog } from "@/components/create-community-dialog";
import type { CommunityWithMeta } from "@shared/schema";

export default function CommunitiesPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: communities, isLoading } = useQuery<CommunityWithMeta[]>({
    queryKey: ["/api/communities"],
  });

  const filteredCommunities = communities?.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getVisibilityIcon = (visibility: string) => {
    switch (visibility) {
      case "public":
        return <Globe className="w-3 h-3" />;
      case "restricted":
        return <Users className="w-3 h-3" />;
      case "private":
        return <Lock className="w-3 h-3" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
          <h1 className="text-2xl font-bold">Communities</h1>
          <Button onClick={() => setCreateOpen(true)} data-testid="button-create-community">
            <Plus className="w-4 h-4 mr-2" />
            Create Community
          </Button>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search communities..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search-communities"
          />
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className="p-4">
                <div className="flex items-center gap-4">
                  <Skeleton className="w-12 h-12 rounded-full" />
                  <div className="flex-1">
                    <Skeleton className="h-5 w-32 mb-2" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : filteredCommunities && filteredCommunities.length > 0 ? (
          <div className="space-y-3">
            {filteredCommunities.map((community) => (
              <Link
                key={community.id}
                href={`/c/${community.name}`}
                data-testid={`link-community-${community.name}`}
              >
                <Card className="p-4 hover-elevate">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Users className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-semibold" data-testid={`text-name-${community.name}`}>
                          r/{community.name}
                        </h2>
                        <Badge variant="secondary" className="text-xs">
                          {getVisibilityIcon(community.visibility)}
                          <span className="ml-1 capitalize">{community.visibility}</span>
                        </Badge>
                        {community.isMember && (
                          <Badge variant="outline" className="text-xs">
                            Joined
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {community.description || "No description"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {community.memberCount} members
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card className="p-12 text-center">
            <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-semibold text-lg mb-2">
              {searchQuery ? "No communities found" : "No communities yet"}
            </h3>
            <p className="text-muted-foreground mb-4">
              {searchQuery
                ? "Try a different search term"
                : "Be the first to create a community!"}
            </p>
            {!searchQuery && (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Community
              </Button>
            )}
          </Card>
        )}
      </main>

      <CreateCommunityDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
