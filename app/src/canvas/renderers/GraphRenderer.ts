import type { Storylet, MiniGame } from '../../types';
import { SpatialIndex, type Rectangle } from '../spatial';

export interface ViewTransform {
  x: number;
  y: number;
  scale: number;
}

export interface RenderContext {
  nodes: Storylet[];
  minigames: MiniGame[];
  selectedId?: string;
  viewTransform: ViewTransform;
  viewport: {
    width: number;
    height: number;
  };
}

export interface InteractionEvent {
  type: 'click' | 'mousedown' | 'mousemove' | 'mouseup' | 'wheel' | 'dblclick';
  x: number;
  y: number;
  deltaX?: number;
  deltaY?: number;
  button?: number;
  target?: string; // node ID if hit
}

export interface RenderStats {
  frameTime: number;
  visibleNodes: number;
  totalNodes: number;
  memoryUsage: number;
}

/**
 * Abstract interface for graph rendering implementations
 * Allows switching between SVG, Canvas, and future WebGL renderers
 */
export abstract class GraphRenderer {
  protected width = 0;
  protected height = 0;
  protected context: RenderContext | null = null;
  protected spatialIndex: SpatialIndex | null = null;

  /**
   * Initialize the renderer with container element
   */
  abstract initialize(container: HTMLElement): Promise<void>;

  /**
   * Set the viewport size
   */
  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.onResize(width, height);
  }

  /**
   * Handle container resize
   */
  protected abstract onResize(width: number, height: number): void;

  /**
   * Update the render context and trigger re-render
   */
  updateContext(context: RenderContext): void {
    this.context = context;
    
    // Update spatial index with new nodes
    if (!this.spatialIndex) {
      this.spatialIndex = new SpatialIndex({ x: 0, y: 0, width: 10000, height: 10000 });
    }
    this.spatialIndex.updateNodes(context.nodes);
    
    this.render();
  }

  /**
   * Main rendering method - renders all graph elements
   */
  abstract render(): void;

  /**
   * Handle mouse/touch interactions
   */
  abstract handleInteraction(event: InteractionEvent): string | null;

  /**
   * Convert screen coordinates to graph coordinates
   */
  abstract screenToGraph(screenX: number, screenY: number): { x: number; y: number };

  /**
   * Convert graph coordinates to screen coordinates  
   */
  abstract graphToScreen(graphX: number, graphY: number): { x: number; y: number };

  /**
   * Set view transform (pan and zoom)
   */
  abstract setViewTransform(transform: ViewTransform): void;

  /**
   * Get current view transform
   */
  getViewTransform(): ViewTransform | null {
    return this.context?.viewTransform || null;
  }

  /**
   * Get current rendering statistics
   */
  abstract getStats(): RenderStats;

  /**
   * Clean up resources
   */
  abstract dispose(): void;

  /**
   * Check if a point is inside a node bounds
   */
  protected isPointInNode(point: { x: number; y: number }, node: Storylet): boolean {
    const nodeX = node.x ?? 0;
    const nodeY = node.y ?? 0;
    const nodeWidth = 220;
    const nodeHeight = 120;

    return (
      point.x >= nodeX &&
      point.x <= nodeX + nodeWidth &&
      point.y >= nodeY &&
      point.y <= nodeY + nodeHeight
    );
  }

  /**
   * Find node at given graph coordinates using spatial index
   */
  protected findNodeAt(x: number, y: number): string | null {
    if (!this.spatialIndex) {
      // Fallback to linear search if spatial index not available
      if (!this.context) return null;
      
      for (let i = this.context.nodes.length - 1; i >= 0; i--) {
        const node = this.context.nodes[i];
        if (this.isPointInNode({ x, y }, node)) {
          return node.id;
        }
      }
      return null;
    }

    const node = this.spatialIndex.getNodeAtPoint({ x, y });
    return node ? node.id : null;
  }

  /**
   * Calculate visible nodes within viewport bounds using spatial index
   */
  protected getVisibleNodes(): Storylet[] {
    if (!this.context) return [];

    if (!this.spatialIndex) {
      // Fallback to the original algorithm
      const { viewTransform, viewport } = this.context;
      const visibleBounds = {
        left: -viewTransform.x / viewTransform.scale,
        top: -viewTransform.y / viewTransform.scale,
        right: (-viewTransform.x + viewport.width) / viewTransform.scale,
        bottom: (-viewTransform.y + viewport.height) / viewTransform.scale
      };

      const margin = 300;
      visibleBounds.left -= margin;
      visibleBounds.top -= margin;
      visibleBounds.right += margin;
      visibleBounds.bottom += margin;

      return this.context.nodes.filter(node => {
        const nodeX = node.x ?? 0;
        const nodeY = node.y ?? 0;
        const nodeWidth = 220;
        const nodeHeight = 120;

        return (
          nodeX + nodeWidth >= visibleBounds.left &&
          nodeX <= visibleBounds.right &&
          nodeY + nodeHeight >= visibleBounds.top &&
          nodeY <= visibleBounds.bottom
        );
      });
    }

    // Use spatial index for efficient viewport culling
    const { viewTransform, viewport } = this.context;
    const viewportBounds: Rectangle = {
      x: -viewTransform.x / viewTransform.scale - 300, // Add margin
      y: -viewTransform.y / viewTransform.scale - 300,
      width: (viewport.width / viewTransform.scale) + 600,
      height: (viewport.height / viewTransform.scale) + 600
    };

    return this.spatialIndex.getNodesInViewport(viewportBounds);
  }
}

/**
 * Factory for creating renderer instances
 */
export class RendererFactory {
  static async create(
    type: 'svg' | 'canvas', 
    container: HTMLElement,
    options: { callbacks?: any } = {}
  ): Promise<GraphRenderer> {
    switch (type) {
      case 'svg':
        const { SVGRenderer } = await import('./SVGRenderer');
        const svgRenderer = new SVGRenderer();
        await svgRenderer.initialize(container);
        return svgRenderer;
        
      case 'canvas':
        const { CanvasRenderer } = await import('./CanvasRenderer');
        const canvasRenderer = new CanvasRenderer(options.callbacks);
        await canvasRenderer.initialize(container);
        return canvasRenderer;
        
      default:
        throw new Error(`Unknown renderer type: ${type}`);
    }
  }
}