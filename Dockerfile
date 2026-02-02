# Mission Control Docker Image
# Multi-stage build for optimal image size

# ============================================
# Stage 1: Dependencies
# ============================================
FROM oven/bun:1 AS deps

WORKDIR /app

# Copy package files
COPY package.json bun.lockb ./

# Install dependencies
RUN bun install --frozen-lockfile --production

# ============================================
# Stage 2: Builder
# ============================================
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules
COPY package.json bun.lockb ./

# Install all dependencies (including dev)
RUN bun install --frozen-lockfile

# Copy source code
COPY . .

# Build arguments for configuration
ARG VITE_CONVEX_URL
ARG VITE_APP_URL
ARG VITE_APP_VERSION

# Set environment variables for build
ENV VITE_CONVEX_URL=$VITE_CONVEX_URL
ENV VITE_APP_URL=$VITE_APP_URL
ENV VITE_APP_VERSION=$VITE_APP_VERSION

# Build the application
RUN bun run build

# ============================================
# Stage 3: Runner (nginx)
# ============================================
FROM nginx:alpine AS runner

# Copy nginx configuration
COPY docker/nginx.conf /etc/nginx/nginx.conf

# Copy built assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:80/health || exit 1

# Expose port
EXPOSE 80

# Labels
LABEL org.opencontainers.image.title="Mission Control"
LABEL org.opencontainers.image.description="AI Agent Team Coordination System"
LABEL org.opencontainers.image.source="https://github.com/your-org/mission-control"

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
