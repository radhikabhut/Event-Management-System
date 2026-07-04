# ─── Build Stage ──────────────────────────────────────────────────────────────
FROM node:18-alpine AS base

# Install curl for health checks
RUN apk add --no-cache curl

WORKDIR /app

# Copy dependency configs
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production

# ─── Production Stage ─────────────────────────────────────────────────────────
FROM node:18-alpine AS release

WORKDIR /app

# Copy node_modules from base stage
COPY --from=base /app/node_modules ./node_modules
# Copy package config
COPY --from=base /app/package.json ./package.json

# Copy source code
COPY src ./src

# Expose server port (matches PORT in env)
EXPOSE 5000

# Set environment defaults
ENV NODE_ENV=production
ENV PORT=5000

# Run as non-privileged system user for security
USER node

# Health check to monitor container status
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD curl -f http://localhost:5000/api/health || exit 1

# Start the application
CMD ["node", "src/server.js"]
