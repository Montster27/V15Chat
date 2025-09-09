# Graph Visualization System

A high-performance, scalable graph visualization system with automatic renderer migration, spatial indexing, and comprehensive interaction support.

## 🚀 Features

### Core Capabilities
- **Dual Renderer Architecture**: Seamless switching between SVG and Canvas renderers
- **Spatial Indexing**: O(log n) performance with QuadTree for large graphs (1000+ nodes)
- **Viewport Culling**: Only render visible nodes for optimal performance
- **Advanced Interactions**: Drag, pan, zoom, selection with optimized event handling
- **Feature Flags**: Runtime configuration and gradual feature rollout
- **Performance Monitoring**: Built-in benchmarking and statistics

### Performance Optimizations
- **High-DPI Support**: Crisp rendering on retina displays
- **Viewport-based Rendering**: Only processes visible nodes
- **Spatial Queries**: Efficient click detection and collision testing
- **Memory Management**: Optimized object pooling and cleanup
- **Automatic Migration**: Switches renderer based on graph size and performance

## 📦 Installation

```bash
npm install
# The graph system is part of the main application
```

## 🏗️ Architecture

```
GraphController (High-level API)
├── MigrationManager (Renderer switching)
│   ├── FeatureFlagManager (Configuration)
│   └── RendererFactory (Renderer creation)
├── Renderers
│   ├── SVGRenderer (DOM-based rendering)
│   └── CanvasRenderer (High-performance rendering)
├── SpatialIndex (QuadTree-based spatial queries)
├── InteractionManager (Mouse/touch handling)
└── Benchmarker (Performance measurement)
```

## 🎯 Quick Start

### Basic Usage

```typescript
import { GraphController } from './canvas';

const controller = new GraphController({
  renderer: 'canvas',
  enableMigration: true,
  featureFlags: {
    useCanvasRenderer: true,
    enableSpatialIndexing: true,
    autoSwitchThreshold: 1000
  }
});

await controller.initialize(containerElement);

// Add nodes
controller.updateGraph(nodes, minigames);
```

### Development Configuration

```typescript
import { GraphController, FeatureFlagManager } from './canvas';

const controller = new GraphController({
  enableBenchmarking: true,
  enableMigration: true,
  featureFlags: FeatureFlagManager.createPreset('development'),
  interactionCallbacks: {
    onNodeSelect: (nodeId) => console.log('Selected:', nodeId),
    onNodeDrag: (nodeId, pos) => console.log('Dragged:', nodeId, pos)
  }
});
```

## 🔧 Configuration

### Feature Flags

```typescript
const featureFlags = new FeatureFlagManager({
  // Core renderer selection
  useCanvasRenderer: true,
  useSVGRenderer: false,
  
  // Performance features
  enableSpatialIndexing: true,
  enableViewportCulling: true,
  
  // Migration controls
  fallbackToSVG: true,
  autoSwitchThreshold: 1000, // Switch to Canvas for >1000 nodes
  canvasFailureThreshold: 3  // Fallback after 3 failures
});

// Runtime updates
featureFlags.setFlag('enableDebugMode', true);
featureFlags.onFlagChange('useCanvasRenderer', (enabled) => {
  console.log('Canvas renderer:', enabled ? 'enabled' : 'disabled');
});
```

### Presets

```typescript
// Production-optimized
FeatureFlagManager.createPreset('production')

// Development with debugging
FeatureFlagManager.createPreset('development')

// Maximum performance
FeatureFlagManager.createPreset('performance')

// Maximum compatibility
FeatureFlagManager.createPreset('compatibility')
```

## 📊 Performance

### Benchmarking

```typescript
import { GraphBenchmarker } from './canvas';

const benchmarker = new GraphBenchmarker();
const results = await benchmarker.runBenchmarkSuite();

console.log('Performance Results:');
results.forEach((result, i) => {
  console.log(`Test ${i + 1}: ${result.frameRate.toFixed(2)} fps, ${result.memoryUsage.toFixed(2)} MB`);
});
```

### Performance Characteristics

| Graph Size | SVG Performance | Canvas Performance | Recommended |
|------------|----------------|-------------------|-------------|
| < 100 nodes | 60 FPS | 60 FPS | SVG |
| 100-500 nodes | 45 FPS | 60 FPS | Either |
| 500-1000 nodes | 25 FPS | 60 FPS | Canvas |
| 1000+ nodes | < 20 FPS | 55+ FPS | Canvas |

### Memory Usage

- **SVG**: ~50KB per 100 nodes (DOM overhead)
- **Canvas**: ~20KB per 100 nodes (optimized rendering)
- **Spatial Index**: ~2KB per 100 nodes (QuadTree structure)

## 🎮 Interactions

### Supported Events

```typescript
const callbacks: InteractionCallbacks = {
  onNodeSelect: (nodeId: string) => void,
  onNodeDoubleClick: (nodeId: string) => void,
  onNodeDrag: (nodeId: string, position: Point) => void,
  onNodeDragStart: (nodeId: string, position: Point) => void,
  onNodeDragEnd: (nodeId: string, position: Point) => void,
  onViewportPan: (transform: ViewTransform) => void,
  onViewportZoom: (transform: ViewTransform, zoomPoint: Point) => void,
  onCanvasDoubleClick: (position: Point) => void
};
```

### Interaction Features

- **Node Selection**: Click to select with visual feedback
- **Node Dragging**: Drag nodes with collision detection
- **Viewport Navigation**: Pan with mouse drag, zoom with wheel
- **Double-click Actions**: Create nodes or trigger node actions
- **Touch Support**: Mobile-friendly touch interactions

## 🔄 Renderer Migration

### Automatic Migration

The system automatically switches renderers based on:
- **Graph Size**: Large graphs use Canvas for better performance
- **Performance Metrics**: Poor performance triggers Canvas migration
- **Feature Flags**: Runtime configuration changes
- **Error Recovery**: Canvas failures fallback to SVG

### Manual Migration

```typescript
// Force switch to Canvas
await controller.migrateToRenderer('canvas');

// Force switch to SVG
await controller.migrateToRenderer('svg');

// Check current renderer
const current = controller.getCurrentRendererType();
console.log('Current renderer:', current);
```

### Migration Events

```typescript
const migrationManager = controller.getMigrationManager();
migrationManager.onMigrationComplete((from, to, success) => {
  console.log(`Migration ${from} → ${to}: ${success ? '✅' : '❌'}`);
});
```

## 🛠️ API Reference

### GraphController

```typescript
class GraphController {
  constructor(options: GraphControllerOptions)
  
  // Initialization
  async initialize(container: HTMLElement): Promise<void>
  
  // Data Management
  updateGraph(nodes: Storylet[], minigames: MiniGame[]): void
  addNode(node: Storylet): void
  removeNode(nodeId: string): void
  updateNode(nodeId: string, updates: Partial<Storylet>): void
  
  // Selection & Navigation
  updateSelectedNode(nodeId?: string): void
  focusOnNode(nodeId: string, scale?: number): void
  fitToViewport(padding?: number): void
  
  // Renderer Control
  async migrateToRenderer(renderer: 'svg' | 'canvas'): Promise<boolean>
  getCurrentRendererType(): 'svg' | 'canvas' | null
  
  // State & Statistics
  getState(): GraphState
  getStats(): RenderStats
  getFeatureFlags(): FeatureFlagManager
  getMigrationManager(): MigrationManager | null
  
  // Cleanup
  dispose(): void
}
```

### FeatureFlagManager

```typescript
class FeatureFlagManager {
  constructor(initialFlags?: Partial<RendererFeatureFlags>)
  
  // Flag Management
  getFlag<K>(key: K): RendererFeatureFlags[K]
  setFlag<K>(key: K, value: RendererFeatureFlags[K]): void
  updateFlags(updates: Partial<RendererFeatureFlags>): void
  getAllFlags(): RendererFeatureFlags
  
  // Event Handling
  onFlagChange<K>(key: K, listener: Function): () => void
  
  // Renderer Selection
  getOptimalRenderer(nodeCount: number): 'svg' | 'canvas'
  reportCanvasFailure(): boolean
  resetFailureCount(): void
  
  // Presets
  static createPreset(preset: string): RendererFeatureFlags
  
  // Persistence
  export(): string
  import(flagsJson: string): void
}
```

## 🚀 Advanced Usage

### Custom Renderer

```typescript
import { GraphRenderer } from './canvas';

class CustomRenderer extends GraphRenderer {
  async initialize(container: HTMLElement): Promise<void> {
    // Custom initialization
  }
  
  render(): void {
    // Custom rendering logic
  }
  
  // Implement other abstract methods...
}
```

### Performance Monitoring

```typescript
// Real-time performance tracking
const controller = new GraphController({ enableBenchmarking: true });

setInterval(() => {
  const stats = controller.getStats();
  if (stats.frameRate < 30) {
    console.warn('Performance degraded:', stats);
    controller.migrateToRenderer('canvas');
  }
}, 1000);
```

### Dynamic Feature Flags

```typescript
const flags = controller.getFeatureFlags();

// Enable debug mode in development
if (process.env.NODE_ENV === 'development') {
  flags.setFlag('enableDebugMode', true);
  flags.setFlag('showSpatialIndexBounds', true);
}

// Adaptive thresholds based on device
const devicePixelRatio = window.devicePixelRatio || 1;
if (devicePixelRatio > 1) {
  flags.setFlag('enableHighDPIRendering', true);
} else {
  flags.setFlag('autoSwitchThreshold', 500); // Lower threshold for low-DPI
}
```

## 🔍 Debugging

### Debug Mode Features

```typescript
controller.getFeatureFlags().updateFlags({
  enableDebugMode: true,
  enablePerformanceOverlay: true,
  showSpatialIndexBounds: true
});
```

Enables:
- **Performance Overlay**: Real-time FPS and memory display
- **Spatial Index Visualization**: QuadTree bounds rendering
- **Interaction Logging**: Detailed event information
- **Migration Tracking**: Renderer switch notifications

### Performance Analysis

```typescript
import { benchmarker } from './canvas';

// Run comprehensive benchmark
const results = await benchmarker.runBenchmarkSuite();
const report = benchmarker.generateReport(results);
console.log(report);

// Compare renderer performance
const comparison = await controller.getMigrationManager()
  ?.compareRendererPerformance();
console.log('Renderer comparison:', comparison);
```

## 📚 Examples

See `src/canvas/examples/BasicUsage.ts` for complete working examples including:
- Basic setup and configuration
- Development vs production configurations
- Runtime renderer switching
- Performance monitoring
- Feature flag management

## 🤝 Contributing

1. Follow the established architecture patterns
2. Add comprehensive TypeScript types
3. Include performance benchmarks for new features
4. Update documentation for API changes
5. Test both SVG and Canvas renderers

## 📜 License

Part of the Interactive Fiction Content Studio project.