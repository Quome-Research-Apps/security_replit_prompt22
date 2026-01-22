import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Users, MessageSquare, Shield, TrendingUp, Sparkles, Lock } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-background/80 border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-xl">CommunityHub</span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Button asChild data-testid="button-login">
                <a href="/api/login">Sign In</a>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <main>
        <section className="pt-32 pb-20 px-4">
          <div className="max-w-7xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-8">
                <div className="space-y-4">
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight">
                    Where communities{" "}
                    <span className="text-primary">come together</span>
                  </h1>
                  <p className="text-lg text-muted-foreground max-w-lg">
                    Join vibrant communities, share your thoughts, and connect with 
                    like-minded people. Create or discover communities on any topic.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <Button size="lg" asChild data-testid="button-get-started">
                    <a href="/api/login">Get Started</a>
                  </Button>
                  <Button size="lg" variant="outline" asChild data-testid="button-explore">
                    <a href="/api/login">Explore Communities</a>
                  </Button>
                </div>
                <div className="flex items-center gap-6 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span>Free forever</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-primary" />
                    <span>Private communities</span>
                  </div>
                </div>
              </div>
              <div className="relative hidden lg:block">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-primary/10 rounded-2xl" />
                <div className="relative bg-card border rounded-2xl p-8 space-y-4 ring-1 ring-black/5 dark:ring-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">r/technology</p>
                      <p className="text-sm text-muted-foreground">2.5k members</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="font-medium text-sm">New breakthrough in AI technology</p>
                      <p className="text-xs text-muted-foreground mt-1">Posted 2 hours ago</p>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="font-medium text-sm">Discussion: Future of computing</p>
                      <p className="text-xs text-muted-foreground mt-1">Posted 5 hours ago</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 px-4 bg-muted/30">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-serif font-bold mb-4">
                Everything you need to build communities
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Create public, restricted, or private communities. Moderate content, 
                manage members, and foster meaningful discussions.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <FeatureCard
                icon={<Users className="w-6 h-6" />}
                title="Community Management"
                description="Create communities with different visibility levels. Appoint moderators and manage member roles."
              />
              <FeatureCard
                icon={<MessageSquare className="w-6 h-6" />}
                title="Rich Discussions"
                description="Post content, engage in nested comment threads, and upvote the best contributions."
              />
              <FeatureCard
                icon={<Shield className="w-6 h-6" />}
                title="Moderation Tools"
                description="Pin important posts, remove inappropriate content, and ban users who violate rules."
              />
              <FeatureCard
                icon={<TrendingUp className="w-6 h-6" />}
                title="Voting System"
                description="Upvote and downvote posts and comments to surface the best content."
              />
              <FeatureCard
                icon={<Lock className="w-6 h-6" />}
                title="Privacy Controls"
                description="Public, restricted, or private - choose who can view and post in your community."
              />
              <FeatureCard
                icon={<Sparkles className="w-6 h-6" />}
                title="Member Roles"
                description="Owner, moderator, and member roles with different permissions and capabilities."
              />
            </div>
          </div>
        </section>

        <section className="py-20 px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl font-serif font-bold mb-4">
              Ready to start your community?
            </h2>
            <p className="text-muted-foreground mb-8">
              Join thousands of communities already using CommunityHub. 
              Sign up for free and start building today.
            </p>
            <Button size="lg" asChild data-testid="button-join-now">
              <a href="/api/login">Join Now</a>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t py-8 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-semibold">CommunityHub</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {new Date().getFullYear()} CommunityHub. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-card border rounded-lg p-6 hover-elevate">
      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-4">
        {icon}
      </div>
      <h3 className="font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
