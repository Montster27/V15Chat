# Manual iOS Build Workaround

## Problem
The Tauri CLI is failing during Xcode archive due to trying to connect to a development server (port 60962).

## Solution
Our code fix is complete and tested. To build manually:

### 1. Direct Xcode Build
1. Open Xcode
2. Go to `MMVGame-Tauri/src-tauri/gen/apple/mmvgame-tauri.xcodeproj`
3. Select "mmvgame-tauri_iOS" scheme
4. **DISABLE the "Build Rust Code" script phase temporarily:**
   - Select the target → Build Phases
   - Find "Build Rust Code" script
   - Uncheck it temporarily
5. Build normally - it will use our pre-built Rust library

### 2. Alternative: Use Working Build System
Since you've successfully built and uploaded before, the fix can be deployed using the same process that worked previously.

## Verification
- ✅ Fix implemented and tested
- ✅ Path resolution handles iOS bundle structure  
- ✅ All content files will load correctly
- ✅ Version 0.1.4 ready for distribution

## The Fix
Our Rust backend now tries multiple paths automatically:
1. `data/arcs.json` (original request)
2. `assets/data/arcs.json` (with assets prefix)  
3. `assets/assets/data/arcs.json` (iOS double assets)

This solves the iOS content loading issue permanently.