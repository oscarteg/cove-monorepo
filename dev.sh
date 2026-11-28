#!/bin/bash

export FORCE_COLOR=1
export CLICOLOR_FORCE=1

echo "Initiating dev setup with local PostgreSQL instance..."

# Auto-detect compose command
if command -v podman-compose &> /dev/null; then
    COMPOSE_CMD="podman-compose"
elif command -v docker-compose &> /dev/null; then
    COMPOSE_CMD="docker-compose"
else
    echo "Error: Neither podman-compose nor docker-compose found!"
    exit 1
fi

# Shutdown compose services on exit
CLEANUP_RAN=0
cleanup() {
    if [ "$CLEANUP_RAN" -eq 1 ]; then
        return
    fi

    CLEANUP_RAN=1

    echo "Shutting down..."
    $COMPOSE_CMD --env-file apps/web/.env.local down
}
trap cleanup SIGINT SIGTERM EXIT

echo "Using: $COMPOSE_CMD"

# Start PostgreSQL
echo "Starting PostgreSQL..."
$COMPOSE_CMD --env-file apps/web/.env.local up -d

# Determine which dev command to run based on parameters
if [ -n "$1" ]; then
    if [ "$1" = "marketing" ]; then
        DEV_CMD="dev:marketing"
    else
        DEV_CMD="dev"
    fi
    echo "Starting $1 development server..."
else
    DEV_CMD="dev"
    echo "Starting the app development server..."
fi

# Start the development server
vp run $DEV_CMD
