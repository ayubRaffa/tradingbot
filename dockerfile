FROM oven/bun:alpine

RUN mkdir -p /app


WORKDIR /app

# COPY package*.json bun.lockb ./

COPY . .

RUN bun install --omit=dev

# Create a non-root user for security
# RUN useradd --create-home --shell /bin/bash appuser \
#   && chown -R appuser:appuser /app
# USER appuser

ENTRYPOINT [ "bun", "start" ]