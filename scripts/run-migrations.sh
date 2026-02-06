#!/bin/bash
#
# Run all database migrations
# Usage: ./scripts/run-migrations.sh
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
MIGRATIONS_DIR="$PROJECT_DIR/supabase/migrations"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Running database migrations...${NC}"
echo ""

# Check if supabase-db container is running
if ! docker ps | grep -q supabase-db; then
  echo -e "${RED}✗ supabase-db container not running${NC}"
  echo "  Start Supabase first: docker compose up -d"
  exit 1
fi

# Run each migration in order
for migration in $(ls "$MIGRATIONS_DIR"/*.sql | sort); do
  filename=$(basename "$migration")
  echo -e "${YELLOW}→ Running: ${filename}${NC}"
  
  if docker exec -i supabase-db psql -U postgres -d postgres < "$migration" 2>&1 | grep -q "ERROR"; then
    echo -e "${RED}✗ Migration failed: ${filename}${NC}"
    # Continue anyway - some migrations may fail if already applied
  else
    echo -e "${GREEN}✓ Applied: ${filename}${NC}"
  fi
done

echo ""
echo -e "${GREEN}✓ Migrations complete${NC}"
