#!/bin/bash
#
# Create an admin user for Mission Control
#
# Usage:
#   ./scripts/create-admin.sh
#   ./scripts/create-admin.sh --email admin@example.com --password MyPassword123
#

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Defaults
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@mission-control.local}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:?Set ADMIN_PASSWORD environment variable}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --email)
      ADMIN_EMAIL="$2"
      shift 2
      ;;
    --password)
      ADMIN_PASSWORD="$2"
      shift 2
      ;;
    --help|-h)
      echo "Usage: $0 [options]"
      echo ""
      echo "Options:"
      echo "  --email EMAIL      Admin email (default: admin@mission-control.local)"
      echo "  --password PASS    Admin password (required, or set ADMIN_PASSWORD env var)"
      echo "  --help             Show this help"
      exit 0
      ;;
    *)
      echo -e "${RED}Unknown option: $1${NC}"
      exit 1
      ;;
  esac
done

# Load env
if [[ -f "${PROJECT_DIR}/.env.local" ]]; then
  source "${PROJECT_DIR}/.env.local"
fi

SUPABASE_URL="${VITE_SUPABASE_URL:-http://localhost:8000}"
SUPABASE_ANON_KEY="${VITE_SUPABASE_ANON_KEY}"

if [[ -z "$SUPABASE_ANON_KEY" ]]; then
  echo -e "${RED}Error: SUPABASE_ANON_KEY not found. Run setup-supabase.sh first.${NC}"
  exit 1
fi

echo -e "${BLUE}Creating admin user...${NC}"
echo "  Email: ${ADMIN_EMAIL}"
echo ""

# Signup via Supabase Auth
SIGNUP_RESULT=$(curl -s "${SUPABASE_URL}/auth/v1/signup" \
  -H "apikey: ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"${ADMIN_EMAIL}\",
    \"password\": \"${ADMIN_PASSWORD}\"
  }" 2>&1)

USER_ID=$(echo "$SIGNUP_RESULT" | jq -r '.user.id // empty' 2>/dev/null)

if [[ -z "$USER_ID" ]]; then
  ERROR=$(echo "$SIGNUP_RESULT" | jq -r '.error // .msg // "Unknown error"' 2>/dev/null)
  
  # Check if user already exists
  if [[ "$ERROR" == *"already"* ]] || [[ "$ERROR" == *"exists"* ]]; then
    echo -e "${YELLOW}User already exists. Attempting to get user ID...${NC}"
    
    # Try to login to get user ID
    LOGIN_RESULT=$(curl -s "${SUPABASE_URL}/auth/v1/token?grant_type=password" \
      -H "apikey: ${SUPABASE_ANON_KEY}" \
      -H "Content-Type: application/json" \
      -d "{
        \"email\": \"${ADMIN_EMAIL}\",
        \"password\": \"${ADMIN_PASSWORD}\"
      }" 2>&1)
    
    USER_ID=$(echo "$LOGIN_RESULT" | jq -r '.user.id // empty' 2>/dev/null)
    
    if [[ -z "$USER_ID" ]]; then
      echo -e "${RED}Error: Could not get user ID. Check credentials.${NC}"
      exit 1
    fi
  else
    echo -e "${RED}Error: ${ERROR}${NC}"
    exit 1
  fi
fi

echo -e "${GREEN}✓ Auth user created/found: ${USER_ID}${NC}"

# Ensure user exists in public.users with admin role
echo "Ensuring admin role in database..."

docker exec supabase-db psql -U postgres -d postgres -c "
INSERT INTO public.users (id, email, name, role, email_verified)
VALUES (
  '${USER_ID}',
  '${ADMIN_EMAIL}',
  '$(echo "${ADMIN_EMAIL}" | cut -d'@' -f1)',
  'admin',
  true
)
ON CONFLICT (id) DO UPDATE SET role = 'admin';

INSERT INTO public.user_preferences (user_id)
VALUES ('${USER_ID}')
ON CONFLICT (user_id) DO NOTHING;
" 2>/dev/null

echo -e "${GREEN}✓ Admin role set${NC}"

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║      Admin User Ready!                                       ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Credentials:${NC}"
echo "  Email:    ${ADMIN_EMAIL}"
echo "  Password: ${ADMIN_PASSWORD}"
echo "  Role:     admin"
echo ""
echo -e "${BLUE}Login at:${NC}"
echo "  http://localhost:3002"
