# Easy Reachout AI

Your personal job hunt organizer with AI-powered assistance.

## Prerequisites

- **Node.js** 22.12+ or 24+ ([Download](https://nodejs.org/))
- **pnpm** 8.0 or higher (Install: `npm install -g pnpm`)
- **Docker** (Optional, for local PostgreSQL database)

Verify your installations:
```bash
node --version  # Should be 22.12+ or 24+
pnpm --version  # Should be >= 8.0.0
docker --version
```

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd EasyReachOut-AI
pnpm install
```

### 2. Environment Configuration

Copy the example environment files:
```bash
# Backend environment (Prisma needs this in apps/api directory)
cp apps/api/.env.example apps/api/.env

# Frontend environment (optional - uses localhost:3001 by default)
cp apps/web/.env.local.example apps/web/.env.local
```

Edit `apps/api/.env` and configure your database:

**Option A: Local Docker Compose (Recommended for development)**
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/easyreachout?schema=public"
```

**Option B: Supabase PostgreSQL**
```env
# Get from: Supabase Dashboard > Project Settings > Database > Connection String
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
```

Generate three different secrets by running this three times:
```bash
openssl rand -base64 32
```

Add them to `apps/api/.env` (keep the `1:` in front of the last one):
```env
JWT_SECRET=<first-secret>
JWT_REFRESH_SECRET=<second-secret>
AI_KEY_ENC_KEYS=1:<third-secret>
```

### 3. Start Database

**Option A: Local Docker Compose**
```bash
pnpm db:up
```

**Option B: Supabase**
1. Create a project at [supabase.com](https://supabase.com/)
2. Get connection strings from Project Settings > Database
3. Use the pooled connection for `DATABASE_URL`
4. Use the direct connection for `DIRECT_URL` (migrations only)

### 4. Run Migrations

```bash
pnpm db:migrate
```

### 5. Start Development Servers

```bash
# First time: build the API
pnpm --filter api build

# Then start all services
pnpm dev
```

This starts all services in parallel:
- **API Server**: http://localhost:3001
- **Web Client**: http://localhost:3000
- **Shared Package**: Watch mode for changes

## Available Scripts

### Development

- `pnpm dev` - Start all development servers in parallel
- `pnpm build` - Build all packages
- `pnpm lint` - Lint all packages
- `pnpm format` - Format code with Prettier

### Database Management

- `pnpm db:up` - Start PostgreSQL in Docker
- `pnpm db:down` - Stop PostgreSQL container
- `pnpm db:migrate` - Run Prisma migrations
- `pnpm db:studio` - Open Prisma Studio (database GUI)

### Package-Specific Commands

```bash
# API only
pnpm --filter api dev
pnpm --filter api build
pnpm --filter api test

# Web only
pnpm --filter web dev
pnpm --filter web build
pnpm --filter web lint

# Shared package only
pnpm --filter shared dev
pnpm --filter shared build
```

## Project Structure

```
EasyReachOut-AI/
├── apps/
│   ├── api/              # NestJS backend
│   │   ├── src/
│   │   ├── prisma/       # Database schema
│   │   ├── .env.example  # Backend environment template
│   │   └── package.json
│   └── web/              # Next.js frontend
│       ├── src/
│       │   ├── app/      # App Router pages
│       │   └── lib/      # Utilities
│       └── package.json
├── packages/
│   └── shared/           # Shared TypeScript code
│       ├── src/
│       └── package.json
├── docker-compose.yml    # PostgreSQL database
└── pnpm-workspace.yaml   # Monorepo configuration
```

## Expected URLs

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Health Check**: http://localhost:3001/health
- **Prisma Studio**: Run `pnpm db:studio` (usually http://localhost:5555)

## Troubleshooting

### CORS Errors

If you see CORS errors in the browser console:
- Verify the API is running on port 3001
- Check that `NEXT_PUBLIC_API_URL` in `apps/web/.env.local` is set to `http://localhost:3001`
- Ensure the backend CORS configuration allows `http://localhost:3000`

### Database Connection Issues

**Error: "P1001: Can't reach database server"**
- Verify PostgreSQL is running: `docker ps` (should show `easyreachout_postgres`)
- Start the database: `pnpm db:up`
- Check DATABASE_URL in `apps/api/.env` matches your setup

### Missing Environment Variables

**Error: "Environment variable not found: DATABASE_URL"**
- Ensure `.env` file exists in `apps/api/` directory (not workspace root)
- Copy from template: `cp apps/api/.env.example apps/api/.env`
- Add your database connection string

**Error: "Environment validation failed"**
- The lines below the error name each variable that is missing or wrong
- Always required in `apps/api/.env`: `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `AI_KEY_ENC_KEYS`, `AI_KEY_ENC_ACTIVE_VERSION`
- `FRONTEND_URL` is also required in production
- `apps/api/.env.example` explains every variable

### Port Already in Use

**Error: "EADDRINUSE: address already in use :::3001"**
- Another process is using port 3001 or 3000
- Find and kill the process:
  ```bash
  # Windows
  netstat -ano | findstr :3001
  taskkill /PID <PID> /F
  
  # macOS/Linux
  lsof -ti:3001 | xargs kill -9
  ```

### Prisma Client Not Generated

**Error: "@prisma/client did not initialize yet"**
- Generate the Prisma client: `pnpm --filter api prisma:generate`
- Rebuild the API: `pnpm --filter api build`

### TypeScript Errors in Shared Package

**Error: "Cannot find module '@easy-reachout-ai/shared'"**
- Build the shared package first: `pnpm --filter shared build`
- Or run in watch mode: `pnpm --filter shared dev`

## Supabase Setup (Alternative to Docker)

1. **Create a Supabase Project**
   - Visit [supabase.com](https://supabase.com/) and create an account
   - Create a new project and choose a region

2. **Get Connection Strings**
   - Navigate to: Project Settings > Database > Connection String
   - Copy the "URI" connection string (Transaction mode with pooling)
   - Replace `[YOUR-PASSWORD]` with your database password

3. **Configure Environment Variables**
   ```env
   # Pooled connection for runtime (port 6543)
   DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
   
   # Direct connection for migrations (port 5432)
   DIRECT_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:5432/postgres"
   ```

4. **Update Prisma Schema** (if using DIRECT_URL)
   ```prisma
   datasource db {
     provider  = "postgresql"
     url       = env("DATABASE_URL")
     directUrl = env("DIRECT_URL")
   }
   ```

5. **Run Migrations**
   ```bash
   pnpm db:migrate
   ```

## Contributing

This is Milestone 1 - Project Setup. The foundation is complete with:
- ✅ Monorepo structure with pnpm workspaces
- ✅ NestJS backend with health check endpoint
- ✅ Next.js frontend with Tailwind CSS v4
- ✅ Prisma ORM with PostgreSQL
- ✅ Docker Compose for local development
- ✅ Full-stack health check integration

## License

[Add your license here]

## Releases and the live copy

CI runs lint, all tests and a build on every pull request into `development` or `main`.

To release, merge `development` into `main`, then tag that commit:
```bash
git tag v1.0.0
git push origin v1.0.0
```

The live copy is a separate clone with its own `.env` files and database. Run these there, never in your development folder:
- `pnpm live:update v1.0.0`: back up, switch to that version, build, migrate and restart. Use an older version to go back; database changes stay.
- `pnpm live:start` / `pnpm live:stop`: start or stop the app. Logs are in `logs/`.
- `pnpm live:backup`: save the database to `EasyReachOut-backups` in OneDrive, or to `LIVE_BACKUP_DIR`. The last 30 are kept. Needs Docker.
- `pnpm live:tunnel`: make only `/mcp` public through ngrok.
