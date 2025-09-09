import { RendererFactory, type GraphRenderer, type ViewTransform, type RenderContext } from './renderers';
import { InteractionManager, type InteractionCallbacks } from './interactions';
import { benchmarker } from './performance';
import { FeatureFlagManager, MigrationManager, type RendererFeatureFlags, type MigrationOptions } from './migration';
import type { Storylet, MiniGame } from '../types';

export interface GraphControllerOptions {
  renderer?: 'svg' | 'canvas'; // Made optional - will use feature flags
  enableBenchmarking?: boolean;
  interactionCallbacks?: InteractionCallbacks;
  featureFlags?: Partial<RendererFeatureFlags>;
  enableMigration?: boolean;
}

export interface GraphState {
  nodes: Storylet[];
  minigames: MiniGame[];
  selectedId?: string;
  viewTransform: ViewTransform;
}

/**
 * High-level controller for graph visualization and interaction
 * Manages renderer, interactions, and state coordination
 */
export class GraphController {
  private renderer: GraphRenderer | null = null;
  private container: HTMLElement | null = null;
  private state: GraphState;
  private options: GraphControllerOptions;
  private resizeObserver: ResizeObserver | null = null;
  private featureFlags: FeatureFlagManager;
  private migrationManager: MigrationManager | null = null;

  constructor(options: GraphControllerOptions) {
    this.options = options;
    this.state = {
      nodes: [],
      minigames: [],
      viewTransform: { x: 0, y: 0, scale: 1 }
    };
    
    // Initialize feature flags
    this.featureFlags = new FeatureFlagManager(options.featureFlags || {});
    
    // Set renderer preference if specified
    if (options.renderer) {
      if (options.renderer === 'canvas') {
        this.featureFlags.setFlag('useCanvasRenderer', true);
        this.featureFlags.setFlag('useSVGRenderer', false);
      } else {
        this.featureFlags.setFlag('useSVGRenderer', true);
        this.featureFlags.setFlag('useCanvasRenderer', false);
      }
    }
  }

  /**
   * Initialize the graph controller with a container element
   */
  async initialize(container: HTMLElement): Promise<void> {
    this.container = container;

    // Create interaction callbacks that update state
    const callbacks: InteractionCallbacks = {
      onNodeSelect: (nodeId: string) => {
        this.updateSelectedNode(nodeId);
        this.options.interactionCallbacks?.onNodeSelect?.(nodeId);
      },
      
      onNodeDoubleClick: (nodeId: string) => {
        this.options.interactionCallbacks?.onNodeDoubleClick?.(nodeId);
      },
      
      onNodeDrag: (nodeId: string, position) => {
        this.updateNodePosition(nodeId, position.x, position.y);
        this.options.interactionCallbacks?.onNodeDrag?.(nodeId, position);
      },
      
      onNodeDragEnd: (nodeId: string, position) => {
        this.options.interactionCallbacks?.onNodeDragEnd?.(nodeId, position);
      },
      
      onViewportPan: (transform: ViewTransform) => {
        this.updateViewTransform(transform);
        this.options.interactionCallbacks?.onViewportPan?.(transform);
      },
      
      onViewportZoom: (transform: ViewTransform, zoomPoint) => {
        this.updateViewTransform(transform);
        this.options.interactionCallbacks?.onViewportZoom?.(transform, zoomPoint);
      },
      
      onCanvasDoubleClick: (position) => {
        this.options.interactionCallbacks?.onCanvasDoubleClick?.(position);
      },
      
      ...this.options.interactionCallbacks
    };

    // Set up migration system if enabled
    if (this.options.enableMigration !== false) {
      const migrationOptions: MigrationOptions = {
        container,
        interactionCallbacks: callbacks,
        onMigrationStart: (from, to) => {
          console.log(`🔄 Migrating renderer: ${from} → ${to}`);
        },
        onMigrationComplete: (from, to, success) => {
          if (success) {
            console.log(`✅ Migration complete: ${from} → ${to}`);
          } else {
            console.error(`❌ Migration failed: ${from} → ${to}`);
          }
        },
        onMigrationError: (error, renderer) => {
          console.error(`Migration error in ${renderer}:`, error);
        }
      };

      this.migrationManager = new MigrationManager(this.featureFlags, migrationOptions);
      this.renderer = await this.migrationManager.initialize();
    } else {
      // Create renderer directly without migration system
      const rendererType = this.featureFlags.getOptimalRenderer(0);
      this.renderer = await RendererFactory.create(
        rendererType,
        container,
        { callbacks }
      );
    }

    // Set up resize observer
    this.setupResizeObserver();

    // Initial render
    this.render();

    // Start benchmarking if enabled
    if (this.options.enableBenchmarking) {
      this.startBenchmarking();
    }
  }

  /**
   * Update the graph data
   */
  updateGraph(nodes: Storylet[], minigames: MiniGame[] = []): void {
    this.state.nodes = [...nodes];
    this.state.minigames = [...minigames];
    this.render();
  }

  /**
   * Add a new node to the graph
   */
  addNode(node: Storylet): void {
    this.state.nodes.push(node);
    this.render();
  }

  /**
   * Remove a node from the graph
   */
  removeNode(nodeId: string): void {
    this.state.nodes = this.state.nodes.filter(n => n.id !== nodeId);
    if (this.state.selectedId === nodeId) {
      this.state.selectedId = undefined;
    }
    this.render();
  }

  /**
   * Update a specific node
   */
  updateNode(nodeId: string, updates: Partial<Storylet>): void {
    const node = this.state.nodes.find(n => n.id === nodeId);
    if (node) {
      Object.assign(node, updates);
      this.render();
    }
  }

  /**
   * Update node position
   */
  updateNodePosition(nodeId: string, x: number, y: number): void {
    const node = this.state.nodes.find(n => n.id === nodeId);
    if (node) {
      node.x = x;
      node.y = y;
      this.render();
    }
  }

  /**
   * Select a node
   */
  updateSelectedNode(nodeId: string | undefined): void {
    this.state.selectedId = nodeId;
    this.render();
  }

  /**
   * Update view transform (pan and zoom)
   */
  updateViewTransform(transform: ViewTransform): void {
    this.state.viewTransform = { ...transform };
    this.renderer?.setViewTransform(transform);
  }

  /**
   * Focus on a specific node
   */
  focusOnNode(nodeId: string, scale = 1): void {
    const node = this.state.nodes.find(n => n.id === nodeId);
    if (!node || !this.renderer) return;

    const nodeCenter = {
      x: (node.x ?? 0) + 110, // Half node width
      y: (node.y ?? 0) + 60   // Half node height
    };

    // Center the node in the viewport
    const container = this.container;
    if (container) {
      const rect = container.getBoundingClientRect();
      const transform: ViewTransform = {
        x: (rect.width / 2) - (nodeCenter.x * scale),
        y: (rect.height / 2) - (nodeCenter.y * scale),
        scale
      };
      
      this.updateViewTransform(transform);
    }
  }

  /**
   * Fit all nodes in viewport
   */
  fitToViewport(padding = 100): void {
    if (this.state.nodes.length === 0 || !this.container) return;

    // Calculate bounds of all nodes
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    for (const node of this.state.nodes) {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + 220); // Node width
      maxY = Math.max(maxY, y + 120); // Node height
    }

    const graphWidth = maxX - minX;
    const graphHeight = maxY - minY;
    const rect = this.container.getBoundingClientRect();

    const scaleX = (rect.width - padding * 2) / graphWidth;
    const scaleY = (rect.height - padding * 2) / graphHeight;
    const scale = Math.min(scaleX, scaleY, 1); // Don't zoom in beyond 100%

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const transform: ViewTransform = {
      x: (rect.width / 2) - (centerX * scale),
      y: (rect.height / 2) - (centerY * scale),
      scale
    };

    this.updateViewTransform(transform);
  }

  /**
   * Get current graph state
   */
  getState(): GraphState {
    return {
      nodes: [...this.state.nodes],
      minigames: [...this.state.minigames],
      selectedId: this.state.selectedId,
      viewTransform: { ...this.state.viewTransform }
    };
  }

  /**
   * Get renderer statistics
   */
  getStats(): any {
    const currentRenderer = this.migrationManager?.getCurrentRenderer() || this.renderer;
    return currentRenderer?.getStats() || null;
  }

  /**
   * Get feature flags manager
   */
  getFeatureFlags(): FeatureFlagManager {
    return this.featureFlags;
  }

  /**
   * Get migration manager (if enabled)
   */
  getMigrationManager(): MigrationManager | null {
    return this.migrationManager;
  }

  /**
   * Force migration to a specific renderer
   */
  async migrateToRenderer(renderer: 'svg' | 'canvas'): Promise<boolean> {
    if (!this.migrationManager) {
      console.warn('Migration manager not available');
      return false;
    }
    
    return await this.migrationManager.migrateToRenderer(renderer);
  }

  /**
   * Get current renderer type
   */
  getCurrentRendererType(): 'svg' | 'canvas' | null {
    if (this.migrationManager) {
      return this.migrationManager.getState().currentRenderer;
    }
    // Try to detect from direct renderer (this is a fallback)
    return null;
  }

  /**
   * Export current view as image (Canvas renderer only)
   */
  async exportAsImage(format: 'png' | 'jpeg' = 'png', quality = 1): Promise<string | null> {
    // This would need to be implemented in the Canvas renderer
    // Return data URL of the rendered canvas
    return null;
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    
    this.renderer?.dispose();
    this.renderer = null;
    this.container = null;
  }

  private render(): void {
    if (!this.container) return;

    const rect = this.container.getBoundingClientRect();
    
    const renderContext: RenderContext = {
      nodes: this.state.nodes,
      minigames: this.state.minigames,
      selectedId: this.state.selectedId,
      viewTransform: this.state.viewTransform,
      viewport: {
        width: rect.width,
        height: rect.height
      }
    };

    if (this.migrationManager) {
      // Use migration manager to handle potential renderer switching
      this.migrationManager.updateContext(renderContext).catch(error => {
        console.error('Migration update failed:', error);
      });
    } else if (this.renderer) {
      // Direct renderer update
      this.renderer.updateContext(renderContext);
    }
  }

  private setupResizeObserver(): void {
    if (!this.container) return;

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        this.renderer?.setSize(width, height);
      }
    });

    this.resizeObserver.observe(this.container);
  }

  private async startBenchmarking(): Promise<void> {
    // Run initial benchmark suite
    try {
      const results = await benchmarker.runBenchmarkSuite();
      console.log('📊 Initial benchmark results:', results);
    } catch (error) {
      console.warn('Benchmarking failed:', error);
    }
  }
}