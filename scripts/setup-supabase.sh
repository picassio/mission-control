#!/bin/bash
#
# Mission Control - Supabase Setup Script
# Automatically sets up Supabase self-hosted for Mission Control
#

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SUPABASE_DIR="${SUPABASE_DIR:-$HOME/supabase}"
MISSION_CONTROL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5433}"
API_PORT="${API_PORT:-8000}"
STUDIO_PORT="${STUDIO_PORT:-3001}"

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Mission Control - Supabase Setup                   ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check prerequisites
check_prerequisites() {
    echo -e "${YELLOW}Checking prerequisites...${NC}"
    
    local missing=()
    
    if ! command -v docker &> /dev/null; then
        missing+=("docker")
    fi
    
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        missing+=("docker-compose")
    fi
    
    if ! command -v git &> /dev/null; then
        missing+=("git")
    fi
    
    if ! command -v psql &> /dev/null; then
        echo -e "${YELLOW}  ⚠ psql not found - will skip direct DB commands${NC}"
    fi
    
    if [ ${#missing[@]} -gt 0 ]; then
        echo -e "${RED}Missing required tools: ${missing[*]}${NC}"
        echo "Please install them and try again."
        exit 1
    fi
    
    echo -e "${GREEN}  ✓ All prerequisites met${NC}"
}

# Generate secure keys
generate_keys() {
    echo -e "${YELLOW}Generating secure keys...${NC}"
    
    # Generate JWT secret (at least 32 chars)
    JWT_SECRET=$(openssl rand -base64 32 | tr -d '/+=' | cut -c1-40)
    
    # Generate ANON key (JWT with anon role)
    ANON_KEY=$(echo -n '{"role":"anon","iss":"supabase","iat":1700000000,"exp":1900000000}' | \
        openssl base64 -A | tr '+/' '-_' | tr -d '=')
    ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${ANON_KEY}.$(echo -n "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${ANON_KEY}" | \
        openssl dgst -sha256 -hmac "${JWT_SECRET}" -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
    
    # Generate SERVICE_ROLE key (JWT with service_role)
    SERVICE_KEY=$(echo -n '{"role":"service_role","iss":"supabase","iat":1700000000,"exp":1900000000}' | \
        openssl base64 -A | tr '+/' '-_' | tr -d '=')
    SERVICE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${SERVICE_KEY}.$(echo -n "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${SERVICE_KEY}" | \
        openssl dgst -sha256 -hmac "${JWT_SECRET}" -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
    
    # Generate Postgres password
    POSTGRES_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)
    
    # Generate Dashboard password
    DASHBOARD_PASSWORD=$(openssl rand -base64 16 | tr -d '/+=' | cut -c1-16)
    
    echo -e "${GREEN}  ✓ Keys generated${NC}"
}

# Clone or update Supabase
setup_supabase_repo() {
    echo -e "${YELLOW}Setting up Supabase repository...${NC}"
    
    if [ -d "$SUPABASE_DIR" ]; then
        echo "  Supabase directory exists at $SUPABASE_DIR"
        if [ -t 0 ]; then
            read -p "  Update existing installation? [y/N] " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                cd "$SUPABASE_DIR"
                git pull origin master 2>/dev/null || git pull origin main 2>/dev/null || true
            fi
        else
            echo "  Using existing installation (non-interactive mode)"
        fi
    else
        echo "  Cloning Supabase to $SUPABASE_DIR..."
        git clone --depth 1 https://github.com/supabase/supabase.git "$SUPABASE_DIR"
    fi
    
    echo -e "${GREEN}  ✓ Supabase repository ready${NC}"
}

# Configure Supabase environment
configure_supabase() {
    echo -e "${YELLOW}Configuring Supabase...${NC}"
    
    cd "$SUPABASE_DIR/docker"
    
    # Backup existing .env if present
    if [ -f .env ]; then
        cp .env ".env.backup.$(date +%Y%m%d_%H%M%S)"
    fi
    
    # Copy example and configure
    cp .env.example .env
    
    # Update .env with our values
    sed -i "s|POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=${POSTGRES_PASSWORD}|" .env
    sed -i "s|JWT_SECRET=.*|JWT_SECRET=${JWT_SECRET}|" .env
    sed -i "s|ANON_KEY=.*|ANON_KEY=${ANON_KEY}|" .env
    sed -i "s|SERVICE_ROLE_KEY=.*|SERVICE_ROLE_KEY=${SERVICE_KEY}|" .env
    sed -i "s|DASHBOARD_PASSWORD=.*|DASHBOARD_PASSWORD=${DASHBOARD_PASSWORD}|" .env
    
    # Set site URL
    sed -i "s|SITE_URL=.*|SITE_URL=http://localhost:3000|" .env
    sed -i "s|API_EXTERNAL_URL=.*|API_EXTERNAL_URL=http://${DB_HOST}:${API_PORT}|" .env
    
    # Disable email confirmation for dev
    sed -i "s|ENABLE_EMAIL_AUTOCONFIRM=.*|ENABLE_EMAIL_AUTOCONFIRM=true|" .env
    
    echo -e "${GREEN}  ✓ Supabase configured${NC}"
}

# Start Supabase services
start_supabase() {
    echo -e "${YELLOW}Starting Supabase services...${NC}"
    
    cd "$SUPABASE_DIR/docker"
    
    # Pull images (clean env to avoid conflicts)
    echo "  Pulling Docker images (this may take a while)..."
    env -u POSTGRES_PASSWORD -u POSTGRES_USER -u POSTGRES_DB -u POSTGRES_HOST -u POSTGRES_PORT \
        docker compose pull
    
    # Start services (clean env to avoid conflicts)
    echo "  Starting services..."
    env -u POSTGRES_PASSWORD -u POSTGRES_USER -u POSTGRES_DB -u POSTGRES_HOST -u POSTGRES_PORT \
        docker compose up -d
    
    # Wait for services to be healthy
    echo "  Waiting for services to be ready..."
    local max_attempts=60
    local attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        if docker compose ps | grep -q "healthy"; then
            # Check if postgres is ready
            if docker compose exec -T db pg_isready -U postgres &>/dev/null; then
                break
            fi
        fi
        sleep 2
        attempt=$((attempt + 1))
        echo -n "."
    done
    echo ""
    
    if [ $attempt -eq $max_attempts ]; then
        echo -e "${RED}  ✗ Services did not become healthy in time${NC}"
        echo "  Check logs with: cd $SUPABASE_DIR/docker && docker compose logs"
        exit 1
    fi
    
    echo -e "${GREEN}  ✓ Supabase services running${NC}"
}

# Apply Mission Control migrations
apply_migrations() {
    echo -e "${YELLOW}Applying Mission Control database migrations...${NC}"
    
    cd "$MISSION_CONTROL_DIR"
    
    # Wait a bit more for DB to be fully ready
    sleep 3
    
    # Apply migrations using docker exec
    local migrations=(
        "001_initial_schema.sql"
        "002_enable_realtime.sql"
        "003_rls_policies.sql"
        "004_seed_agents.sql"
    )
    
    for migration in "${migrations[@]}"; do
        if [ -f "supabase/migrations/$migration" ]; then
            echo "  Applying $migration..."
            docker exec -i supabase-db psql -U postgres -d postgres < "supabase/migrations/$migration" 2>/dev/null || \
            PGPASSWORD="${POSTGRES_PASSWORD}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U postgres -d postgres -f "supabase/migrations/$migration" 2>/dev/null || \
            echo -e "${YELLOW}    ⚠ Could not apply $migration - may need manual application${NC}"
        fi
    done
    
    echo -e "${GREEN}  ✓ Migrations applied${NC}"
}

# Create Mission Control .env.local
create_env_file() {
    echo -e "${YELLOW}Creating Mission Control environment file...${NC}"
    
    cd "$MISSION_CONTROL_DIR"
    
    # Read password from env file since we cleared shell vars
    local saved_password
    saved_password=$(grep "^POSTGRES_PASSWORD=" "$SUPABASE_DIR/docker/.env" | cut -d'=' -f2)
    
    cat > .env.local << EOF
# Supabase Configuration
# Generated by setup-supabase.sh on $(date)

VITE_SUPABASE_URL=http://${DB_HOST}:${API_PORT}
VITE_SUPABASE_ANON_KEY=${ANON_KEY}
SUPABASE_SERVICE_ROLE_KEY=${SERVICE_KEY}

# Database (for direct access if needed)
SUPABASE_DB_HOST=${DB_HOST}
SUPABASE_DB_PORT=${DB_PORT}
SUPABASE_DB_PASSWORD=${saved_password}
EOF

    echo -e "${GREEN}  ✓ Created .env.local${NC}"
}

# Save credentials
save_credentials() {
    echo -e "${YELLOW}Saving credentials...${NC}"
    
    local creds_file="$MISSION_CONTROL_DIR/.supabase-credentials"
    
    # Read password from env file since we cleared shell vars
    local saved_password
    saved_password=$(grep "^POSTGRES_PASSWORD=" "$SUPABASE_DIR/docker/.env" | cut -d'=' -f2)
    
    cat > "$creds_file" << EOF
# Supabase Credentials
# Generated on $(date)
# KEEP THIS FILE SECURE - DO NOT COMMIT TO GIT

SUPABASE_DIR=${SUPABASE_DIR}
DB_HOST=${DB_HOST}
DB_PORT=${DB_PORT}
API_PORT=${API_PORT}
STUDIO_PORT=${STUDIO_PORT}

POSTGRES_PASSWORD=${saved_password}
JWT_SECRET=${JWT_SECRET}
ANON_KEY=${ANON_KEY}
SERVICE_ROLE_KEY=${SERVICE_KEY}
DASHBOARD_PASSWORD=${DASHBOARD_PASSWORD}

# URLs
API_URL=http://${DB_HOST}:${API_PORT}
STUDIO_URL=http://${DB_HOST}:${STUDIO_PORT}
EOF

    chmod 600 "$creds_file"
    
    # Add to .gitignore if not present
    if ! grep -q ".supabase-credentials" "$MISSION_CONTROL_DIR/.gitignore" 2>/dev/null; then
        echo ".supabase-credentials" >> "$MISSION_CONTROL_DIR/.gitignore"
    fi
    
    echo -e "${GREEN}  ✓ Credentials saved to .supabase-credentials${NC}"
}

# Print summary
print_summary() {
    echo ""
    echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║              Setup Complete! 🎉                            ║${NC}"
    echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${BLUE}Services:${NC}"
    echo "  • API Gateway:  http://${DB_HOST}:${API_PORT}"
    echo "  • Studio:       http://${DB_HOST}:${STUDIO_PORT}"
    echo "  • PostgreSQL:   ${DB_HOST}:${DB_PORT}"
    echo ""
    echo -e "${BLUE}Studio Login:${NC}"
    echo "  • Username: supabase"
    echo "  • Password: ${DASHBOARD_PASSWORD}"
    echo ""
    echo -e "${BLUE}Quick Commands:${NC}"
    echo "  • Start Supabase:  cd $SUPABASE_DIR/docker && docker compose up -d"
    echo "  • Stop Supabase:   cd $SUPABASE_DIR/docker && docker compose down"
    echo "  • View logs:       cd $SUPABASE_DIR/docker && docker compose logs -f"
    echo "  • Start app:       cd $MISSION_CONTROL_DIR && bun run dev"
    echo ""
    echo -e "${BLUE}Files created:${NC}"
    echo "  • $MISSION_CONTROL_DIR/.env.local"
    echo "  • $MISSION_CONTROL_DIR/.supabase-credentials"
    echo ""
    echo -e "${YELLOW}Next steps:${NC}"
    echo "  1. cd $MISSION_CONTROL_DIR"
    echo "  2. bun install"
    echo "  3. bun run dev"
    echo "  4. Open http://localhost:5173"
    echo ""
}

# Cleanup function
cleanup() {
    if [ $? -ne 0 ]; then
        echo -e "${RED}Setup failed. Check the error messages above.${NC}"
    fi
}
trap cleanup EXIT

# Main
main() {
    check_prerequisites
    generate_keys
    setup_supabase_repo
    configure_supabase
    start_supabase
    apply_migrations
    create_env_file
    save_credentials
    print_summary
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --supabase-dir)
            SUPABASE_DIR="$2"
            shift 2
            ;;
        --db-host)
            DB_HOST="$2"
            shift 2
            ;;
        --db-port)
            DB_PORT="$2"
            shift 2
            ;;
        --api-port)
            API_PORT="$2"
            shift 2
            ;;
        --studio-port)
            STUDIO_PORT="$2"
            shift 2
            ;;
        --help|-h)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --supabase-dir DIR   Supabase installation directory (default: ~/supabase)"
            echo "  --db-host HOST       Database host (default: localhost)"
            echo "  --db-port PORT       Database port (default: 5433)"
            echo "  --api-port PORT      API port (default: 8000)"
            echo "  --studio-port PORT   Studio port (default: 3001)"
            echo "  --help, -h           Show this help"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

main
