# ─── Build Stage ──────────────────────────────────────────────────────────────
FROM node:18-alpine AS builder

WORKDIR /app

# Copy dependency configs
COPY package*.json ./

# Install all dependencies (required for build step)
RUN npm ci

# Copy source code and config files
COPY . .

# Set build-time env variables
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Build production bundle (generates static files in /app/dist)
RUN npm run build

# ─── Nginx Static Production Stage ────────────────────────────────────────────
FROM nginx:1.25-alpine

# Copy built static assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy customized Nginx config to handle React Router browser routing (SPAs)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
