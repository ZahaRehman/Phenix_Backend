# 🐳 Docker Setup Guide - Phenix Backend

## ✅ Your Environment is Running!

Your Phenix backend is now running locally with Docker. Here's what's active:

### 🎯 Running Services

| Service | Status | Port | URL |
|---------|--------|------|-----|
| **App (Backend API)** | ✅ Running | 3000 | http://localhost:3000 |
| **PostgreSQL** | ✅ Running | 5432 | localhost:5432 |
| **Redis** | ✅ Running | 6379 | localhost:6379 |

### 🔗 Access Points

- **API Base**: http://localhost:3000/api
- **Health Check**: http://localhost:3000/api/health
- **API Documentation (Swagger)**: http://localhost:3000/api/docs
- **PostgreSQL**:
  - Host: `localhost`
  - Port: `5432`
  - User: `postgres`
  - Password: `postgres`
  - Database: `phenix`

---

## 🚀 Quick Commands

### Start All Services
```bash
cd /home/vrpk/Desktop/phenix-backend
docker-compose up -d
```

### Stop All Services
```bash
docker-compose down
```

### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f app
docker-compose logs -f postgres
docker-compose logs -f redis
```

### Restart Services
```bash
# Restart all
docker-compose restart

# Restart specific service
docker-compose restart app
```

### Rebuild After Code Changes
```bash
# If you change package.json or Dockerfile
docker-compose up -d --build

# Note: Code changes in src/ are automatically detected (hot reload)
```

### Check Service Status
```bash
docker-compose ps
```

### Stop and Remove Everything (Clean Slate)
```bash
docker-compose down -v
# This removes containers, networks, AND volumes (database data)
```

---

## 📁 What's in the Docker Setup?

### 1. **App Container** (`phenix-backend`)
- Built from `Dockerfile.dev`
- Runs NestJS in development mode with hot reload
- Source code is mounted as volume (changes detected automatically)
- Connects to PostgreSQL and Redis

### 2. **PostgreSQL Container** (`phenix-postgres`)
- PostgreSQL 15 Alpine
- Initializes with `scripts/init-db.sql`
- Data persisted in Docker volume `postgres-data`
- Health checks enabled

### 3. **Redis Container** (`phenix-redis`)
- Redis 7 Alpine
- Used for caching and Bull queues (when implemented)
- Data persisted in Docker volume `redis-data`

---

## 🛠️ Development Workflow

### Making Code Changes
1. Edit files in `src/` directory
2. Changes are automatically detected and app reloads
3. Check logs: `docker-compose logs -f app`

### Adding npm Packages
```bash
# Method 1: Rebuild container (recommended)
docker-compose down
# Add package to package.json
docker-compose up -d --build

# Method 2: Install inside container
docker-compose exec app npm install <package-name>
```

### Database Migrations
```bash
# Generate migration
docker-compose exec app npm run migration:generate -- -n MigrationName

# Run migrations
docker-compose exec app npm run migration:run

# Revert migration
docker-compose exec app npm run migration:revert
```

### Access Database Directly
```bash
# Using psql from host (if installed)
psql -h localhost -U postgres -d phenix

# Using psql inside container
docker-compose exec postgres psql -U postgres -d phenix
```

### Access Redis CLI
```bash
docker-compose exec redis redis-cli
```

---

## 🔧 Configuration

### Environment Variables
Environment variables are configured in `.env` file and docker-compose.yml:

**Key Variables:**
- `NODE_ENV=development`
- `DATABASE_HOST=postgres` (container name)
- `REDIS_HOST=redis` (container name)
- `PORT=3000`

To modify:
1. Edit `.env` file
2. Restart services: `docker-compose restart`

### Ports
If you need to change ports (e.g., if 3000 is already in use):

Edit `docker-compose.yml`:
```yaml
services:
  app:
    ports:
      - '3001:3000'  # Change host port to 3001
```

Then restart: `docker-compose up -d`

---

## 🐛 Troubleshooting

### App Container Keeps Restarting
```bash
# Check logs
docker-compose logs app

# Common issues:
# - TypeScript compilation errors
# - Missing dependencies (rebuild: docker-compose up -d --build)
# - Database connection issues
```

### Database Connection Errors
```bash
# Ensure PostgreSQL is healthy
docker-compose ps

# Should show "Up (healthy)" for postgres
# If not, check logs:
docker-compose logs postgres
```

### Port Already in Use
```bash
# Check what's using the port
sudo lsof -i :3000

# Either stop that service or change port in docker-compose.yml
```

### Can't Connect to Database from Host
Make sure you're using `localhost` as host, not `postgres`:
- Inside containers: use `postgres` as host
- From host machine: use `localhost` as host

### Permission Issues
```bash
# If you encounter permission errors
sudo chown -R $USER:$USER /home/vrpk/Desktop/phenix-backend
```

### Clean Restart
```bash
# Nuclear option - remove everything and start fresh
docker-compose down -v
docker-compose up -d --build
```

---

## 📊 Monitoring

### Watch Real-time Logs
```bash
# All services with colors
docker-compose logs -f --tail=100

# Just the app
docker-compose logs -f --tail=100 app
```

### Container Resources
```bash
# View resource usage
docker stats phenix-backend phenix-postgres phenix-redis
```

### Database Size
```bash
docker-compose exec postgres psql -U postgres -d phenix -c "SELECT pg_size_pretty(pg_database_size('phenix'));"
```

---

## 🎯 Next Steps

1. **Setup API Keys** (for full functionality)
   - Edit `.env` file
   - Add your `ELEVENLABS_API_KEY`
   - Add your `OPENAI_API_KEY`
   - Add your `GCP_PROJECT_ID` and `GCS_BUCKET_NAME`
   - Restart: `docker-compose restart app`

2. **Run Database Migrations** (when ready)
   ```bash
   docker-compose exec app npm run migration:run
   ```

3. **Test the API**
   ```bash
   # Health check
   curl http://localhost:3000/api/health

   # API info
   curl http://localhost:3000/api
   ```

4. **Access Swagger Docs**
   - Open browser: http://localhost:3000/api/docs

5. **Start Building**
   - Implement modules in `src/modules/`
   - Follow the architecture patterns in `.cursorrules`

---

## 📝 Notes

- **Hot Reload**: Enabled by default. Code changes are automatically detected.
- **Data Persistence**: PostgreSQL and Redis data persists in Docker volumes.
- **Worker Service**: Commented out until background job processing is implemented.
- **Vector Extension**: PostgreSQL vector extension (pgvector) is commented out. To enable, change docker-compose postgres image to `pgvector/pgvector:pg15`.

---

## 🆘 Need Help?

- **Documentation**: See `docs/` folder
- **Quick Start**: `docs/QUICK_START.md`
- **Development Guide**: `docs/DEVELOPMENT.md`
- **Architecture**: `docs/architecture/`
- **Database Schema**: `docs/DATABASE_SCHEMA.md`

---

## 🎉 You're All Set!

Your Phenix backend is now running locally with Docker. Start developing! 🚀

**Test it:**
```bash
curl http://localhost:3000/api/health
```

**Expected response:**
```json
{"status":"ok","timestamp":"2025-10-30T15:40:46.138Z"}
```
