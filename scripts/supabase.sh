#!/bin/bash
#
# Mission Control - Supabase Management Script
# Helper commands for managing Supabase services
#

set -e

# Load credentials if available
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MISSION_CONTROL_DIR="$(dirname "$SCRIPT_DIR")"
CREDS_FILE="$MISSION_CONTROL_DIR/.supabase-credentials"

if [ -f "$CREDS_FILE" ]; then
    source "$CREDS_FILE"
else
    SUPABASE_DIR="${SUPABASE_DIR:-$HOME/supabase}"
fi

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

cd "$SUPABASE_DIR/docker" 2>/dev/null || {
    echo -e "${RED}Supabase not found at $SUPABASE_DIR${NC}"
    echo "Run ./scripts/setup-supabase.sh first"
    exit 1
}

# Helper to run docker compose without env conflicts
dc() {
    env -u POSTGRES_PASSWORD -u POSTGRES_USER -u POSTGRES_DB -u POSTGRES_HOST -u POSTGRES_PORT \
        docker compose "$@"
}

case "${1:-help}" in
    start)
        echo -e "${GREEN}Starting Supabase...${NC}"
        dc up -d
        echo -e "${GREEN}Done! Services starting...${NC}"
        echo "  API: http://${DB_HOST:-localhost}:${API_PORT:-8000}"
        echo "  Studio: http://${DB_HOST:-localhost}:${STUDIO_PORT:-3001}"
        ;;
    
    stop)
        echo -e "${YELLOW}Stopping Supabase...${NC}"
        dc down
        echo -e "${GREEN}Done!${NC}"
        ;;
    
    restart)
        echo -e "${YELLOW}Restarting Supabase...${NC}"
        dc restart
        echo -e "${GREEN}Done!${NC}"
        ;;
    
    status)
        echo -e "${BLUE}Supabase Status:${NC}"
        dc ps
        ;;
    
    logs)
        shift
        dc logs "${@:--f --tail=100}"
        ;;
    
    db)
        echo -e "${BLUE}Connecting to PostgreSQL...${NC}"
        dc exec db psql -U postgres -d postgres
        ;;
    
    migrate)
        echo -e "${YELLOW}Applying migrations...${NC}"
        cd "$MISSION_CONTROL_DIR"
        for f in supabase/migrations/*.sql; do
            echo "  Applying $(basename "$f")..."
            docker exec -i supabase-db psql -U postgres -d postgres < "$f"
        done
        echo -e "${GREEN}Done!${NC}"
        ;;
    
    reset)
        echo -e "${RED}This will DELETE all data. Are you sure? [y/N]${NC}"
        read -r confirm
        if [[ $confirm =~ ^[Yy]$ ]]; then
            echo "Stopping services..."
            dc down -v
            sudo rm -rf "$SUPABASE_DIR/docker/volumes/db/data" 2>/dev/null || true
            echo "Starting fresh..."
            dc up -d
            sleep 10
            echo "Applying migrations..."
            cd "$MISSION_CONTROL_DIR"
            for f in supabase/migrations/*.sql; do
                docker exec -i supabase-db psql -U postgres -d postgres < "$f" 2>/dev/null || true
            done
            echo -e "${GREEN}Reset complete!${NC}"
        else
            echo "Cancelled."
        fi
        ;;
    
    pull)
        echo -e "${YELLOW}Pulling latest images...${NC}"
        dc pull
        echo -e "${GREEN}Done! Run './scripts/supabase.sh restart' to use new images.${NC}"
        ;;
    
    help|*)
        echo "Mission Control - Supabase Management"
        echo ""
        echo "Usage: $0 <command>"
        echo ""
        echo "Commands:"
        echo "  start     Start Supabase services"
        echo "  stop      Stop Supabase services"
        echo "  restart   Restart Supabase services"
        echo "  status    Show service status"
        echo "  logs      View logs (add service name for specific logs)"
        echo "  db        Connect to PostgreSQL shell"
        echo "  migrate   Apply database migrations"
        echo "  reset     Reset database (WARNING: deletes all data)"
        echo "  pull      Pull latest Docker images"
        echo "  help      Show this help"
        ;;
esac
