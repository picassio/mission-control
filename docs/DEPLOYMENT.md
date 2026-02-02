# Mission Control Deployment Guide

## Overview

This guide covers deploying Mission Control with Supabase self-hosted backend.

## Prerequisites

- Docker & Docker Compose
- Node.js 18+ or Bun
- Git

## Architecture

```
┌─────────────────┐     ┌──────────────────────────────┐
│  React Frontend │────▶│  Supabase Self-Hosted        │
│  (Vite/Nginx)   │     │  - PostgreSQL                │
│  Port 3000      │     │  - Auth (GoTrue)             │
└─────────────────┘     │  - REST API (PostgREST)      │
                        │  - Realtime (WebSocket)      │
                        │  Port 8000 (Kong Gateway)    │
                        └──────────────────────────────┘
```

## Quick Start (Development)

### 1. Clone Repository

```bash
git clone https://github.com/your-org/mission-control.git
cd mission-control
```

### 2. Start Supabase

```bash
# Clone Supabase Docker setup
git clone --depth 1 https://github.com/supabase/supabase ~/supabase-docker
cd ~/supabase-docker/docker

# Configure
cp .env.example .env

# Generate secure secrets
JWT_SECRET=$(openssl rand -base64 32 | tr -d '/+=')
POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=' | head -c 32)

# Update .env with generated secrets
sed -i "s|JWT_SECRET=.*|JWT_SECRET=${JWT_SECRET}|" .env
sed -i "s|POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=${POSTGRES_PASSWORD}|" .env

# Generate proper JWT keys
./generate-keys.sh  # Or manually create JWT tokens

# Start services
docker compose up -d
```

### 3. Run Migrations

```bash
# Connect to database and run migrations
docker exec -i supabase-db psql -U postgres -d postgres < /path/to/mission-control/supabase/migrations/001_initial_schema.sql
docker exec -i supabase-db psql -U postgres -d postgres < /path/to/mission-control/supabase/migrations/002_enable_realtime.sql
docker exec -i supabase-db psql -U postgres -d postgres < /path/to/mission-control/supabase/migrations/003_rls_policies.sql
docker exec -i supabase-db psql -U postgres -d postgres < /path/to/mission-control/supabase/migrations/004_seed_agents.sql
```

### 4. Configure Frontend

```bash
cd mission-control

# Create environment file
cat > .env.local << EOF
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
EOF
```

### 5. Start Development Server

```bash
bun install
bun run dev
```

## Production Deployment

### 1. Server Requirements

| Resource | Minimum | Recommended |
|----------|---------|-------------|
| CPU | 2 cores | 4 cores |
| RAM | 4 GB | 8 GB |
| Disk | 20 GB | 50 GB SSD |
| OS | Ubuntu 22.04 | Ubuntu 22.04 |

### 2. Supabase Production Setup

```bash
# Clone Supabase
git clone --depth 1 https://github.com/supabase/supabase /opt/supabase
cd /opt/supabase/docker

# Production configuration
cp .env.example .env

# Generate secure credentials
JWT_SECRET=$(openssl rand -base64 32 | tr -d '/+=')
POSTGRES_PASSWORD=$(openssl rand -base64 32 | tr -d '/+=')
DASHBOARD_PASSWORD=$(openssl rand -base64 16 | tr -d '/+=')

# Update .env
cat >> .env << EOF
JWT_SECRET=${JWT_SECRET}
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
DASHBOARD_PASSWORD=${DASHBOARD_PASSWORD}
SITE_URL=https://mission-control.yourdomain.com
API_EXTERNAL_URL=https://api.mission-control.yourdomain.com
ENABLE_EMAIL_AUTOCONFIRM=false
EOF

# Generate JWT tokens
# ... (use the JWT generation script or online tool)

# Start with production profile
docker compose -f docker-compose.yml up -d
```

### 3. SSL/TLS Configuration

Using Nginx as reverse proxy:

```nginx
# /etc/nginx/sites-available/mission-control
server {
    listen 443 ssl http2;
    server_name mission-control.yourdomain.com;
    
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # Frontend
    location / {
        root /var/www/mission-control;
        try_files $uri $uri/ /index.html;
    }
}

server {
    listen 443 ssl http2;
    server_name api.mission-control.yourdomain.com;
    
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # Supabase API
    location / {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### 4. Build Frontend

```bash
cd mission-control

# Production build
bun run build

# Deploy to server
rsync -avz dist/ server:/var/www/mission-control/
```

### 5. Environment Variables

```bash
# Production .env
VITE_SUPABASE_URL=https://api.mission-control.yourdomain.com
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Docker Deployment

### Full Stack Docker Compose

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  frontend:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "3000:80"
    environment:
      - VITE_SUPABASE_URL=http://kong:8000
    depends_on:
      - kong

  # Include Supabase services
  # ... (from supabase docker-compose.yml)
```

### Dockerfile

```dockerfile
# Build stage
FROM oven/bun:1 as build
WORKDIR /app
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

# Production stage
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## Database Migrations

### Running Migrations

```bash
# Development
docker exec -i supabase-db psql -U postgres -d postgres < migration.sql

# Production (with password)
PGPASSWORD=$POSTGRES_PASSWORD psql -h localhost -p 5433 -U postgres -d postgres < migration.sql
```

### Rolling Back

```bash
# Create rollback migration
cat > rollback.sql << EOF
-- Rollback migration 004
DELETE FROM agents WHERE session_key LIKE 'agent:main:%';
DELETE FROM config;
EOF

docker exec -i supabase-db psql -U postgres -d postgres < rollback.sql
```

## Backup & Restore

### Automated Backups

```bash
#!/bin/bash
# /opt/scripts/backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR=/var/backups/mission-control

# Database backup
docker exec supabase-db pg_dump -U postgres mission_control > $BACKUP_DIR/db_$DATE.sql

# Compress
gzip $BACKUP_DIR/db_$DATE.sql

# Keep last 7 days
find $BACKUP_DIR -name "*.gz" -mtime +7 -delete
```

### Restore from Backup

```bash
gunzip -c backup.sql.gz | docker exec -i supabase-db psql -U postgres -d postgres
```

## Monitoring

### Health Checks

```bash
# Check all services
curl -s http://localhost:8000/health

# Check auth
curl -s http://localhost:8000/auth/v1/health

# Check database
docker exec supabase-db pg_isready -U postgres
```

### Logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f auth
docker compose logs -f rest
docker compose logs -f realtime
```

## Troubleshooting

### Common Issues

1. **Auth not working**
   - Check JWT_SECRET matches across services
   - Verify ANON_KEY and SERVICE_ROLE_KEY are valid JWTs

2. **Realtime not connecting**
   - Check WebSocket upgrade in nginx config
   - Verify realtime service is healthy

3. **Database connection refused**
   - Check POSTGRES_HOST is correct (use `db` for internal)
   - Verify password matches

### Debug Mode

```bash
# Enable debug logging
docker compose down
DEBUG=* docker compose up
```

## Security Checklist

- [ ] Change all default passwords
- [ ] Generate new JWT secret
- [ ] Enable SSL/TLS
- [ ] Configure firewall (only expose 80/443)
- [ ] Set up automated backups
- [ ] Enable audit logging
- [ ] Review RLS policies
- [ ] Disable Studio in production (or secure it)
