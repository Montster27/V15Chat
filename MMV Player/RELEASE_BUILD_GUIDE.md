# MMV Interactive Fiction Player - Release Build Guide

## Prerequisites

### Required Tools
```bash
# Install Xcode (from App Store)
# Install Tauri CLI
cargo install tauri-cli --version "^2.0"

# Verify installations
tauri --version
xcodebuild -version
```

### Apple Developer Account Requirements
- Active Apple Developer Program membership ($99/year)
- Distribution certificates configured
- App Store Connect app record created
- Provisioning profiles set up

---

## 1. Pre-Build Configuration Updates

### ✅ Updated Files
- `tauri.conf.json` - Bundle identifiers, versioning, and platform settings
- `package.json` - Version matching
- `entitlements.plist` - macOS security permissions

### Verify Configuration
```bash
cd "/Users/montysharma/v15Chat/MMV Player"

# Check versions match
grep version package.json
grep version src-tauri/tauri.conf.json

# Verify bundle identifier
grep identifier src-tauri/tauri.conf.json
```

---

## 2. macOS Release Build

### Step 1: Clean and Prepare
```bash
# Clean previous builds
rm -rf src-tauri/target/
rm -rf dist/
npm run build

# Verify frontend build
ls -la dist/
```

### Step 2: Configure Code Signing

#### Option A: Development Signing (for testing)
```bash
# Current configuration uses ad-hoc signing
# No changes needed - uses "signingIdentity": "-"
```

#### Option B: Distribution Signing (for release)
```bash
# First, list available signing identities
security find-identity -v -p codesigning

# Update tauri.conf.json with your Developer ID
# Replace "signingIdentity": "-" with:
# "signingIdentity": "Developer ID Application: Your Name (TEAMID)"
```

### Step 3: Build macOS Application
```bash
# Build for macOS
npm run tauri build -- --target universal-apple-darwin

# Alternative: Build for specific architecture
# npm run tauri build -- --target x86_64-apple-darwin
# npm run tauri build -- --target aarch64-apple-darwin
```

### Step 4: Create and Verify DMG
```bash
# DMG will be created automatically at:
ls -la "src-tauri/target/universal-apple-darwin/release/bundle/dmg/"

# Or for specific arch:
# ls -la "src-tauri/target/x86_64-apple-darwin/release/bundle/dmg/"

# Verify app bundle
DMG_PATH="src-tauri/target/universal-apple-darwin/release/bundle/dmg/MMV Interactive Fiction Player_1.0.0_universal.dmg"

# Mount and test the DMG
hdiutil attach "$DMG_PATH"
open "/Volumes/MMV Interactive Fiction Player/"

# Test the app (drag to Applications first)
open "/Applications/MMV Interactive Fiction Player.app"

# Unmount when done testing
hdiutil detach "/Volumes/MMV Interactive Fiction Player/"
```

### Step 5: Notarization (for distribution)
```bash
# Only needed for distribution outside App Store
# Requires Apple Developer account

# Create app-specific password at appleid.apple.com
# Store in keychain
xcrun notarytool store-credentials "MMV-notarization" \
  --apple-id "your-apple-id@example.com" \
  --team-id "YOUR_TEAM_ID" \
  --password "app-specific-password"

# Notarize the DMG
xcrun notarytool submit "$DMG_PATH" \
  --keychain-profile "MMV-notarization" \
  --wait

# Check notarization status
# xcrun notarytool history --keychain-profile "MMV-notarization"
```

### Step 6: Verification on Clean Mac
```bash
# On a different Mac user account or clean system:

# 1. Download/copy the DMG
# 2. Mount the DMG
hdiutil attach "MMV Interactive Fiction Player_1.0.0_universal.dmg"

# 3. Drag app to Applications
cp -R "/Volumes/MMV Interactive Fiction Player/MMV Interactive Fiction Player.app" /Applications/

# 4. Launch and verify
open "/Applications/MMV Interactive Fiction Player.app"

# 5. Test core functionality:
#    - App launches without errors
#    - Settings can be accessed
#    - Bundle import works
#    - Accessibility features function
#    - App can be closed properly

# 6. Check system logs for any issues
log show --predicate 'subsystem == "com.montysharma.mmvplayer"' --last 5m
```

---

## 3. iOS Release Build

### Step 1: Initialize iOS Project
```bash
# Initialize iOS build (if not already done)
npm run tauri ios build

# This creates the Xcode project at:
# src-tauri/gen/apple/mmv-player.xcodeproj
```

### Step 2: Open Xcode Workspace
```bash
# Open the Xcode project
open "src-tauri/gen/apple/mmv-player.xcodeproj"
```

### Step 3: Xcode Configuration

#### In Xcode:
1. **Select Project** → `mmv-player`
2. **General Tab**:
   - **Display Name**: `MMV Player`
   - **Bundle Identifier**: `com.montysharma.mmvplayer`
   - **Version**: `1.0.0`
   - **Build**: `1`
   - **Minimum Deployments**: `iOS 16.0`

3. **Signing & Capabilities**:
   - **Team**: Select your Apple Developer Team
   - **Automatically manage signing**: ✅ Enabled
   - **Bundle Identifier**: `com.montysharma.mmvplayer`

4. **Required Capabilities** (if needed):
   - **App Sandbox**: Enabled
   - **File Sharing**: If story bundle sharing is needed
   - **Background Modes**: If auto-save during backgrounding is needed

### Step 4: Build Settings Configuration
```bash
# In Xcode, go to Build Settings and verify:
# - iOS Deployment Target: 16.0
# - Architectures: Standard (arm64)
# - Build Active Architecture Only: NO (for release)
# - Code Signing Style: Automatic
# - Development Team: [Your Team]
```

### Step 5: Archive for Distribution
```bash
# In Xcode:
# 1. Select "Any iOS Device (arm64)" as destination
# 2. Product → Archive
# 3. Wait for archive to complete

# Or via command line:
xcodebuild -project "src-tauri/gen/apple/mmv-player.xcodeproj" \
  -scheme "mmv-player" \
  -archivePath "MMVPlayer.xcarchive" \
  -configuration Release \
  archive
```

### Step 6: Validate Archive
```bash
# In Xcode Organizer:
# 1. Select the archive
# 2. Click "Validate App"
# 3. Choose "iOS App Store" or "TestFlight"
# 4. Follow validation steps
# 5. Address any validation issues

# Common validation issues and fixes:
# - Missing privacy descriptions in Info.plist
# - Code signing issues
# - Missing required architectures
```

### Step 7: Upload to TestFlight
```bash
# In Xcode Organizer:
# 1. Select validated archive
# 2. Click "Distribute App"
# 3. Choose "App Store Connect"
# 4. Choose "Upload"
# 5. Review settings and upload

# Or via command line:
xcodebuild -exportArchive \
  -archivePath "MMVPlayer.xcarchive" \
  -exportPath "export/" \
  -exportOptionsPlist "ExportOptions.plist"

# Upload to App Store Connect
xcrun altool --upload-app \
  --type ios \
  --file "export/MMV Interactive Fiction Player.ipa" \
  --username "your-apple-id@example.com" \
  --password "app-specific-password"
```

---

## 4. Required Plist and Entitlement Changes

### iOS Info.plist Additions
Add to `src-tauri/gen/apple/mmv-player/Info.plist`:

```xml
<!-- Privacy Descriptions -->
<key>NSDocumentsFolderUsageDescription</key>
<string>This app needs access to your documents to import and manage interactive fiction story bundles.</string>

<key>NSDownloadsFolderUsageDescription</key>
<string>This app may save exported story bundles to your Downloads folder.</string>

<!-- File Type Associations -->
<key>CFBundleDocumentTypes</key>
<array>
    <dict>
        <key>CFBundleTypeName</key>
        <string>Interactive Fiction Bundle</string>
        <key>CFBundleTypeRole</key>
        <string>Editor</string>
        <key>LSHandlerRank</key>
        <string>Owner</string>
        <key>LSItemContentTypes</key>
        <array>
            <string>public.zip-archive</string>
        </array>
    </dict>
</array>

<!-- Exported UTI -->
<key>UTExportedTypeDeclarations</key>
<array>
    <dict>
        <key>UTTypeIdentifier</key>
        <string>com.montysharma.mmvplayer.story-bundle</string>
        <key>UTTypeDescription</key>
        <string>Interactive Fiction Story Bundle</string>
        <key>UTTypeConformsTo</key>
        <array>
            <string>public.zip-archive</string>
        </array>
        <key>UTTypeTagSpecification</key>
        <dict>
            <key>public.filename-extension</key>
            <array>
                <string>ifb</string>
                <string>zip</string>
            </array>
        </dict>
    </dict>
</array>

<!-- Accessibility Features -->
<key>UIRequiresFullScreen</key>
<false/>

<key>UISupportedInterfaceOrientations</key>
<array>
    <string>UIInterfaceOrientationPortrait</string>
    <string>UIInterfaceOrientationLandscapeLeft</string>
    <string>UIInterfaceOrientationLandscapeRight</string>
</array>

<key>UISupportedInterfaceOrientations~ipad</key>
<array>
    <string>UIInterfaceOrientationPortrait</string>
    <string>UIInterfaceOrientationPortraitUpsideDown</string>
    <string>UIInterfaceOrientationLandscapeLeft</string>
    <string>UIInterfaceOrientationLandscapeRight</string>
</array>
```

### iOS Entitlements (if needed)
Create `src-tauri/gen/apple/mmv-player/entitlements.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <!-- App Groups (if sharing data with other apps) -->
    <key>com.apple.security.application-groups</key>
    <array>
        <string>group.com.montysharma.mmvplayer</string>
    </array>
    
    <!-- Keychain Sharing -->
    <key>keychain-access-groups</key>
    <array>
        <string>$(AppIdentifierPrefix)com.montysharma.mmvplayer</string>
    </array>
</dict>
</plist>
```

---

## 5. Build Verification Checklist

### macOS DMG Verification
- [ ] DMG mounts without errors
- [ ] App can be dragged to Applications
- [ ] App launches without Gatekeeper warnings
- [ ] All menu items and features work
- [ ] Settings persist across app restarts
- [ ] Bundle import/export functions
- [ ] Accessibility features work properly
- [ ] App can be cleanly uninstalled

### iOS TestFlight Verification
- [ ] App installs from TestFlight
- [ ] Launch screen appears correctly
- [ ] Navigation works on iPhone and iPad
- [ ] Touch interactions are responsive
- [ ] Settings sync properly
- [ ] Bundle sharing from Files app works
- [ ] Accessibility features work with VoiceOver
- [ ] App handles device rotation
- [ ] Background/foreground transitions work
- [ ] Memory management handles large story bundles

---

## 6. Distribution Commands Summary

### Complete macOS Build & Distribution
```bash
# 1. Clean and build
rm -rf dist/ src-tauri/target/
npm run build
npm run tauri build -- --target universal-apple-darwin

# 2. Test locally
DMG_PATH="src-tauri/target/universal-apple-darwin/release/bundle/dmg/MMV Interactive Fiction Player_1.0.0_universal.dmg"
hdiutil attach "$DMG_PATH"
open "/Volumes/MMV Interactive Fiction Player/"

# 3. Notarize (for distribution)
xcrun notarytool submit "$DMG_PATH" --keychain-profile "MMV-notarization" --wait
```

### Complete iOS Build & Upload
```bash
# 1. Build iOS project
npm run tauri ios build

# 2. Open in Xcode and configure signing
open "src-tauri/gen/apple/mmv-player.xcodeproj"

# 3. Archive and upload via Xcode Organizer
# Or via command line:
xcodebuild -project "src-tauri/gen/apple/mmv-player.xcodeproj" \
  -scheme "mmv-player" \
  -archivePath "MMVPlayer.xcarchive" \
  -configuration Release \
  archive

# 4. Export and upload
xcodebuild -exportArchive \
  -archivePath "MMVPlayer.xcarchive" \
  -exportPath "export/" \
  -exportOptionsPlist "ExportOptions.plist"
```

---

## 7. Troubleshooting Common Issues

### macOS Build Issues
- **Code signing errors**: Verify Developer ID certificate is installed
- **Notarization fails**: Check entitlements and hardened runtime settings
- **App won't launch**: Check security settings and Gatekeeper policies

### iOS Build Issues
- **Provisioning profile errors**: Verify team ID and bundle identifier match
- **Archive validation fails**: Check Info.plist privacy descriptions
- **TestFlight upload rejected**: Ensure all required metadata is provided

### General Issues
- **Build failures**: Clean build directories and try again
- **Version mismatches**: Ensure package.json and tauri.conf.json versions match
- **Icon issues**: Verify all required icon sizes are present

---

This guide provides comprehensive steps for creating production-ready builds of the MMV Interactive Fiction Player for both macOS and iOS platforms.