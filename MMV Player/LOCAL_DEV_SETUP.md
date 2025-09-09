# MMV Runtime-Core Local Development Setup

This guide explains how to work with the `packages/runtime-core` package during local development.

## Package Structure

```
/MMV Player/
├── packages/runtime-core/          # Standalone runtime package
│   ├── src/
│   │   ├── engines/               # Core game engines
│   │   │   ├── GameEngine.ts      # Main game orchestrator
│   │   │   ├── NavigationEngine.ts # Story navigation logic
│   │   │   ├── StoryletResolver.ts # Content resolution
│   │   │   ├── ConditionEvaluator.ts # Requirements checking
│   │   │   ├── MiniGameEngine.ts  # Minigame management
│   │   │   └── ValidationEngine.ts # Content validation
│   │   ├── adapters/
│   │   │   └── RuntimeAdapter.ts  # Content bundle interface
│   │   ├── types/                 # TypeScript type definitions
│   │   └── index.ts              # Main exports
│   ├── package.json
│   └── tsconfig.json
├── src/runtime/                   # Local dev imports
│   ├── index.ts                  # Re-exports from packages/runtime-core
│   ├── NavigationEngine.ts       # Dev import wrapper
│   └── ConditionEvaluator.ts     # Dev import wrapper
└── src/components/DevTools.tsx    # Development utilities
```

## Development Workflow

### 1. Building the Runtime Package

```bash
cd packages/runtime-core
npm run build
```

This compiles TypeScript to the `dist/` directory.

### 2. Local Development Imports

During development, the app imports from `src/runtime/*`, which re-exports from `packages/runtime-core/src/*`.

**Example:**
```typescript
// In src/components/DevTools.tsx
import { NavigationEngine } from '../runtime/NavigationEngine';

// This actually imports from:
// packages/runtime-core/src/engines/NavigationEngine.js
```

### 3. Production Imports

For production builds, you would install the runtime-core package and import directly:

```bash
npm install @mmv/runtime-core
```

```typescript
// Production import
import { NavigationEngine } from '@mmv/runtime-core';
```

## Available Engines

### 1. GameEngine
Main orchestrator that coordinates all other engines.

```typescript
import { GameEngine } from '../runtime/index';

const engine = new GameEngine({ debugMode: true });
const result = engine.initialize(contentBundle);
```

### 2. NavigationEngine  
Handles storylet navigation and pathfinding.

```typescript
import { NavigationEngine } from '../runtime/NavigationEngine';

const navEngine = new NavigationEngine({ debugMode: true });
const sanityResult = navEngine.performSanityStep(contentBundle);
```

### 3. StoryletResolver
Resolves storylet access and choice availability.

```typescript
import { StoryletResolver } from '../runtime/index';

const resolver = new StoryletResolver();
const availableChoices = resolver.getAvailableChoices(storylet, gameState);
```

### 4. ConditionEvaluator
Evaluates requirements and conditions.

```typescript
import { ConditionEvaluator } from '../runtime/ConditionEvaluator';

const evaluator = new ConditionEvaluator({ debugMode: true });
const satisfied = evaluator.evaluateRequirements(requirements, gameState);
```

### 5. MiniGameEngine
Manages minigame sessions and scoring.

```typescript
import { MiniGameEngine } from '../runtime/index';

const miniEngine = new MiniGameEngine();
const sessionId = miniEngine.startSession(minigame, gameState);
```

### 6. ValidationEngine
Validates content bundle integrity.

```typescript
import { ValidationEngine } from '../runtime/index';

const validator = new ValidationEngine({ strict: true });
const report = validator.validateContentBundle(contentBundle);
```

### 7. RuntimeAdapter
Provides optimized lookup functions for content.

```typescript
import { RuntimeAdapter } from '../runtime/index';

const adapter = new RuntimeAdapter({ cacheResults: true });
adapter.initialize(contentBundle);
const storylet = adapter.getStorylet('intro');
```

## Dev Tools Integration

The `DevTools` component provides runtime testing capabilities:

- **Run Sanity Step**: Tests loading entry storylet and performing one navigation step
- **Content Bundle Info**: Shows loaded content statistics
- **Runtime Results**: Displays detailed engine operation results

Access dev tools via the 🔧 button in the bottom-right corner of the app.

## Symlink Alternative (Optional)

For faster development, you can create a symlink instead of file copying:

```bash
# From the MMV Player root directory
ln -s ../packages/runtime-core/src src/runtime-link

# Then import from the symlinked directory
import { NavigationEngine } from '../runtime-link/engines/NavigationEngine.js';
```

## TypeScript Configuration

The runtime-core package uses ES modules and requires:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "node"
  }
}
```

Make sure your main app's tsconfig.json is compatible with ES module imports.

## Testing

Use the Dev Tools "Run Sanity Step" to test:

1. Content bundle loading
2. Entry storylet resolution  
3. Choice availability evaluation
4. Navigation engine functionality

The results show detailed success/failure information and help debug content or engine issues.