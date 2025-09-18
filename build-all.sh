#!/bin/bash

echo "Building V15Chat Applications..."
echo "==============================="

# Build IF Content Studio
echo ""
echo "Building IF Content Studio..."
cd app
pnpm tauri build
if [ $? -eq 0 ]; then
    echo "✅ IF Content Studio built successfully"
else
    echo "❌ IF Content Studio build failed"
    exit 1
fi

# Build MMV Player
echo ""
echo "Building MMV Interactive Fiction Player..."
cd "../MMV Player"
npm run tauri build
if [ $? -eq 0 ]; then
    echo "✅ MMV Player built successfully"
else
    echo "❌ MMV Player build failed"
    exit 1
fi

echo ""
echo "==============================="
echo "All builds completed!"
echo ""
echo "Build outputs:"
echo "- IF Content Studio: app/src-tauri/target/release/bundle/"
echo "- MMV Player: MMV Player/src-tauri/target/release/bundle/"