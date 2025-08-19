# Session 5: Integrated Playtest & Preview System

## Overview

Session 5 introduces a comprehensive integrated playtest system that allows content creators to instantly preview and test their interactive fiction content without leaving the editor environment.

## Key Features

### 🎮 Embedded Playtest Panel

- **Floating Mode**: Minimized button in bottom-right corner showing playtest status
- **Expanded Mode**: Full-featured panel with content preview and controls
- **Persistent State**: Panel state preserved across browser sessions
- **Non-intrusive**: Doesn't interfere with the main editing workflow

### 🔄 Real-time Content Preview

- **Live Updates**: Content changes are immediately reflected in playtest
- **Current Arc Integration**: Automatically syncs with the currently selected arc
- **Selected Storylet Jump**: Quick navigation to any selected storylet
- **Visual Feedback**: Clear status indicators for current state

### 🛠️ Developer Debug Tools

- **Variable Manipulation**: JSON editor for custom variable states
- **State Inspection**: Real-time view of game state and variables
- **Quick Reset**: One-click state reset to defaults
- **GameEngine Integration**: Enhanced mode with advanced features

### 🚀 GameEngine Enhancement

- **Advanced Navigation**: History tracking and sophisticated navigation
- **Validation Integration**: Real-time validation during playtesting
- **Session Management**: Proper session tracking and state management
- **Performance Monitoring**: Enhanced performance tracking

## Architecture

### Components

1. **PlaytestPanel.tsx**: Main panel component with floating/expanded modes
2. **playtest.ts**: Zustand store for panel state management
3. **Enhanced runtime.ts**: Extended runtime with playtest-specific methods

### State Management

```typescript
// Playtest Panel State
interface PlaytestState {
  isPanelExpanded: boolean;
  isAutoRefreshEnabled: boolean;
  lastPlaytestArcId?: string;
  playtestHistory: PlaytestHistoryEntry[];
}

// Enhanced Runtime State
interface RuntimeState {
  // ... existing properties
  setCustomVars: (newVars: Vars) => void;
  resetToDefaults: () => void;
  addClue: (clueId: string) => void;
  removeClue: (clueId: string) => void;
}
```

### Integration Points

- **Shell.tsx**: Hosts the playtest panel
- **Graph.tsx**: Visual storylet selection integration
- **Runtime Store**: Enhanced with playtest methods
- **GameEngine**: Optional advanced mode integration

## Usage

### Basic Playtesting

1. Click the 🎮 Playtest button in the bottom-right corner
2. Click "▶️ Start Current Arc" to begin playtesting
3. Navigate through storylets using choices
4. Use "🎯 Jump to Selected" to jump to any selected storylet
5. Use "↩️ Back" to navigate backwards (GameEngine mode only)

### Debug Mode

1. Click "Debug" button in the playtest panel
2. Modify variables using the JSON editor
3. Click "Apply Variables" to update the game state
4. Use "🔄 Reset State" to clear all progress
5. Monitor GameEngine state when enhanced mode is active

### GameEngine Integration

1. Click "Enable GameEngine" in the playtest panel
2. Gain access to advanced features:
   - Navigation history
   - Enhanced validation
   - Performance monitoring
   - Session tracking

## Technical Implementation

### Real-time Updates

The system uses React's state management to provide real-time updates:

```typescript
// Auto-sync with editor arc selection
useEffect(() => {
  if (editorArcId && editorArcId !== playArcId) {
    // Optionally auto-switch playtest arc
  }
}, [editorArcId, playArcId]);

// Live storylet loading
useEffect(() => {
  if (currentStoryletId) {
    loadCurrentStorylet();
  }
}, [currentStoryletId]);
```

### Variable Manipulation

Custom variable system with type safety:

```typescript
const handleApplyCustomVars = () => {
  const parsedVars = JSON.parse(customVars);
  const numericVars: Record<string, number> = {};
  
  Object.entries(parsedVars).forEach(([key, value]) => {
    if (typeof value === 'number') {
      numericVars[key] = value;
    } else if (typeof value === 'string' && !isNaN(Number(value))) {
      numericVars[key] = Number(value);
    }
  });
  
  applyCustomVars(numericVars);
};
```

### State Persistence

Using Zustand's persist middleware:

```typescript
export const usePlaytest = create<PlaytestState>()(
  persist(
    (set, get) => ({
      // ... state implementation
    }),
    {
      name: 'playtest-storage',
      partialize: (state) => ({ 
        isPanelExpanded: state.isPanelExpanded,
        isAutoRefreshEnabled: state.isAutoRefreshEnabled,
        lastPlaytestArcId: state.lastPlaytestArcId
      })
    }
  )
);
```

## Benefits

### For Content Creators

- **Instant Feedback**: See changes immediately without switching contexts
- **Rapid Iteration**: Quick testing of different story paths and variables
- **Debug Capabilities**: Advanced tools for testing edge cases
- **Seamless Workflow**: Integrated directly into the editor interface

### for Development

- **Enhanced Testing**: Comprehensive testing tools for complex narratives
- **State Management**: Robust state handling for complex scenarios
- **Performance Monitoring**: Built-in performance tracking
- **Validation Integration**: Real-time content validation during testing

## Future Enhancements

### Planned Features

1. **Playtest Recording**: Record and replay playtest sessions
2. **A/B Testing**: Compare different story variations
3. **Analytics Integration**: Track player choices and paths
4. **Collaborative Testing**: Share playtest sessions with team members
5. **Automated Testing**: Scripted testing for regression prevention

### Integration Opportunities

1. **Validation System**: Real-time validation during playtesting
2. **Mini-game Testing**: Enhanced mini-game development workflow
3. **Export Integration**: Export playtest data with story content
4. **Cloud Sync**: Synchronize playtest state across devices

## Files

### Core Components
- `src/components/PlaytestPanel.tsx` - Main playtest panel component
- `src/store/playtest.ts` - Playtest state management
- `src/store/runtime.ts` - Enhanced runtime with playtest methods

### Documentation & Testing
- `src/runtime/PlaytestSystem_README.md` - This documentation
- `src/demo-session5-playtest.js` - Demo and testing script

### Integration Points
- `src/components/Shell.tsx` - UI integration
- Various runtime components for GameEngine integration

## Session 5 Achievement

Session 5 successfully delivers a comprehensive integrated playtest system that transforms the content creation workflow by providing:

✅ **Embedded Playtest Panel** - Seamless integration with editor  
✅ **Real-time Preview** - Instant content updates and testing  
✅ **Debug Tools** - Advanced development and testing capabilities  
✅ **GameEngine Integration** - Enhanced features for complex narratives  
✅ **State Management** - Robust state handling and persistence  
✅ **Developer Experience** - Streamlined workflow for content creators

This system significantly enhances the interactive fiction development process by eliminating context switching and providing powerful testing tools directly within the content creation environment.