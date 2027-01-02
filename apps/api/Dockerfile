
# Base image
FROM node:24.20-alpine AS base

RUN npm install -g pnpm@12.4.1 --ignore-scripts

WORKDIR /app

# Copy only API workspace files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY .npmrc* ./

# Copy API source and package.json
COPY apps/api/package.json ./apps/api/
COPY apps/api ./apps/api

# Install dependencies (only for API)
RUN pnpm install --filter ./apps/api... --frozen-lockfile

# Build the API, then leave only its production dependencies
WORKDIR /app/apps/api
RUN pnpm run build && pnpm prune --prod

# Production stage
FROM node:24.20-alpine AS production

RUN npm install -g pnpm@12.4.1 --ignore-scripts
RUN apk add --no-cache curl

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

WORKDIR /app/apps/api

# Copy built app and dependencies
# pnpm hoists the dependencies to the node_modules of the workspace root.
COPY --from=base --chown=nodejs:nodejs /app/node_modules /app/node_modules
COPY --from=base --chown=nodejs:nodejs /app/apps/api/dist ./dist
COPY --from=base --chown=nodejs:nodejs /app/apps/api/package.json ./

# Switch to non-root user
USER nodejs

EXPOSE 5000

# Source maps make stack traces point at the TypeScript files.
CMD ["node", "--enable-source-maps", "dist/main.js"]
