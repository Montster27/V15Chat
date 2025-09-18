#!/bin/bash

echo "Starting V15Chat Development Servers..."
echo "======================================"
echo ""
echo "This will start both applications in development mode."
echo "Press Ctrl+C to stop both servers."
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "Stopping all development servers..."
    kill 0
}

trap cleanup EXIT

# Start IF Content Studio in background
echo "Starting IF Content Studio (http://localhost:5173)..."
cd app
pnpm tauri dev &

# Start MMV Player in background
echo "Starting MMV Player (http://localhost:1420)..."
cd "../MMV Player"
npm run tauri dev &

# Wait for all background processes
wait