# Snake Game - iOS with Tauri

A classic Snake game built with HTML5 Canvas and JavaScript, packaged with Tauri for iOS deployment via TestFlight.

## Features

- 🐍 Classic Snake gameplay
- 📱 Mobile-optimized touch controls
- 🎮 Keyboard controls (WASD/Arrow keys)
- 📊 Score tracking with local high score
- 🎨 Retro green-on-black styling
- 🔄 Smooth game loop and collision detection

## Development Setup

### Prerequisites

- Node.js and npm
- Rust (latest stable)
- Xcode (for iOS development)
- Apple Developer Account (for TestFlight)

### Installation

1. **Clone and setup**:
   ```bash
   cd snake-game
   npm install
   ```

2. **Add iOS Rust targets**:
   ```bash
   rustup target add aarch64-apple-ios x86_64-apple-ios aarch64-apple-ios-sim
   ```

### Running the Game

1. **Web Development Server**:
   ```bash
   npm run dev
   # Visit http://localhost:1420
   ```

2. **Desktop App**:
   ```bash
   npm run tauri:dev
   ```

## iOS Deployment

### 1. Configure Developer Team

Edit `src-tauri/tauri.conf.json`:
```json
{
  "bundle": {
    "iOS": {
      "developerTeam": "YOUR_TEAM_ID_HERE"
    }
  }
}
```

Find your Team ID in:
- Xcode → Preferences → Accounts → Your Apple ID → Team Details
- Or Apple Developer Portal → Membership

### 2. Build for iOS

```bash
# Build iOS app
npm run tauri:ios

# Or build for specific device
npx tauri ios build --target aarch64-apple-ios
```

### 3. TestFlight Deployment

1. **Open Xcode Project**:
   ```bash
   open src-tauri/gen/apple/snake-game.xcodeproj
   ```

2. **Configure Signing**:
   - Select project in navigator
   - Go to "Signing & Capabilities"
   - Select your Team
   - Ensure Bundle ID matches: `com.snakegame.app`

3. **Archive and Upload**:
   - Product → Archive
   - Window → Organizer → Archives
   - Select your archive → "Distribute App"
   - Choose "App Store Connect"
   - Upload to TestFlight

4. **TestFlight Setup**:
   - Visit [App Store Connect](https://appstoreconnect.apple.com)
   - Go to TestFlight tab
   - Add internal testers
   - Provide build for testing

### 4. App Store Submission (Optional)

After TestFlight testing:
1. App Store Connect → App Store tab
2. Create new version
3. Fill app metadata
4. Submit for review

## Game Controls

### Desktop
- **Arrow Keys** or **WASD**: Change direction
- **Space**: Pause/Resume
- **Start/Pause/Reset**: UI buttons

### Mobile
- **Swipe**: Change direction
- **Touch Controls**: On-screen directional buttons
- **Tap buttons**: Start/Pause/Reset

## Project Structure

```
snake-game/
├── index.html          # Game UI and layout
├── game.js            # Snake game engine
├── package.json       # Node.js configuration
├── src-tauri/         # Tauri configuration
│   ├── tauri.conf.json # App configuration
│   ├── Cargo.toml     # Rust dependencies
│   ├── src/main.rs    # Rust main file
│   └── icons/         # App icons (all sizes)
└── dist/              # Built web assets
```

## Technical Details

### Game Engine
- **Grid-based movement**: 20x20 grid system
- **Collision detection**: Wall and self-collision
- **Food generation**: Random placement avoiding snake body
- **Score system**: +10 points per food item
- **Local storage**: Persistent high score

### Mobile Optimizations
- **Touch gestures**: Swipe detection with minimum distance
- **Responsive design**: Scales to device screen size
- **Touch buttons**: Alternative to swipe controls
- **Viewport configuration**: Prevents zooming

### Performance
- **Canvas rendering**: Hardware-accelerated drawing
- **Game loop**: 150ms intervals for smooth gameplay
- **Memory management**: Efficient snake body tracking
- **Battery optimization**: Pauses when inactive

## Troubleshooting

### iOS Build Issues

1. **Code signing errors**:
   - Verify Apple Developer Account status
   - Check Team ID in tauri.conf.json
   - Ensure valid provisioning profile

2. **Rust compilation errors**:
   - Update Rust: `rustup update`
   - Clear cache: `cargo clean`
   - Verify iOS targets: `rustup target list --installed`

3. **Xcode project issues**:
   - Delete derived data: Xcode → Preferences → Locations
   - Clean build folder: Product → Clean Build Folder
   - Regenerate project: `npx tauri ios init`

### Game Issues

1. **Touch controls not working**:
   - Check viewport meta tag
   - Verify touch event listeners
   - Test on actual device (not simulator)

2. **Performance issues**:
   - Reduce game speed in game.js
   - Check for memory leaks
   - Optimize canvas rendering

## License

MIT License - feel free to modify and distribute.

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Test on iOS device
5. Submit pull request

---

**Happy Snake Gaming! 🐍**