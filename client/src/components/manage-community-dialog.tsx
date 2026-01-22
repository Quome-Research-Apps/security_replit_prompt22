import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Users, Shield, UserMinus, UserPlus, Crown, Search } from "lucide-react";
import type { CommunityWithMeta, Membership, Ban, User } from "@shared/schema";

interface ManageCommunityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  community: CommunityWithMeta;
}

export function ManageCommunityDialog({ open, onOpenChange, community }: ManageCommunityDialogProps) {
  const isOwner = community.userRole === "owner";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manage r/{community.name}</DialogTitle>
          <DialogDescription>
            Manage members, moderators, and banned users.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="members" className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="members" className="flex-1" data-testid="tab-members">
              <Users className="w-4 h-4 mr-2" />
              Members
            </TabsTrigger>
            {isOwner && (
              <TabsTrigger value="moderators" className="flex-1" data-testid="tab-moderators">
                <Shield className="w-4 h-4 mr-2" />
                Mods
              </TabsTrigger>
            )}
            <TabsTrigger value="banned" className="flex-1" data-testid="tab-banned">
              <UserMinus className="w-4 h-4 mr-2" />
              Banned
            </TabsTrigger>
          </TabsList>

          <TabsContent value="members" className="mt-4">
            <MembersTab community={community} isOwner={isOwner} />
          </TabsContent>

          {isOwner && (
            <TabsContent value="moderators" className="mt-4">
              <ModeratorsTab community={community} />
            </TabsContent>
          )}

          <TabsContent value="banned" className="mt-4">
            <BannedTab community={community} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function MembersTab({ community, isOwner }: { community: CommunityWithMeta; isOwner: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: members, isLoading } = useQuery<(Membership & { user: User })[]>({
    queryKey: ["/api/communities", community.id, "members"],
    enabled: !!community.id,
  });

  const banMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", `/api/communities/${community.id}/ban`, { userId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", community.id, "members"] });
      queryClient.invalidateQueries({ queryKey: ["/api/communities", community.id, "bans"] });
      toast({ title: "User banned" });
    },
  });

  const promoteMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", `/api/communities/${community.id}/promote`, { userId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", community.id, "members"] });
      toast({ title: "User promoted to moderator" });
    },
  });

  const filteredMembers = members?.filter(m => 
    !searchQuery || 
    m.user?.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.user?.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3">
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-32 mb-1" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search members..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          data-testid="input-search-members"
        />
      </div>

      <div className="space-y-2 max-h-[300px] overflow-y-auto">
        {filteredMembers && filteredMembers.length > 0 ? (
          filteredMembers.map((member) => (
            <div key={member.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={member.user?.profileImageUrl || undefined} />
                  <AvatarFallback>
                    {member.user?.firstName?.[0] || "U"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium text-sm">
                    {member.user?.firstName} {member.user?.lastName}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{member.user?.email}</span>
                    <Badge variant="outline" className="text-xs capitalize">
                      {member.role === "owner" && <Crown className="w-3 h-3 mr-1" />}
                      {member.role === "moderator" && <Shield className="w-3 h-3 mr-1" />}
                      {member.role}
                    </Badge>
                  </div>
                </div>
              </div>
              {member.role !== "owner" && (
                <div className="flex items-center gap-2">
                  {isOwner && member.role !== "moderator" && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => promoteMutation.mutate(member.userId)}
                      disabled={promoteMutation.isPending}
                      data-testid={`button-promote-${member.userId}`}
                    >
                      <Shield className="w-4 h-4" />
                    </Button>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="text-destructive"
                    onClick={() => banMutation.mutate(member.userId)}
                    disabled={banMutation.isPending}
                    data-testid={`button-ban-${member.userId}`}
                  >
                    <UserMinus className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            No members found
          </p>
        )}
      </div>
    </div>
  );
}

function ModeratorsTab({ community }: { community: CommunityWithMeta }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: members, isLoading } = useQuery<(Membership & { user: User })[]>({
    queryKey: ["/api/communities", community.id, "members"],
    enabled: !!community.id,
  });

  const demoteMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", `/api/communities/${community.id}/demote`, { userId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", community.id, "members"] });
      toast({ title: "Moderator demoted to member" });
    },
  });

  const moderators = members?.filter(m => m.role === "moderator" || m.role === "owner");

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3">
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[300px] overflow-y-auto">
      {moderators && moderators.length > 0 ? (
        moderators.map((mod) => (
          <div key={mod.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src={mod.user?.profileImageUrl || undefined} />
                <AvatarFallback>
                  {mod.user?.firstName?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium text-sm">
                  {mod.user?.firstName} {mod.user?.lastName}
                </p>
                <Badge variant="outline" className="text-xs capitalize">
                  {mod.role === "owner" && <Crown className="w-3 h-3 mr-1" />}
                  {mod.role === "moderator" && <Shield className="w-3 h-3 mr-1" />}
                  {mod.role}
                </Badge>
              </div>
            </div>
            {mod.role === "moderator" && (
              <Button 
                variant="ghost" 
                size="sm"
                className="text-destructive"
                onClick={() => demoteMutation.mutate(mod.userId)}
                disabled={demoteMutation.isPending}
                data-testid={`button-demote-${mod.userId}`}
              >
                Remove Mod
              </Button>
            )}
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground text-center py-4">
          No moderators yet
        </p>
      )}
    </div>
  );
}

function BannedTab({ community }: { community: CommunityWithMeta }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: bans, isLoading } = useQuery<(Ban & { user: User })[]>({
    queryKey: ["/api/communities", community.id, "bans"],
    enabled: !!community.id,
  });

  const unbanMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", `/api/communities/${community.id}/unban`, { userId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/communities", community.id, "bans"] });
      toast({ title: "User unbanned" });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3">
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[300px] overflow-y-auto">
      {bans && bans.length > 0 ? (
        bans.map((ban) => (
          <div key={ban.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src={ban.user?.profileImageUrl || undefined} />
                <AvatarFallback>
                  {ban.user?.firstName?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium text-sm">
                  {ban.user?.firstName} {ban.user?.lastName}
                </p>
                {ban.reason && (
                  <p className="text-xs text-muted-foreground">Reason: {ban.reason}</p>
                )}
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => unbanMutation.mutate(ban.userId)}
              disabled={unbanMutation.isPending}
              data-testid={`button-unban-${ban.userId}`}
            >
              Unban
            </Button>
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground text-center py-4">
          No banned users
        </p>
      )}
    </div>
  );
}
