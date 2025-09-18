# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

**V15Chat** is an Interactive Fiction Content Studio built as a Tauri desktop application. It's a sophisticated authoring and runtime environment for storylet-based interactive narratives with a React frontend and Rust backend.

## Technology Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Backend**: Tauri (Rust-based desktop app framework)
- **State Management**: Zustand stores
- **Database**: Dexie (IndexedDB wrapper)
- **Visualization**: D3.js for graph rendering
- **Testing**: Vitest + JSDOM
- **Validation**: Zod schemas

## Common Development Commands

### Frontend Development
```bash
# Start development server (Vite only)
pnpm dev

# Start full Tauri development
pnpm tauri dev

# Build for production
pnpm build

# Build Tauri app
pnpm tauri build
```

### Testing
```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:run

# Run with coverage
pnpm test:coverage

# Run tests with UI
pnpm test:ui

# Specific test types
pnpm test:smoke
pnpm test:integration
```

### Development Tools
```bash
# Check plugins and development setup
pnpm dev:check

# Run TypeScript compiler check
tsc --noEmit

# Preview production build
pnpm preview
```

## Architecture Overview

### Core Directories

- **`src/components/`** - React UI components (Shell, TopBar, Sidebars, Dialogs)
- **`src/store/`** - Zustand state stores (arcs, storylets, clues, minigames, runtime, ui, bundle, playtest)
- **`src/services/`** - Business logic services (BundleService, ContentLoader, PublishService, database)
- **`src/runtime/`** - Game engine and runtime systems (GameEngine, PlayerState, ConditionEvaluator)
- **`src/canvas/`** - High-performance graph visualization system
- **`src/content-schema/`** - Content validation and schema definitions
- **`src/db/`** - Dexie database configuration
- **`src-tauri/`** - Rust backend code

### Key Systems

#### 1. Content Bundle System
- **Purpose**: Manages content distribution and versioning
- **Location**: `src/services/BundleService.ts`, `docs/content-bundles.md`
- **Key Features**: Atomic operations, SHA-256 integrity checking, content validation
- **Data Flow**: Author content → Validate → Bundle → Export/Import → Runtime

#### 2. Game Engine Runtime
- **Purpose**: Sophisticated storylet-based narrative runtime
- **Location**: `src/runtime/GameEngine.ts`, `src/runtime/README.md`
- **Key Features**: Player state management, condition evaluation, mini-game integration, session persistence
- **Components**: PlayerStateManager, ConditionEvaluator, NavigationEngine, MiniGameSystem

#### 3. Graph Visualization
- **Purpose**: High-performance storylet graph editing and visualization
- **Location**: `src/canvas/`, `src/canvas/README.md`
- **Key Features**: Dual renderer (SVG/Canvas), spatial indexing, automatic renderer migration
- **Performance**: Optimized for 1000+ nodes with QuadTree spatial indexing

#### 4. State Management (Zustand Stores)
- **`store/arcs.ts`** - Story arc management
- **`store/storylets.ts`** - Individual story segments
- **`store/clues.ts`** - Discoverable clues system
- **`store/minigames.ts`** - Interactive mini-games
- **`store/runtime.ts`** - Game runtime state and session management
- **`store/playtest.ts`** - Playtest session tracking
- **`store/bundle.ts`** - Content bundle loading and management

### Content Schema Types

Core content types are defined in `src/types.ts`:

- **Arc**: High-level story container with entry/exit points
- **Storylet**: Individual story segments with choices and conditions
- **Choice**: Player decisions with effects (Effect, Link, Create, Clue, ArcJump)
- **Clue**: Discoverable information with optional mini-games
- **MiniGame**: Interactive elements with success/failure outcomes

## Development Workflow

### Content Authoring Flow
1. Create arcs, storylets, clues, and mini-games via UI
2. Use graph visualization to connect storylets
3. Validate content using built-in validation system
4. Export as content bundle for distribution

### Bundle Management
1. **Author** → Create content in visual editor
2. **Validate** → Use "Dry Run" to check for issues
3. **Publish** → Export bundle with BundleExportDialog
4. **Distribute** → Share bundle files or directories

### Testing Interactive Fiction Content
1. Use **Playtest Panel** for runtime testing
2. **Game Engine Demo**: `await runGameEngineDemo()` in browser console
3. **Validation Tools**: Built-in content validation with detailed error reporting

## Important Development Patterns

### Store Communication
Stores are interconnected and should sync properly:
- Runtime store coordinates with bundle store for content loading
- UI store manages application state and view modes
- Playtest store tracks testing sessions separately from runtime

### Content Bundle Integrity
Always use atomic operations through BundleService:
- Never directly modify bundle files
- Use checksums for integrity verification
- Handle bundle loading failures gracefully

### Graph Visualization Performance
The canvas system automatically optimizes based on content size:
- SVG renderer for < 100 nodes
- Canvas renderer for 1000+ nodes
- Automatic migration based on performance metrics

### Runtime Engine Integration
The GameEngine provides enhanced capabilities over basic runtime:
- Complex condition evaluation with boolean logic
- Player state snapshots and restoration
- Mini-game lifecycle management
- Session persistence and export/import

## Content Validation Rules

- **Arc Integrity**: Every arc must have entry points (start storylets or entryStoryletId)
- **Reference Validity**: All storylet→arc, choice→storylet/clue/arc references must be valid
- **Reachability**: All storylets should be reachable from arc entry points
- **Choice Validation**: All choice types must have proper target references
- **Mini-game Integration**: Mini-game references must be valid and properly configured

## Debugging and Development Tools

### Content Validation
- Use BundleExportDialog's "Dry Run" feature before publishing
- Built-in validation shows detailed error reports with jump-to-item navigation
- Orphaned content cleanup tools available via UI and CLI

### Runtime Debugging
- GameEngine demo system: `await runGameEngineDemo()`
- Performance monitoring with graph visualization debug modes
- State inspection tools in runtime store

### Bundle System Debugging
- Checksum verification for integrity issues
- Bundle loading status monitoring via bundle store
- Atomic operation logging for troubleshooting

## File Organization

The codebase follows a clear separation of concerns:
- **UI Components**: Focused, reusable React components
- **Services**: Pure business logic, no UI dependencies  
- **Stores**: Global state management with clear responsibilities
- **Runtime**: Game engine separate from authoring tools
- **Content Schema**: Centralized validation and type definitions

This architecture enables clean testing, maintainability, and feature development while supporting both content authoring and runtime gameplay experiences.