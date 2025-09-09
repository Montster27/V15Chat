// Main graph controller
export { GraphController } from './GraphController';
export type { GraphControllerOptions, GraphState } from './GraphController';

// Renderers
export { GraphRenderer, RendererFactory } from './renderers/GraphRenderer';
export { CanvasRenderer } from './renderers/CanvasRenderer';
export { SVGRenderer } from './renderers/SVGRenderer';

// Interactions
export { InteractionManager } from './interactions/InteractionManager';
export type { DragState, InteractionCallbacks } from './interactions/InteractionManager';

// Spatial indexing
export { QuadTree, SpatialIndex } from './spatial';
export type { Rectangle, Point, QuadTreeItem, SpatialQueryResult } from './spatial';

// Performance tools
export { GraphBenchmarker, benchmarker } from './performance';
export type { BenchmarkMetrics, BenchmarkConfig } from './performance';

// Migration system
export { FeatureFlagManager, MigrationManager, DEFAULT_FEATURE_FLAGS } from './migration';
export type { RendererFeatureFlags, MigrationState, MigrationOptions } from './migration';

// Production optimizations
export { PerformanceOptimizer, performanceOptimizer, createProductionConfig, PRODUCTION_OPTIMIZATIONS } from './optimizations';

// Examples
export * from './examples/BasicUsage';

// Types from renderers
export type {
  ViewTransform,
  RenderContext,
  InteractionEvent,
  RenderStats
} from './renderers/GraphRenderer';