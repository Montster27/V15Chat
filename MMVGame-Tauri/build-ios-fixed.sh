#!/bin/bash

echo "🔧 Building iOS App with Fixed Content Loading"
echo "=============================================="

# Ensure we're in the right directory
cd /Users/montysharma/v15Chat/MMVGame-Tauri/src-tauri

# Build the frontend first
echo "📦 Building frontend..."
cd ..
npm run build
cd src-tauri

# Build the Rust library with our fix
echo "🦀 Building Rust library with iOS path fix..."
cargo build --release --target aarch64-apple-ios

# Copy the fixed library to Xcode location
echo "📁 Copying fixed library to Xcode..."
mkdir -p gen/apple/Externals/arm64/release
cp target/aarch64-apple-ios/release/libmmvgame_lib.a gen/apple/Externals/arm64/release/libapp.a

echo "✅ Ready for manual Xcode build!"
echo ""
echo "📋 Manual Build Steps:"
echo "====================="
echo "1. Open Xcode: src-tauri/gen/apple/mmvgame-tauri.xcodeproj"
echo "2. Select 'mmvgame-tauri_iOS' scheme"
echo "3. Choose 'Any iOS Device' as destination"
echo "4. In Build Phases, DISABLE 'Build Rust Code' script (uncheck it)"
echo "5. Product → Archive"
echo "6. Distribute to TestFlight"
echo ""
echo "🎯 This will create version 0.1.4 with the iOS content loading fix!"
echo "🚀 The app should load content successfully on iPad!"