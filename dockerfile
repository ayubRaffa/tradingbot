FROM oven/bun:alpine

RUN mkdir -p /app


WORKDIR /app

COPY package*.json bun.lockb ./

RUN bun install --omit=dev

COPY . .

# Create a non-root user for security
# RUN useradd --create-home --shell /bin/bash appuser \
#   && chown -R appuser:appuser /app
# USER appuser

ENTRYPOINT [ "bun", "bybit" ]


# # Build stage
# FROM oven/bun:slim AS builder
# WORKDIR /app

# COPY package.json bun.lockb ./
# RUN bun install --omit=dev

# COPY . .

# # Runtime stage (distroless)
# FROM oven/bun:distroless
# WORKDIR /app

# COPY --from=builder /app /app

# ENTRYPOINT ["bun", "start"]
