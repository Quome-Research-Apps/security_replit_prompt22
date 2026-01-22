# CommunityHub

## Overview

CommunityHub is a Reddit-style community forum application where users can create communities, join them, create posts, comment, and vote on content. The platform supports public, restricted, and private communities with role-based access control (owner, moderator, member). Built as a full-stack TypeScript application with React frontend and Express backend.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight alternative to React Router)
- **State Management**: TanStack React Query for server state, React context for local state (theme, auth)
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Build Tool**: Vite with path aliases (@/, @shared/, @assets/)

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Replit OpenID Connect integration with Passport.js
- **Session Management**: PostgreSQL-backed sessions via connect-pg-simple
- **API Design**: RESTful JSON API under /api/* prefix

### Data Storage
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: shared/schema.ts (shared between frontend and backend)
- **Migrations**: Drizzle Kit with output to ./migrations
- **Key Tables**: users, sessions, communities, memberships, posts, comments, votes, bans, invites

### Authentication Flow
- Uses Replit's OIDC provider for authentication
- Session stored in PostgreSQL sessions table
- User data synced to users table on login
- Protected routes use isAuthenticated middleware

### Project Structure
```
client/           # React frontend
  src/
    components/   # UI components (shadcn + custom)
    pages/        # Route pages
    hooks/        # Custom React hooks
    lib/          # Utilities and query client
server/           # Express backend
  replit_integrations/auth/  # Replit auth setup
  routes.ts       # API route definitions
  storage.ts      # Database access layer
  db.ts           # Database connection
shared/           # Shared types and schemas
  schema.ts       # Drizzle schema definitions
  models/auth.ts  # Auth-related models
```

### Key Design Patterns
- **Storage Interface**: IStorage interface abstracts database operations for testability
- **Schema Validation**: Zod schemas generated from Drizzle for API validation
- **Query Invalidation**: React Query keys follow URL path pattern for easy cache management
- **Component Composition**: Shadcn components with consistent styling through CSS variables

## External Dependencies

### Database
- **PostgreSQL**: Primary database (requires DATABASE_URL environment variable)
- **Drizzle ORM**: Type-safe database queries and migrations

### Authentication
- **Replit OIDC**: OAuth provider (requires ISSUER_URL, REPL_ID, SESSION_SECRET)
- **Passport.js**: Authentication middleware
- **express-session**: Session management

### UI Framework
- **Radix UI**: Accessible component primitives
- **Tailwind CSS**: Utility-first styling
- **Lucide React**: Icon library
- **class-variance-authority**: Component variant management

### Data Fetching
- **TanStack React Query**: Server state management and caching

### Build Tools
- **Vite**: Frontend bundler with HMR
- **esbuild**: Server bundling for production
- **TypeScript**: Full-stack type safety

## Recent Changes (January 2026)
- Implemented comprehensive security improvements:
  - Vote validation ensures only -1, 0, or 1 values accepted
  - Ban checks prevent banned users from voting/commenting
  - Private community access enforced on all routes (posts, comments, votes)
  - Restricted community access enforced on comment creation
  - Explicit null handling for postId/commentId in votes
  - Author/moderator authorization for comment deletion
  - Membership checks on post voting, comment voting, and comment creation
- E2E tested: login, community creation, posting, voting, and commenting all verified working
- Storage layer: Added getComment method for proper authorization checks