/**
 * Production optimizations and performance hardening
 * These optimizations are applied automatically in production builds
 */

import type { RendererFeatureFlags } from '../migration/FeatureFlags';
import type { BenchmarkMetrics } from '../performance/Benchmarker';

/**
 * Production-optimized feature flag configuration
 */
export const PRODUCTION_OPTIMIZATIONS: Partial<RendererFeatureFlags> = {
  // Renderer selection - prefer Canvas for better performance
  useCanvasRenderer: true,
  useSVGRenderer: false,
  
  // Performance features - all enabled
  enableSpatialIndexing: true,
  enableViewportCulling: true,
  enableDragOptimizations: true,
  enableHighDPIRendering: true,
  
  // Disable development features
  enableDebugMode: false,
  enablePerformanceOverlay: false,
  showSpatialIndexBounds: false,
  enablePerformanceBenchmarking: false,
  
  // Conservative migration settings
  fallbackToSVG: true,
  canvasFailureThreshold: 2, // Quick fallback in production
  autoSwitchThreshold: 750,  // Aggressive switching for performance
  
  // Disable experimental features
  enableAnimations: false, // Animations can impact performance
  enableAntialiasing: true  // Keep for visual quality
};

/**
 * Memory optimization settings
 */
export const MEMORY_OPTIMIZATIONS = {
  // QuadTree configuration
  maxObjectsPerNode: 8,     // Reduced from default 10
  maxLevels: 4,            // Reduced from default 5 for memory efficiency
  
  // Viewport culling margins
  cullMargin: 200,         // Reduced from 300 for tighter culling
  
  // Rendering optimizations
  enableObjectPooling: true,
  maxPoolSize: 100,
  cleanupInterval: 30000,  // 30 seconds
  
  // Event handling
  throttleInteractions: 16, // ~60fps throttling
  maxEventQueue: 50
};

/**
 * Canvas-specific optimizations
 */
export const CANVAS_OPTIMIZATIONS = {
  // High-DPI settings
  maxPixelRatio: 2,        // Limit to 2x for performance
  
  // Context configuration
  alpha: false,            // Disable alpha channel for performance
  desynchronized: true,    // Enable async rendering
  willReadFrequently: false, // Optimize for write-only operations
  
  // Rendering optimizations
  enableImageSmoothing: true,
  imageSmoothingQuality: 'high' as const,
  
  // Text rendering
  enableTextCache: true,
  maxCachedTexts: 1000,
  
  // Path optimization
  enablePathCache: true,
  maxCachedPaths: 500
};

/**
 * Performance monitoring thresholds
 */
export const PERFORMANCE_THRESHOLDS = {
  // Frame rate thresholds
  goodFrameRate: 55,       // Above this = good performance
  acceptableFrameRate: 40, // Above this = acceptable
  poorFrameRate: 25,       // Below this = poor performance
  
  // Memory thresholds (MB)
  maxMemoryUsage: 100,     // Maximum allowed memory usage
  memoryWarning: 75,       // Warning threshold
  
  // Interaction latency (ms)
  maxInteractionLatency: 50, // Maximum click-to-response time
  
  // Node count thresholds
  smallGraph: 100,
  mediumGraph: 500,
  largeGraph: 1000,
  extraLargeGraph: 2500
};

/**
 * Automatic performance optimization manager
 */
export class PerformanceOptimizer {
  private lastMetrics: BenchmarkMetrics | null = null;
  private degradationCount = 0;
  private optimizationLevel = 0; // 0 = baseline, 1-3 = increasing optimization
  
  /**
   * Analyze performance metrics and apply optimizations
   */
  optimizeBasedOnMetrics(metrics: BenchmarkMetrics): Partial<RendererFeatureFlags> {
    this.lastMetrics = metrics;
    const optimizations: Partial<RendererFeatureFlags> = {};

    // Check frame rate performance
    if (metrics.frameRate < PERFORMANCE_THRESHOLDS.poorFrameRate) {
      this.degradationCount++;
      this.optimizationLevel = Math.min(3, this.optimizationLevel + 1);
    } else if (metrics.frameRate > PERFORMANCE_THRESHOLDS.goodFrameRate) {
      this.degradationCount = Math.max(0, this.degradationCount - 1);
      if (this.degradationCount === 0) {
        this.optimizationLevel = Math.max(0, this.optimizationLevel - 1);
      }
    }

    // Apply optimizations based on level
    switch (this.optimizationLevel) {
      case 1: // Light optimization
        optimizations.enableAnimations = false;
        optimizations.enableAntialiasing = true;
        break;
        
      case 2: // Medium optimization
        optimizations.enableAnimations = false;
        optimizations.enableAntialiasing = false;
        optimizations.enableHighDPIRendering = false;
        break;
        
      case 3: // Aggressive optimization
        optimizations.enableAnimations = false;
        optimizations.enableAntialiasing = false;
        optimizations.enableHighDPIRendering = false;
        optimizations.autoSwitchThreshold = 250; // Force Canvas earlier
        break;
    }

    // Memory-based optimizations
    if (metrics.memoryUsage > PERFORMANCE_THRESHOLDS.memoryWarning) {
      optimizations.enableViewportCulling = true;
      // Could trigger garbage collection or memory cleanup here
    }

    return optimizations;
  }

  /**
   * Get recommended renderer based on graph characteristics
   */
  getRecommendedRenderer(nodeCount: number, edgeCount: number): 'svg' | 'canvas' {
    // Consider both nodes and edges for complexity assessment
    const complexity = nodeCount + (edgeCount * 0.5);
    
    if (complexity < PERFORMANCE_THRESHOLDS.smallGraph) {
      return 'svg'; // SVG is fine for small graphs
    } else if (complexity < PERFORMANCE_THRESHOLDS.mediumGraph) {
      // Use last performance metrics to decide
      if (this.lastMetrics && this.lastMetrics.frameRate > PERFORMANCE_THRESHOLDS.acceptableFrameRate) {
        return 'svg';
      }
      return 'canvas';
    } else {
      return 'canvas'; // Always use Canvas for large graphs
    }
  }

  /**
   * Generate performance report with recommendations
   */
  generateOptimizationReport(): {
    currentOptimizationLevel: number;
    recommendations: string[];
    metrics: BenchmarkMetrics | null;
  } {
    const recommendations: string[] = [];

    if (!this.lastMetrics) {
      recommendations.push('Run performance benchmarks to get optimization recommendations');
      return {
        currentOptimizationLevel: this.optimizationLevel,
        recommendations,
        metrics: null
      };
    }

    const metrics = this.lastMetrics;

    // Frame rate recommendations
    if (metrics.frameRate < PERFORMANCE_THRESHOLDS.poorFrameRate) {
      recommendations.push('⚠️ Poor frame rate detected. Consider switching to Canvas renderer.');
      recommendations.push('💡 Disable animations and antialiasing for better performance.');
    } else if (metrics.frameRate < PERFORMANCE_THRESHOLDS.acceptableFrameRate) {
      recommendations.push('⚡ Frame rate could be improved. Consider Canvas renderer for large graphs.');
    }

    // Memory recommendations
    if (metrics.memoryUsage > PERFORMANCE_THRESHOLDS.maxMemoryUsage) {
      recommendations.push('🚨 High memory usage detected. Enable viewport culling and spatial indexing.');
    } else if (metrics.memoryUsage > PERFORMANCE_THRESHOLDS.memoryWarning) {
      recommendations.push('💭 Consider enabling viewport culling to reduce memory usage.');
    }

    // Node count recommendations
    if (metrics.nodeCount > PERFORMANCE_THRESHOLDS.extraLargeGraph) {
      recommendations.push('📊 Very large graph detected. Use Canvas renderer with all optimizations enabled.');
    } else if (metrics.nodeCount > PERFORMANCE_THRESHOLDS.largeGraph) {
      recommendations.push('📈 Large graph detected. Canvas renderer recommended.');
    }

    return {
      currentOptimizationLevel: this.optimizationLevel,
      recommendations,
      metrics
    };
  }

  /**
   * Reset optimization state
   */
  reset(): void {
    this.lastMetrics = null;
    this.degradationCount = 0;
    this.optimizationLevel = 0;
  }
}

/**
 * Production configuration factory
 */
export function createProductionConfig(): {
  featureFlags: Partial<RendererFeatureFlags>;
  memorySettings: typeof MEMORY_OPTIMIZATIONS;
  canvasSettings: typeof CANVAS_OPTIMIZATIONS;
} {
  return {
    featureFlags: { ...PRODUCTION_OPTIMIZATIONS },
    memorySettings: { ...MEMORY_OPTIMIZATIONS },
    canvasSettings: { ...CANVAS_OPTIMIZATIONS }
  };
}

/**
 * Singleton performance optimizer
 */
export const performanceOptimizer = new PerformanceOptimizer();