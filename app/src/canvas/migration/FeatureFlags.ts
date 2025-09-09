/**
 * Feature flags for controlling renderer migration
 * Allows gradual rollout of Canvas renderer while maintaining SVG fallback
 */
export interface RendererFeatureFlags {
  // Core renderer selection
  useCanvasRenderer: boolean;
  useSVGRenderer: boolean;
  
  // Performance features
  enableSpatialIndexing: boolean;
  enableViewportCulling: boolean;
  enablePerformanceBenchmarking: boolean;
  
  // Interaction features
  enableAdvancedInteractions: boolean;
  enableDragOptimizations: boolean;
  enableZoomLimits: boolean;
  
  // Visual features
  enableHighDPIRendering: boolean;
  enableAntialiasing: boolean;
  enableAnimations: boolean;
  
  // Development features
  enableDebugMode: boolean;
  enablePerformanceOverlay: boolean;
  showSpatialIndexBounds: boolean;
  
  // Migration controls
  fallbackToSVG: boolean;
  canvasFailureThreshold: number;
  autoSwitchThreshold: number; // Node count threshold for auto-switching
}

export const DEFAULT_FEATURE_FLAGS: RendererFeatureFlags = {
  // Core renderer selection - default to SVG for safety
  useCanvasRenderer: false,
  useSVGRenderer: true,
  
  // Performance features
  enableSpatialIndexing: true,
  enableViewportCulling: true,
  enablePerformanceBenchmarking: false,
  
  // Interaction features
  enableAdvancedInteractions: true,
  enableDragOptimizations: true,
  enableZoomLimits: true,
  
  // Visual features
  enableHighDPIRendering: true,
  enableAntialiasing: true,
  enableAnimations: false, // Disabled by default for performance
  
  // Development features
  enableDebugMode: false,
  enablePerformanceOverlay: false,
  showSpatialIndexBounds: false,
  
  // Migration controls
  fallbackToSVG: true,
  canvasFailureThreshold: 3, // Switch to SVG after 3 Canvas failures
  autoSwitchThreshold: 1000 // Auto-switch to Canvas for >1000 nodes
};

/**
 * Feature flag manager with runtime configuration
 */
export class FeatureFlagManager {
  private flags: RendererFeatureFlags;
  private listeners: Map<keyof RendererFeatureFlags, Set<(value: any) => void>> = new Map();
  private canvasFailureCount = 0;

  constructor(initialFlags: Partial<RendererFeatureFlags> = {}) {
    this.flags = { ...DEFAULT_FEATURE_FLAGS, ...initialFlags };
  }

  /**
   * Get current value of a feature flag
   */
  getFlag<K extends keyof RendererFeatureFlags>(key: K): RendererFeatureFlags[K] {
    return this.flags[key];
  }

  /**
   * Set a feature flag value
   */
  setFlag<K extends keyof RendererFeatureFlags>(key: K, value: RendererFeatureFlags[K]): void {
    const oldValue = this.flags[key];
    this.flags[key] = value;

    // Notify listeners
    const keyListeners = this.listeners.get(key);
    if (keyListeners && oldValue !== value) {
      keyListeners.forEach(listener => listener(value));
    }
  }

  /**
   * Update multiple flags at once
   */
  updateFlags(updates: Partial<RendererFeatureFlags>): void {
    Object.entries(updates).forEach(([key, value]) => {
      this.setFlag(key as keyof RendererFeatureFlags, value);
    });
  }

  /**
   * Get all current flags
   */
  getAllFlags(): RendererFeatureFlags {
    return { ...this.flags };
  }

  /**
   * Listen for changes to a specific flag
   */
  onFlagChange<K extends keyof RendererFeatureFlags>(
    key: K, 
    listener: (value: RendererFeatureFlags[K]) => void
  ): () => void {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    
    const keyListeners = this.listeners.get(key)!;
    keyListeners.add(listener);

    // Return unsubscribe function
    return () => {
      keyListeners.delete(listener);
      if (keyListeners.size === 0) {
        this.listeners.delete(key);
      }
    };
  }

  /**
   * Determine optimal renderer based on graph size and performance
   */
  getOptimalRenderer(nodeCount: number, performanceMetrics?: any): 'svg' | 'canvas' {
    // Check for explicit renderer preference
    if (this.flags.useCanvasRenderer && !this.flags.useSVGRenderer) {
      return 'canvas';
    }
    if (this.flags.useSVGRenderer && !this.flags.useCanvasRenderer) {
      return 'svg';
    }

    // Auto-switch based on node count
    if (nodeCount >= this.flags.autoSwitchThreshold) {
      return 'canvas';
    }

    // Consider performance metrics if available
    if (performanceMetrics && performanceMetrics.frameRate < 30) {
      return 'canvas'; // Switch to Canvas for better performance
    }

    // Default to SVG for smaller graphs
    return 'svg';
  }

  /**
   * Handle Canvas renderer failure
   */
  reportCanvasFailure(): boolean {
    this.canvasFailureCount++;
    
    if (this.canvasFailureCount >= this.flags.canvasFailureThreshold && this.flags.fallbackToSVG) {
      console.warn(`Canvas renderer failed ${this.canvasFailureCount} times, falling back to SVG`);
      this.setFlag('useCanvasRenderer', false);
      this.setFlag('useSVGRenderer', true);
      return true; // Indicates fallback was triggered
    }
    
    return false;
  }

  /**
   * Reset failure count (call when Canvas renderer succeeds)
   */
  resetFailureCount(): void {
    this.canvasFailureCount = 0;
  }

  /**
   * Get migration-specific configuration
   */
  getMigrationConfig(): {
    shouldUseCanvas: boolean;
    shouldUseSVG: boolean;
    canFallback: boolean;
    failureThreshold: number;
  } {
    return {
      shouldUseCanvas: this.flags.useCanvasRenderer,
      shouldUseSVG: this.flags.useSVGRenderer,
      canFallback: this.flags.fallbackToSVG,
      failureThreshold: this.flags.canvasFailureThreshold
    };
  }

  /**
   * Create a preset configuration for different scenarios
   */
  static createPreset(preset: 'development' | 'production' | 'performance' | 'compatibility'): RendererFeatureFlags {
    const base = { ...DEFAULT_FEATURE_FLAGS };

    switch (preset) {
      case 'development':
        return {
          ...base,
          enableDebugMode: true,
          enablePerformanceOverlay: true,
          showSpatialIndexBounds: true,
          enablePerformanceBenchmarking: true,
          useCanvasRenderer: true,
          fallbackToSVG: true
        };

      case 'production':
        return {
          ...base,
          useCanvasRenderer: true,
          useSVGRenderer: false,
          enableDebugMode: false,
          enablePerformanceOverlay: false,
          fallbackToSVG: true,
          canvasFailureThreshold: 1 // Quick fallback in production
        };

      case 'performance':
        return {
          ...base,
          useCanvasRenderer: true,
          enableSpatialIndexing: true,
          enableViewportCulling: true,
          enableDragOptimizations: true,
          enableAnimations: false,
          autoSwitchThreshold: 500 // Switch to Canvas earlier
        };

      case 'compatibility':
        return {
          ...base,
          useSVGRenderer: true,
          useCanvasRenderer: false,
          enableSpatialIndexing: false, // Use simpler algorithms
          enableAdvancedInteractions: false,
          fallbackToSVG: true
        };

      default:
        return base;
    }
  }

  /**
   * Export flags for storage/sharing
   */
  export(): string {
    return JSON.stringify(this.flags, null, 2);
  }

  /**
   * Import flags from storage
   */
  import(flagsJson: string): void {
    try {
      const importedFlags = JSON.parse(flagsJson) as Partial<RendererFeatureFlags>;
      this.updateFlags(importedFlags);
    } catch (error) {
      console.error('Failed to import feature flags:', error);
    }
  }
}