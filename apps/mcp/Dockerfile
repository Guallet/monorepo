# Base image
FROM node:24.20-alpine AS base

RUN npm install -g pnpm@12.4.1 --ignore-scripts

WORKDIR /app

# Copy only workspace files needed by the MCP app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY .npmrc* ./

COPY apps/mcp ./apps/mcp

# Install dependencies (only for the MCP app)
RUN pnpm install --filter ./apps/mcp... --frozen-lockfile

# Build the MCP app
WORKDIR /app/apps/mcp
RUN pnpm run build && pnpm prune --prod

# Production stage
FROM node:24.20-alpine AS production

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

WORKDIR /app/apps/mcp

COPY --from=base --chown=nodejs:nodejs /app/node_modules /app/node_modules
COPY --from=base --chown=nodejs:nodejs /app/apps/mcp/dist ./dist
COPY --from=base --chown=nodejs:nodejs /app/apps/mcp/package.json ./

USER nodejs

ENV NODE_ENV=production
EXPOSE 5100

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5100) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Source maps make stack traces point at the TypeScript files.
CMD ["node", "--enable-source-maps", "dist/main.js"]
