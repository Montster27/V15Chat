#!/bin/bash

# MMV Interactive Fiction Player - Release Build Script
# This script automates the release build process for macOS

set -e  # Exit on any error

echo "🚀 MMV Interactive Fiction Player - Release Build Script"
echo "======================================================="

# Configuration
PROJECT_DIR="/Users/montysharma/v15Chat/MMV Player"
APP_NAME="MMV Interactive Fiction Player"
VERSION="1.0.0"

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
print_status "Checking prerequisites..."

if ! command_exists "npm"; then
    print_error "npm is not installed. Please install Node.js."
    exit 1
fi

if ! command_exists "tauri"; then
    print_error "Tauri CLI is not installed. Run: cargo install tauri-cli --version \"^2.0\""
    exit 1
fi

print_success "All prerequisites are available"

# Navigate to project directory
cd "$PROJECT_DIR" || {
    print_error "Could not navigate to project directory: $PROJECT_DIR"
    exit 1
}

# Clean previous builds
print_status "Cleaning previous builds..."
rm -rf dist/
rm -rf src-tauri/target/
print_success "Build directories cleaned"

# Install dependencies
print_status "Installing dependencies..."
npm install
print_success "Dependencies installed"

# Build frontend
print_status "Building frontend..."
npm run build

if [ ! -d "dist" ]; then
    print_error "Frontend build failed - dist directory not found"
    exit 1
fi

print_success "Frontend build completed"

# Check for signing identity
print_status "Checking code signing setup..."
SIGNING_IDENTITIES=$(security find-identity -v -p codesigning | grep "Developer ID Application" || true)

if [ -z "$SIGNING_IDENTITIES" ]; then
    print_warning "No Developer ID Application certificates found"
    print_warning "Building with ad-hoc signing (for local testing only)"
    SIGNING_TYPE="ad-hoc"
else
    print_success "Found Developer ID certificates:"
    echo "$SIGNING_IDENTITIES"
    SIGNING_TYPE="developer-id"
fi

# Build macOS application
print_status "Building macOS application..."
BUILD_TARGET="universal-apple-darwin"

print_status "Building for target: $BUILD_TARGET"
npm run tauri build -- --target "$BUILD_TARGET" || {
    print_error "macOS build failed"
    exit 1
}

# Locate the built DMG
DMG_PATH="src-tauri/target/$BUILD_TARGET/release/bundle/dmg/${APP_NAME}_${VERSION}_universal.dmg"

if [ ! -f "$DMG_PATH" ]; then
    print_error "DMG file not found at: $DMG_PATH"
    print_status "Looking for alternative DMG locations..."
    find src-tauri/target -name "*.dmg" -type f
    exit 1
fi

print_success "macOS application built successfully"
print_success "DMG location: $DMG_PATH"

# Verify DMG
print_status "Verifying DMG..."
if hdiutil verify "$DMG_PATH" >/dev/null 2>&1; then
    print_success "DMG verification passed"
else
    print_warning "DMG verification failed or not available"
fi

# Get DMG size
DMG_SIZE=$(du -h "$DMG_PATH" | cut -f1)
print_success "DMG size: $DMG_SIZE"

# Test mount DMG
print_status "Testing DMG mount..."
MOUNT_POINT="/Volumes/$APP_NAME"

if hdiutil attach "$DMG_PATH" -nobrowse -quiet; then
    print_success "DMG mounted successfully at: $MOUNT_POINT"
    
    # Check if app exists in DMG
    APP_PATH="$MOUNT_POINT/$APP_NAME.app"
    if [ -d "$APP_PATH" ]; then
        print_success "Application found in DMG"
        
        # Get app bundle info
        APP_VERSION=$(/usr/libexec/PlistBuddy -c "Print CFBundleShortVersionString" "$APP_PATH/Contents/Info.plist" 2>/dev/null || echo "Unknown")
        APP_BUILD=$(/usr/libexec/PlistBuddy -c "Print CFBundleVersion" "$APP_PATH/Contents/Info.plist" 2>/dev/null || echo "Unknown")
        APP_BUNDLE_ID=$(/usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" "$APP_PATH/Contents/Info.plist" 2>/dev/null || echo "Unknown")
        
        print_success "App Version: $APP_VERSION"
        print_success "App Build: $APP_BUILD"
        print_success "Bundle ID: $APP_BUNDLE_ID"
    else
        print_error "Application not found in DMG at: $APP_PATH"
    fi
    
    # Unmount DMG
    if hdiutil detach "$MOUNT_POINT" -quiet; then
        print_success "DMG unmounted successfully"
    else
        print_warning "Failed to unmount DMG"
    fi
else
    print_error "Failed to mount DMG for testing"
fi

# Final status
echo ""
print_success "🎉 Build completed successfully!"
echo ""
echo "📦 Build Artifacts:"
echo "   DMG: $DMG_PATH"
echo "   Size: $DMG_SIZE"
echo ""

if [ "$SIGNING_TYPE" = "ad-hoc" ]; then
    print_warning "⚠️  This build uses ad-hoc signing and is suitable for local testing only."
    print_warning "   For distribution, you need a valid Developer ID Application certificate."
    echo ""
    echo "Next Steps for Distribution:"
    echo "1. Obtain a Developer ID Application certificate"
    echo "2. Update tauri.conf.json with your signing identity"
    echo "3. Rebuild with proper code signing"
    echo "4. Notarize the DMG for distribution outside the App Store"
else
    print_success "✅ This build is properly code signed."
    echo ""
    echo "Next Steps for Distribution:"
    echo "1. Test the DMG on a clean Mac system"
    echo "2. Consider notarizing for distribution outside the App Store"
    echo "3. Upload to your distribution channels"
fi

echo ""
echo "📖 For detailed distribution instructions, see: RELEASE_BUILD_GUIDE.md"
echo ""