import { FeatureFlagManager, type RendererFeatureFlags } from './FeatureFlags';
import { RendererFactory, type GraphRenderer, type RenderContext } from '../renderers';
import { benchmarker } from '../performance';
import type { InteractionCallbacks } from '../interactions';

export interface MigrationState {
  currentRenderer: 'svg' | 'canvas';
  isTransitioning: boolean;
  lastMigrationTime: number;
  migrationCount: number;
  errors: string[];
}

export interface MigrationOptions {
  container: HTMLElement;
  interactionCallbacks?: InteractionCallbacks;
  onMigrationStart?: (from: 'svg' | 'canvas', to: 'svg' | 'canvas') => void;
  onMigrationComplete?: (from: 'svg' | 'canvas', to: 'svg' | 'canvas', success: boolean) => void;
  onMigrationError?: (error: Error, renderer: 'svg' | 'canvas') => void;
}

/**
 * Manages renderer migration with feature flags and error handling
 * Provides seamless switching between SVG and Canvas renderers
 */
export class MigrationManager {
  private featureFlags: FeatureFlagManager;
  private currentRenderer: GraphRenderer | null = null;
  private state: MigrationState;
  private options: MigrationOptions;
  private lastRenderContext: RenderContext | null = null;
  private migrationInProgress = false;

  constructor(featureFlags: FeatureFlagManager, options: MigrationOptions) {
    this.featureFlags = featureFlags;
    this.options = options;
    this.state = {
      currentRenderer: 'svg',
      isTransitioning: false,
      lastMigrationTime: 0,
      migrationCount: 0,
      errors: []
    };

    // Listen for feature flag changes that might trigger migration
    this.setupFlagListeners();
  }

  /**
   * Initialize with the optimal renderer based on current flags
   */
  async initialize(): Promise<GraphRenderer> {
    const nodeCount = this.lastRenderContext?.nodes?.length ?? 0;
    const optimalRenderer = this.featureFlags.getOptimalRenderer(nodeCount);
    
    this.currentRenderer = await this.createRenderer(optimalRenderer);
    this.state.currentRenderer = optimalRenderer;
    
    return this.currentRenderer;
  }

  /**
   * Update the renderer with new context, potentially triggering migration
   */
  async updateContext(context: RenderContext): Promise<void> {
    this.lastRenderContext = context;

    // Check if we need to migrate based on graph size
    const optimalRenderer = this.featureFlags.getOptimalRenderer(
      context.nodes.length,
      this.currentRenderer?.getStats()
    );

    if (optimalRenderer !== this.state.currentRenderer && !this.migrationInProgress) {
      await this.migrateRenderer(optimalRenderer);
    }

    // Update the current renderer
    if (this.currentRenderer) {
      this.currentRenderer.updateContext(context);
    }
  }

  /**
   * Force migration to a specific renderer
   */
  async migrateToRenderer(targetRenderer: 'svg' | 'canvas'): Promise<boolean> {
    if (this.state.currentRenderer === targetRenderer || this.migrationInProgress) {
      return false;
    }

    return await this.migrateRenderer(targetRenderer);
  }

  /**
   * Get current renderer instance
   */
  getCurrentRenderer(): GraphRenderer | null {
    return this.currentRenderer;
  }

  /**
   * Get current migration state
   */
  getState(): MigrationState {
    return { ...this.state };
  }

  /**
   * Get feature flag manager
   */
  getFeatureFlags(): FeatureFlagManager {
    return this.featureFlags;
  }

  /**
   * Handle renderer error and potentially trigger fallback
   */
  handleRendererError(error: Error): void {
    this.state.errors.push(`${this.state.currentRenderer}: ${error.message}`);
    this.options.onMigrationError?.(error, this.state.currentRenderer);

    // If Canvas fails, try to fallback to SVG
    if (this.state.currentRenderer === 'canvas') {
      const shouldFallback = this.featureFlags.reportCanvasFailure();
      if (shouldFallback) {
        this.migrateRenderer('svg').catch(fallbackError => {
          console.error('Fallback migration failed:', fallbackError);
        });
      }
    }
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.currentRenderer?.dispose();
    this.currentRenderer = null;
  }

  private async migrateRenderer(targetRenderer: 'svg' | 'canvas'): Promise<boolean> {
    if (this.migrationInProgress) {
      return false;
    }

    this.migrationInProgress = true;
    this.state.isTransitioning = true;
    const fromRenderer = this.state.currentRenderer;

    try {
      this.options.onMigrationStart?.(fromRenderer, targetRenderer);

      // Store current state
      const currentViewTransform = this.currentRenderer?.getViewTransform?.() || 
        this.lastRenderContext?.viewTransform || { x: 0, y: 0, scale: 1 };

      // Create new renderer
      const newRenderer = await this.createRenderer(targetRenderer);

      // If we have existing context, apply it to new renderer
      if (this.lastRenderContext) {
        const contextWithTransform = {
          ...this.lastRenderContext,
          viewTransform: currentViewTransform
        };
        newRenderer.updateContext(contextWithTransform);
      }

      // Dispose old renderer
      if (this.currentRenderer) {
        this.currentRenderer.dispose();
      }

      // Update state
      this.currentRenderer = newRenderer;
      this.state.currentRenderer = targetRenderer;
      this.state.lastMigrationTime = Date.now();
      this.state.migrationCount++;

      // Reset failure count on successful Canvas migration
      if (targetRenderer === 'canvas') {
        this.featureFlags.resetFailureCount();
      }

      this.options.onMigrationComplete?.(fromRenderer, targetRenderer, true);
      
      return true;
    } catch (error) {
      console.error(`Migration to ${targetRenderer} failed:`, error);
      this.state.errors.push(`Migration to ${targetRenderer}: ${error instanceof Error ? error.message : String(error)}`);
      this.options.onMigrationComplete?.(fromRenderer, targetRenderer, false);
      this.options.onMigrationError?.(error as Error, targetRenderer);
      
      return false;
    } finally {
      this.migrationInProgress = false;
      this.state.isTransitioning = false;
    }
  }

  private async createRenderer(type: 'svg' | 'canvas'): Promise<GraphRenderer> {
    return await RendererFactory.create(
      type,
      this.options.container,
      { callbacks: this.options.interactionCallbacks }
    );
  }

  private setupFlagListeners(): void {
    // Listen for renderer preference changes
    this.featureFlags.onFlagChange('useCanvasRenderer', (value) => {
      if (value && this.state.currentRenderer !== 'canvas') {
        this.migrateRenderer('canvas');
      }
    });

    this.featureFlags.onFlagChange('useSVGRenderer', (value) => {
      if (value && !this.featureFlags.getFlag('useCanvasRenderer') && this.state.currentRenderer !== 'svg') {
        this.migrateRenderer('svg');
      }
    });

    // Listen for auto-switch threshold changes
    this.featureFlags.onFlagChange('autoSwitchThreshold', (threshold) => {
      if (this.lastRenderContext) {
        const nodeCount = this.lastRenderContext.nodes.length;
        const optimal = this.featureFlags.getOptimalRenderer(nodeCount);
        if (optimal !== this.state.currentRenderer) {
          this.migrateRenderer(optimal);
        }
      }
    });
  }

  /**
   * Run performance comparison between renderers
   */
  async compareRendererPerformance(): Promise<{
    svg: any;
    canvas: any;
    recommendation: 'svg' | 'canvas';
  }> {
    if (!this.lastRenderContext) {
      throw new Error('No render context available for performance comparison');
    }

    const testData = {
      nodes: this.lastRenderContext.nodes,
      minigames: this.lastRenderContext.minigames
    };

    // This would need to be implemented with actual renderer performance testing
    // For now, return a mock comparison
    const mockResults = {
      svg: { frameRate: 45, memoryUsage: 25, renderTime: 12 },
      canvas: { frameRate: 60, memoryUsage: 30, renderTime: 8 },
      recommendation: testData.nodes.length > 500 ? 'canvas' as const : 'svg' as const
    };

    return mockResults;
  }

  /**
   * Get migration statistics
   */
  getStatistics(): {
    migrationCount: number;
    currentRenderer: string;
    errors: string[];
    uptime: number;
    lastMigrationTime: number;
  } {
    return {
      migrationCount: this.state.migrationCount,
      currentRenderer: this.state.currentRenderer,
      errors: [...this.state.errors],
      uptime: Date.now() - (this.state.lastMigrationTime || Date.now()),
      lastMigrationTime: this.state.lastMigrationTime
    };
  }
}