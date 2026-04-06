# Phenix Backend - Agentic Insurance AI System

Phenix is an AI-driven insurance claims processing platform with an agentic architecture that provides traceable, explainable, and autonomous decision-making.

## Architecture

- **Framework**: NestJS (Node.js/TypeScript)
- **Database**: PostgreSQL (multi-tenant with per-tenant schemas)
- **Vector Search**: Google Vertex AI Search (embeddings & semantic search)
- **Cache/Queue**: Redis (Bull queues for async processing)
- **Storage**: Google Cloud Storage (evidence files + agent decisions)
- **AI**: ElevenLabs Voice AI + OpenAI (embeddings & reasoning)
- **Real-time**: Socket.io for WebSocket connections

## Core Features

- 🤖 **Agentic Architecture**: Autonomous agents (Voice, Action, Evaluation, Policy) with full decision traceability
- 🎙️ **Voice AI Integration**: ElevenLabs conversational AI (Sophie)
- 📄 **Evidence Validation**: Automated document/image validation with embedding-based deduplication
- 👥 **Multi-tenancy**: Per-tenant schema isolation
- 📊 **Admin Monitoring**: Real-time conversation monitoring and intervention (Olivia)
- 🔍 **Decision Tracing**: Complete DAG reconstruction of agent reasoning
- 🔐 **Security**: JWT auth + demo token system for guest access
- 📡 **Event System**: Event-driven architecture with EventEmitter2 + Redis Streams

## 🚀 Quick Start

### Start All Services

```bash
# Start PostgreSQL, Redis, and App
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f app
```

### Test Event System

```bash
# Run complete event system test
docker-compose exec app sh -c "cd /app && npx ts-node scripts/test-event-system-complete.ts"

# Check events in Redis
docker-compose exec redis redis-cli XLEN phenix:events
```

### Stop Services

```bash
# Stop all services
docker-compose stop

# Stop and remove containers
docker-compose down
```

**For detailed commands, see:**
- `RUN_COMMANDS.md` - Complete command reference
- `QUICK_START.md` - Quick reference card

## Project Structure

```
src/
├── modules/
│   ├── agents/          # Agent system (Voice, Action, Evaluation agents)
│   ├── decisions/       # Decision logging and graph reconstruction
│   ├── tools/           # Agent tools (retrieval, validation, memory, action)
│   ├── policies/        # Organizational policies & RAG
│   ├── embeddings/      # Vector embeddings & similarity search
│   ├── auth/            # Authentication & authorization
│   ├── tenant/          # Multi-tenancy management
│   ├── claims/          # Insurance claims domain
│   ├── voice/           # Voice/conversation management
│   ├── action/          # Action orchestration
│   └── memory/          # Session & user memory
├── shared/
│   ├── database/        # DB connection, migrations, base repositories
│   ├── events/          # Event bus & schemas
│   ├── guards/          # Auth, tenant, admin guards
│   ├── interceptors/    # Logging, correlation-id
│   └── types/           # Shared TypeScript types
└── infrastructure/
    ├── queue/           # Redis queue & job processing
    ├── storage/         # Google Cloud Storage client
    └── ai/              # AI provider integrations
```

## 📚 Documentation

- **[Quick Start Guide](docs/QUICK_START.md)** - Get running in 5 minutes
- **[Development Guide](docs/DEVELOPMENT.md)** - Development workflow and best practices
- **[Database Schema](docs/DATABASE_SCHEMA.md)** - Complete ERD and table documentation
- **[Multi-Tenancy](docs/MULTI_TENANCY.md)** - Schema-per-tenant architecture explained
- **[Status & Roadmap](docs/STATUS.md)** - Current implementation status and phases

### Architecture Documentation

- **[Backend Plan](docs/architecture/PHENIX_BACKEND_PLAN.md)** - Modular monolith architecture plan
- **[Migration Plan](docs/architecture/PHENIX_MIGRATION_PLAN.md)** - Supabase to NestJS migration strategy
- **[Agentic Architecture](docs/architecture/AGENTIC_ARCHITECTURE_ADDENDUM.md)** - Agent system implementation details

## Getting Started

### Prerequisites

- Docker & Docker Compose
- Node.js 20+ (if running locally without Docker)
- PostgreSQL 15+
- Redis 7+
- Google Cloud account (for Vertex AI Search & Cloud Storage)

### Quick Start

See **[docs/QUICK_START.md](docs/QUICK_START.md)** for detailed setup instructions.

**TL;DR**:
```bash
# Install dependencies
npm install

# Initialize database
psql -U postgres -d phenix -f schema/00-init.sql

# Create first tenant
./schema/04-create-tenant.sh demo-insurance "Demo Insurance Company"

# Load seed data (optional)
psql -U postgres -d phenix -f schema/05-seed-data.sql

# Start services
docker-compose up -d
```

**Access**:
- API: http://localhost:3000
- API Docs: http://localhost:3000/api/docs
- PgAdmin: http://localhost:5050

### Local Development (without Docker)

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Setup database**:
   ```bash
   # Ensure PostgreSQL is running
   createdb phenix
   ```

3. **Run migrations**:
   ```bash
   npm run migration:run
   ```

4. **Start development server**:
   ```bash
   npm run start:dev
   ```

## Environment Variables

See `.env.example` for all required environment variables. Key variables:

- `DATABASE_*`: PostgreSQL connection
- `REDIS_*`: Redis connection
- `JWT_SECRET`: JWT signing secret
- `ELEVENLABS_API_KEY`: ElevenLabs API key
- `OPENAI_API_KEY`: OpenAI API key
- `GCS_BUCKET_NAME`: Google Cloud Storage bucket
- `FRONTEND_URL`: Frontend URL for CORS

## API Documentation

Once running, access Swagger API documentation at:
```
http://localhost:3000/api/docs
```

## Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Database Migrations

```bash
# Generate migration
npm run migration:generate -- -n MigrationName

# Run migrations
npm run migration:run

# Revert last migration
npm run migration:revert
```

## Scripts

- `npm run start` - Start production server
- `npm run start:dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier

## Agent System

Phenix uses an agentic architecture where autonomous agents make decisions:

- **Voice Agent (Sophie)**: Primary user interface, conversational reasoning
- **Evaluation Agent**: Evidence analysis, embedding generation, validation
- **Action Agent**: Backend orchestration, data updates
- **Policy Agent**: Policy management and retrieval

All agent decisions are indexed in `agent_decisions` table with full content stored in GCS, enabling complete traceability and explainability.

## Architecture Principles

1. **Data-First**: Data accuracy and integrity are paramount
2. **Modular Boundaries**: Clear separation between modules
3. **Event-Driven**: All significant actions emit events
4. **Multi-Tenant**: Schema-per-tenant isolation
5. **Traceable**: Every AI decision can be audited and replayed

## Contributing

1. Create feature branch: `git checkout -b feat/your-feature`
2. Follow commit conventions (Conventional Commits)
3. Write tests for new features
4. Run linters: `npm run lint`
5. Submit pull request

## License

Proprietary - Phenix Team
