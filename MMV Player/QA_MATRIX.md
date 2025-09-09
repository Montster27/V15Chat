# MMV Player QA Testing Matrix

This document outlines the comprehensive testing matrix for the MMV Interactive Fiction Player across supported platforms and devices.

## Supported Platforms

### macOS Desktop
- **macOS Intel (x64)**: macOS 11.0+ (Big Sur)
- **macOS Apple Silicon (ARM64)**: macOS 11.0+ (Big Sur)

### iOS Mobile
- **iPhone Models**: iPhone 12, iPhone 13, iPhone 14, iPhone 15 series
- **iPad Models**: iPad Air (4th gen+), iPad Pro (11-inch, 12.9-inch)
- **iOS Version**: iOS 14.0+

## Automated Test Coverage

| Test Category | Script | Coverage |
|---------------|--------|----------|
| Navigation Regression | `npm run qa:trace` | Golden path validation, deterministic storylet traversal |
| Save/Load Integrity | `npm run qa:saves` | Serialization/deserialization, state drift detection |
| Minigame Routes | `npm run qa:minigames` | Success/failure pathway validation |
| System Preflight | `npm run qa:preflight` | Runtime checks, basic functionality validation |

## Manual Testing Checklist

### Phase-10 Release Manual Tests

#### 1. First-Run Experience
**Platform**: All supported devices

**Steps**:
- [ ] Clean install of MMV Player
- [ ] Verify default bundle is automatically installed on first launch
- [ ] Confirm entry storylet loads correctly
- [ ] Check that UI elements are properly scaled for device
- [ ] Verify accessibility features work (VoiceOver on iOS, screen readers on macOS)

**Expected Results**:
- App launches without errors
- Default bundle appears in bundle selection
- Entry storylet displays with proper formatting
- All interactive elements are accessible

---

#### 2. Bundle Import and Management
**Platform**: All supported devices

**Steps**:
- [ ] Import new bundle from file system
- [ ] Verify bundle appears in bundle list with correct metadata
- [ ] Switch between multiple installed bundles
- [ ] Attempt to import invalid/corrupted bundle file
- [ ] Remove bundle and confirm deletion

**Expected Results**:
- Valid bundles import successfully and display correct information
- Bundle switching preserves separate game states
- Invalid bundles show appropriate error messages
- Bundle deletion removes files and clears associated saves

---

#### 3. Story Playthrough - Complete Arc
**Platform**: All supported devices

**Steps**:
- [ ] Start new game from entry storylet
- [ ] Make choices through complete story arc
- [ ] Verify storylet content displays correctly (text, images, audio)
- [ ] Check that choice effects persist (flags, clues, unlocked content)
- [ ] Complete arc and verify ending conditions
- [ ] Navigate to Journal and verify history is recorded

**Expected Results**:
- All storylets display correctly across devices
- Media content (images, audio) loads properly
- Game state changes are applied consistently
- Journal accurately reflects player journey
- Arc completion triggers appropriate rewards/flags

---

#### 4. Minigame Integration Testing
**Platform**: All supported devices

**Success Path**:
- [ ] Trigger minigame from storylet choice
- [ ] Complete minigame successfully
- [ ] Verify success rewards are applied (clues, flags, storylet unlocks)
- [ ] Confirm navigation continues to correct success storylet
- [ ] Check that game state reflects minigame completion

**Failure Path**:
- [ ] Trigger same minigame type
- [ ] Fail minigame intentionally
- [ ] Verify failure consequences are applied
- [ ] Confirm navigation goes to correct failure storylet
- [ ] Test that failure state doesn't break subsequent gameplay

**Expected Results**:
- Minigames display correctly on all screen sizes
- Touch/click interactions work reliably
- Success and failure paths navigate to correct storylets
- Rewards and consequences are applied correctly
- Game state remains consistent after minigame completion

---

#### 5. Autosave After Navigation
**Platform**: All supported devices

**Steps**:
- [ ] Make choice that triggers storylet transition
- [ ] Force-quit application immediately after transition
- [ ] Restart application and continue game
- [ ] Verify player is at correct storylet (post-choice)
- [ ] Check that game state includes choice effects
- [ ] Verify autosave timestamp is recent

**Expected Results**:
- Autosave occurs immediately after navigation
- Game state is preserved accurately across app restarts
- No progress is lost during unexpected app termination
- Autosave slot is properly maintained

---

#### 6. Autosave After Minigame
**Platform**: All supported devices

**Steps**:
- [ ] Complete minigame (success or failure)
- [ ] Force-quit application after minigame completion screen
- [ ] Restart application and continue game
- [ ] Verify minigame results are saved (rewards/consequences applied)
- [ ] Check that subsequent storylet reflects minigame outcome
- [ ] Confirm autosave includes minigame completion data

**Expected Results**:
- Minigame completion triggers immediate autosave
- Minigame results are preserved across app restarts
- Navigation to post-minigame storylet is correctly saved
- All rewards and flags from minigame are persistent

## Device-Specific Considerations

### iPhone Testing Notes
- **Screen Sizes**: Test on various iPhone screen sizes (5.4", 6.1", 6.7")
- **Orientation**: Verify portrait mode functionality and layout
- **Safe Areas**: Confirm content respects notch and home indicator areas
- **Touch Targets**: Validate minimum touch target sizes (44pt)

### iPad Testing Notes
- **Screen Real Estate**: Verify content scales appropriately for larger screens
- **Orientation**: Test both portrait and landscape orientations
- **Multitasking**: Test Split View and Slide Over compatibility
- **Apple Pencil**: Verify compatibility if touch interactions support pressure

### macOS Testing Notes
- **Window Resizing**: Test various window sizes and aspect ratios
- **Keyboard Navigation**: Verify full keyboard accessibility
- **Menu Integration**: Test native menu bar integration
- **File Management**: Verify bundle import through Finder integration

## Performance Benchmarks

### Load Time Targets
- **Bundle Loading**: < 2 seconds for medium-sized bundles (1000 storylets)
- **Save/Load Operations**: < 500ms for typical save file sizes
- **Storylet Transitions**: < 300ms for standard navigation
- **Minigame Launch**: < 1 second from choice selection to game start

### Memory Usage Targets
- **iOS**: < 150MB for typical story bundles
- **macOS**: < 200MB for large story collections
- **Bundle Cache**: Efficient cleanup of unused assets

## Accessibility Testing

### Required Tests (All Platforms)
- [ ] VoiceOver/Screen Reader compatibility
- [ ] High Contrast mode support
- [ ] Dynamic Type/Font scaling (iOS) / System font preferences (macOS)
- [ ] Reduced Motion preference handling
- [ ] Color blindness considerations (sufficient contrast ratios)
- [ ] Keyboard-only navigation (macOS)

## Error Handling Validation

### Stress Testing Scenarios
- [ ] Network interruption during bundle download
- [ ] Storage full during save operations
- [ ] Memory pressure during large bundle loading
- [ ] App backgrounding during minigame play
- [ ] System volume changes during audio storylets

### Recovery Testing
- [ ] Corrupted save file recovery
- [ ] Missing bundle asset handling
- [ ] Invalid content bundle graceful degradation
- [ ] Database corruption recovery

## Release Validation Checklist

### Pre-Release (Phase-10)
- [ ] All automated tests pass (`npm run qa`)
- [ ] Manual testing completed on minimum 2 iOS devices and 1 macOS device
- [ ] Performance benchmarks met
- [ ] Accessibility audit completed
- [ ] Error handling scenarios validated

### Post-Release Monitoring
- [ ] Crash analytics reviewed for new issues
- [ ] User feedback monitored for platform-specific problems
- [ ] Performance metrics tracked across device types
- [ ] App Store rating/review analysis for device-specific issues

---

## Testing Environment Setup

### iOS Simulator Testing
```bash
# Launch iOS Simulator for testing
npm run tauri:ios
# Or specific device
xcrun simctl boot "iPhone 15 Pro"
```

### macOS Testing
```bash
# Development build
npm run tauri:dev

# Production build testing  
npm run tauri:build
```

### Automated Test Execution
```bash
# Full QA suite
npm run qa

# Individual test suites
npm run qa:preflight
npm run qa:trace
npm run qa:saves  
npm run qa:minigames
```

## Bug Reporting Template

When reporting device-specific issues, include:
- **Device/Platform**: Specific model and OS version
- **App Version**: MMV Player version and build number
- **Bundle**: Name and version of content bundle being tested
- **Reproduction Steps**: Detailed steps to reproduce the issue
- **Expected vs Actual**: Clear description of expected behavior vs what occurred
- **Screenshots/Logs**: Visual evidence and relevant log output
- **Workarounds**: Any discovered workarounds or alternative flows

---

*Last Updated: Phase-10 Release Preparation*
*Next Review: Post Phase-10 Release*