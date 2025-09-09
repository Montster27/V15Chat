# @mmv/runtime-core

Core runtime engines for MMV Interactive Fiction Player

## Installation

```bash
npm install @mmv/runtime-core
```

## Quick Start

```typescript
import { GameEngine, RuntimeAdapter } from '@mmv/runtime-core';

// Initialize the game engine
const gameEngine = new GameEngine({ debugMode: true });

// Load your content bundle
const result = gameEngine.initialize(contentBundle);

if (result.success) {
  // Start playing
  const state = gameEngine.getCurrentState();
  console.log('Current storylet:', state.currentStorylet?.title);
}
```

## Core Engines

### GameEngine
The main orchestrator that coordinates all other engines.

```typescript
const engine = new GameEngine({
  debugMode: true,
  autoSave: false,
  strictMode: false
});
```

### NavigationEngine
Handles storylet navigation and pathfinding.

```typescript
const navEngine = new NavigationEngine();
const result = navEngine.navigateByChoice(choice, currentStorylet, contentBundle, gameState);
```

### RuntimeAdapter
Provides optimized content lookup functions.

```typescript
const adapter = new RuntimeAdapter({ cacheResults: true });
adapter.initialize(contentBundle);

const storylet = adapter.getStorylet('storylet-id');
const clues = adapter.getCluesByCategory('mystery');
```

## Content Format

Runtime-core expects content bundles with this structure:

```typescript
interface ContentBundle {
  manifest: StoryManifest;
  arcs: Arc[];
  storylets: Storylet[];
  clues: Clue[];
  minigames: Minigame[];
}
```

## Development

See [LOCAL_DEV_SETUP.md](../../LOCAL_DEV_SETUP.md) for development workflow.

## License

MIT