# Mini-Game Manual Test Matrix

## Overview
This document provides comprehensive testing instructions for all five mini-game templates integrated into the MMV Interactive Fiction Player.

## General Test Setup

### Prerequisites
1. Launch the MMV Player application
2. Navigate to the play screen with an active storylet
3. Ensure a storylet has choices with `minigameRef` properties pointing to test mini-games

### Test Environment
- **Browsers**: Chrome 80+, Firefox 75+, Safari 13+, Edge 80+
- **Devices**: Desktop (keyboard/mouse), Tablet (touch), Mobile (touch)
- **Accessibility**: Test with screen readers (NVDA, JAWS, VoiceOver)

---

## 1. Pattern Memory Game

### Game Configuration
```json
{
  "id": "test-pattern-memory",
  "name": "Pattern Memory Challenge",
  "description": "Remember and repeat the pattern",
  "type": "puzzle",
  "difficulty": "medium",
  "timeLimit": 60,
  "maxAttempts": 3,
  "config": {
    "puzzleType": "pattern-memory",
    "symbols": [0, 1, 2, 3, 4, 5, 6, 7, 8] // 3x3 grid
  }
}
```

### Test Cases

#### TC1.1: Basic Gameplay
- **Action**: Start game, watch pattern sequence, repeat correctly
- **Expected**: 
  - ✅ Pattern shows with highlighted cells (800ms each)
  - ✅ User can click cells in correct order
  - ✅ Correct completion advances to next level
  - ✅ Score increases based on level and time remaining

#### TC1.2: Error Handling
- **Action**: Click wrong cell during sequence repetition
- **Expected**: 
  - ✅ Error feedback shown
  - ✅ Attempts counter decreases
  - ✅ Game resets current level
  - ✅ Game ends after max attempts exceeded

#### TC1.3: Progressive Difficulty
- **Action**: Complete multiple levels successfully
- **Expected**: 
  - ✅ Sequence length increases with level
  - ✅ Grid remains navigable at higher levels
  - ✅ Performance metrics track correctly

#### TC1.4: Accessibility
- **Action**: Navigate using keyboard and screen reader
- **Expected**: 
  - ✅ All cells focusable with Tab
  - ✅ Cell positions announced clearly
  - ✅ Current game state communicated
  - ✅ Instructions read aloud properly

#### TC1.5: Time Pressure
- **Action**: Let timer run low during gameplay
- **Expected**: 
  - ✅ Time counter updates visually
  - ✅ Critical time styling appears
  - ✅ Game ends when time expires
  - ✅ Partial progress not lost

---

## 2. Word Puzzle Game

### Game Configuration
```json
{
  "id": "test-word-puzzle",
  "name": "Word Unscrambler",
  "description": "Unscramble the letters to form words",
  "type": "puzzle",
  "difficulty": "easy",
  "timeLimit": 120,
  "maxAttempts": 3,
  "config": {
    "puzzleType": "word-puzzle",
    "symbols": [
      {"word": "MYSTERY", "hint": "Something unexplained"},
      {"word": "TREASURE", "hint": "Valuable items"},
      {"word": "ADVENTURE", "hint": "Exciting journey"}
    ]
  }
}
```

### Test Cases

#### TC2.1: Word Solving
- **Action**: Unscramble displayed letters correctly
- **Expected**: 
  - ✅ Scrambled letters display clearly
  - ✅ Input accepts uppercase letters
  - ✅ Correct answer advances to next word
  - ✅ Progress tracking works

#### TC2.2: Hint System
- **Action**: Use hint button during puzzle
- **Expected**: 
  - ✅ Hint displays relevant information
  - ✅ Hint usage tracked and scored
  - ✅ Limited hint usage enforced
  - ✅ Score penalty applied for hints

#### TC2.3: Letter Shuffling
- **Action**: Use shuffle button to rearrange letters
- **Expected**: 
  - ✅ Letters rearrange randomly
  - ✅ Original word unchanged
  - ✅ Visual feedback provided
  - ✅ No scoring penalty

#### TC2.4: Input Validation
- **Action**: Enter various invalid inputs
- **Expected**: 
  - ✅ Empty input handled gracefully
  - ✅ Special characters filtered
  - ✅ Length limits enforced
  - ✅ Case insensitive matching

#### TC2.5: Multi-Word Progression
- **Action**: Complete multiple words in sequence
- **Expected**: 
  - ✅ Word counter advances
  - ✅ Difficulty increases appropriately
  - ✅ Cumulative scoring works
  - ✅ Final results accurate

---

## 3. Navigation Maze Game

### Game Configuration
```json
{
  "id": "test-navigation-maze",
  "name": "Maze Navigator",
  "description": "Navigate through the maze to reach the goal",
  "type": "navigation",
  "difficulty": "medium",
  "timeLimit": 180,
  "config": {
    "mapSize": "10",
    "startPosition": [0, 0],
    "goalPosition": [9, 9],
    "movingObstacles": true,
    "visibilityRadius": 10
  }
}
```

### Test Cases

#### TC3.1: Basic Movement
- **Action**: Use arrow keys/WASD to navigate
- **Expected**: 
  - ✅ Player moves in correct directions
  - ✅ Wall collision prevention works
  - ✅ Move counter updates
  - ✅ Visual position updates

#### TC3.2: Path Finding
- **Action**: Navigate from start to goal
- **Expected**: 
  - ✅ Maze has guaranteed solvable path
  - ✅ Goal detection works
  - ✅ Success state triggers properly
  - ✅ Score calculated based on efficiency

#### TC3.3: Moving Obstacles
- **Action**: Encounter moving obstacles during navigation
- **Expected**: 
  - ✅ Obstacles move periodically
  - ✅ Collision detection works
  - ✅ Appropriate feedback given
  - ✅ Game state remains consistent

#### TC3.4: Limited Visibility
- **Action**: Test with reduced visibility radius
- **Expected**: 
  - ✅ Only nearby cells visible
  - ✅ Exploration reveals new areas
  - ✅ Fog of war effect works
  - ✅ Performance remains smooth

#### TC3.5: Touch Controls
- **Action**: Navigate using touch on mobile device
- **Expected**: 
  - ✅ Adjacent cell clicking works
  - ✅ Invalid moves prevented
  - ✅ Visual feedback clear
  - ✅ Performance acceptable

---

## 4. Quick Reaction Game

### Game Configuration
```json
{
  "id": "test-quick-reaction",
  "name": "Reaction Timer",
  "description": "React quickly when you see the target",
  "type": "action",
  "difficulty": "medium",
  "timeLimit": 90,
  "config": {
    "symbols": ["red", "blue", "green", "yellow"]
  }
}
```

### Test Cases

#### TC4.1: Reaction Timing
- **Action**: Click/press space when target appears
- **Expected**: 
  - ✅ Accurate timing measurement
  - ✅ Target detection works
  - ✅ Reaction time display correct
  - ✅ Performance tracking accurate

#### TC4.2: False Start Detection
- **Action**: React before target appears
- **Expected**: 
  - ✅ False start detected
  - ✅ Appropriate penalty applied
  - ✅ Round resets properly
  - ✅ Feedback message clear

#### TC4.3: Multiple Rounds
- **Action**: Complete full set of reaction tests
- **Expected**: 
  - ✅ Round progression works
  - ✅ Average calculation correct
  - ✅ Best time tracking works
  - ✅ Final results accurate

#### TC4.4: Challenge Variety
- **Action**: Experience different challenge types
- **Expected**: 
  - ✅ Color challenges work
  - ✅ Symbol challenges work
  - ✅ Direction challenges work
  - ✅ Word challenges work

#### TC4.5: Input Methods
- **Action**: Test keyboard and mouse reactions
- **Expected**: 
  - ✅ Space/Enter key works
  - ✅ Mouse clicking works
  - ✅ Touch tapping works
  - ✅ Timing accuracy consistent

---

## 5. Logic Sequence Game

### Game Configuration
```json
{
  "id": "test-logic-sequence",
  "name": "Sequence Solver",
  "description": "Find the pattern and complete the sequence",
  "type": "puzzle",
  "difficulty": "hard",
  "timeLimit": 150,
  "maxAttempts": 3,
  "config": {
    "puzzleType": "logic-sequence"
  }
}
```

### Test Cases

#### TC5.1: Pattern Recognition
- **Action**: Identify and complete various sequence patterns
- **Expected**: 
  - ✅ Arithmetic sequences work
  - ✅ Fibonacci sequences work
  - ✅ Doubling sequences work
  - ✅ Alternating sequences work

#### TC5.2: Hint System
- **Action**: Use hints to understand patterns
- **Expected**: 
  - ✅ Relevant hints provided
  - ✅ Hint usage tracked
  - ✅ Score penalty applied
  - ✅ Limited hint availability

#### TC5.3: Input Validation
- **Action**: Enter various answer formats
- **Expected**: 
  - ✅ Numbers accepted correctly
  - ✅ Letters handled if applicable
  - ✅ Invalid input handled
  - ✅ Case sensitivity appropriate

#### TC5.4: Difficulty Progression
- **Action**: Advance through multiple levels
- **Expected**: 
  - ✅ Sequence complexity increases
  - ✅ Pattern variety maintained
  - ✅ Scoring scales appropriately
  - ✅ Level progression smooth

#### TC5.5: Study Phase
- **Action**: Use study time before answering
- **Expected**: 
  - ✅ Sequence displays clearly
  - ✅ Study time adequate
  - ✅ Transition to input smooth
  - ✅ No time pressure during study

---

## Integration Tests

### INT1: Story Integration
- **Action**: Trigger mini-games from story choices
- **Expected**: 
  - ✅ Mini-game opens correctly
  - ✅ Story context preserved
  - ✅ Return to story after completion
  - ✅ Choice navigation continues

### INT2: Reward Processing
- **Action**: Complete mini-games with different outcomes
- **Expected**: 
  - ✅ Success rewards applied
  - ✅ Failure consequences handled
  - ✅ Story state updated correctly
  - ✅ Clues/flags processed

### INT3: Save System
- **Action**: Complete mini-games and check save state
- **Expected**: 
  - ✅ Mini-game results saved
  - ✅ Story progress preserved
  - ✅ Autosave triggers correctly
  - ✅ Load state works properly

---

## Accessibility Tests

### ACC1: Screen Reader Support
- **Action**: Navigate entire mini-game experience with screen reader
- **Expected**: 
  - ✅ All content announced
  - ✅ Game state communicated
  - ✅ Instructions clear
  - ✅ Results accessible

### ACC2: Keyboard Navigation
- **Action**: Complete mini-games using only keyboard
- **Expected**: 
  - ✅ All controls accessible
  - ✅ Focus indicators visible
  - ✅ Tab order logical
  - ✅ Shortcuts work

### ACC3: High Contrast Mode
- **Action**: Test in high contrast display mode
- **Expected**: 
  - ✅ All elements visible
  - ✅ Contrast ratios adequate
  - ✅ Focus indicators clear
  - ✅ Game state distinguishable

### ACC4: Motion Sensitivity
- **Action**: Test with reduced motion preferences
- **Expected**: 
  - ✅ Animations respect preferences
  - ✅ Essential motion preserved
  - ✅ Alternative feedback provided
  - ✅ No functionality lost

---

## Performance Tests

### PERF1: Load Time
- **Action**: Measure mini-game loading performance
- **Expected**: 
  - ✅ Overlay appears <300ms
  - ✅ Game ready <500ms
  - ✅ No blocking operations
  - ✅ Smooth animations

### PERF2: Memory Usage
- **Action**: Monitor memory during extended play
- **Expected**: 
  - ✅ No memory leaks
  - ✅ Cleanup after games
  - ✅ Stable performance
  - ✅ Reasonable memory footprint

### PERF3: Mobile Performance
- **Action**: Test on lower-end mobile devices
- **Expected**: 
  - ✅ Responsive interactions
  - ✅ Smooth animations
  - ✅ No lag during gameplay
  - ✅ Battery usage reasonable

---

## Error Handling Tests

### ERR1: Network Issues
- **Action**: Simulate network interruption during gameplay
- **Expected**: 
  - ✅ Game continues offline
  - ✅ State preserved locally
  - ✅ Recovery when online
  - ✅ User feedback appropriate

### ERR2: Invalid Configurations
- **Action**: Load mini-games with malformed config
- **Expected**: 
  - ✅ Graceful degradation
  - ✅ Default values used
  - ✅ Error messages helpful
  - ✅ No crashes

### ERR3: Timeout Scenarios
- **Action**: Let various timers expire
- **Expected**: 
  - ✅ Timeout detection works
  - ✅ Game ends gracefully
  - ✅ Results calculated correctly
  - ✅ Story continues properly

---

## Browser-Specific Tests

### BROWSER1: Chrome/Chromium
- Test all features in latest Chrome
- Verify performance optimizations
- Check developer tools integration

### BROWSER2: Firefox
- Test all features in latest Firefox
- Verify accessibility tools work
- Check any Firefox-specific behaviors

### BROWSER3: Safari
- Test all features in Safari
- Verify iOS Safari compatibility
- Check any WebKit-specific issues

### BROWSER4: Edge
- Test all features in latest Edge
- Verify Windows-specific behaviors
- Check accessibility tools integration

---

## Regression Tests

After any changes to mini-game code, verify:

1. **Core Functionality**: All games start, run, and complete correctly
2. **Integration Points**: Story flow, reward processing, save system
3. **Performance**: No degradation in loading or runtime performance  
4. **Accessibility**: All accessibility features still work
5. **Cross-Platform**: Consistent behavior across devices/browsers

---

## Test Result Template

For each test case, record:

```
Test Case: [ID]
Date: [YYYY-MM-DD]
Tester: [Name]
Environment: [Browser/Device]
Status: [PASS/FAIL/BLOCKED]
Notes: [Observations, issues, etc.]
```

---

## Known Issues & Workarounds

Document any discovered issues here with:
- Description
- Reproduction steps
- Workaround (if available)
- Priority/Severity
- Fix timeline

---

This test matrix ensures comprehensive coverage of all mini-game functionality while maintaining focus on user experience, accessibility, and integration with the main story engine.