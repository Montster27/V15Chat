import type { ViewTransform, InteractionEvent } from '../renderers/GraphRenderer';
import type { Point } from '../spatial';

export interface DragState {
  type: 'node' | 'viewport';
  nodeId?: string;
  startPoint: Point;
  initialNodePosition?: Point;
  initialViewTransform?: ViewTransform;
  isDragging: boolean;
}

export interface InteractionCallbacks {
  onNodeSelect?: (nodeId: string) => void;
  onNodeDoubleClick?: (nodeId: string) => void;
  onNodeDragStart?: (nodeId: string, position: Point) => void;
  onNodeDrag?: (nodeId: string, position: Point) => void;
  onNodeDragEnd?: (nodeId: string, position: Point) => void;
  onViewportPan?: (transform: ViewTransform) => void;
  onViewportZoom?: (transform: ViewTransform, zoomPoint: Point) => void;
  onCanvasDoubleClick?: (position: Point) => void;
}

/**
 * Manages all mouse and touch interactions for the graph renderer
 * Handles dragging, selection, panning, zooming, and other gestures
 */
export class InteractionManager {
  private callbacks: InteractionCallbacks = {};
  private dragState: DragState | null = null;
  private viewTransform: ViewTransform = { x: 0, y: 0, scale: 1 };
  private lastClickTime = 0;
  private lastClickNodeId: string | null = null;
  private doubleClickThreshold = 300; // ms

  constructor(callbacks: InteractionCallbacks = {}) {
    this.callbacks = callbacks;
  }

  /**
   * Update the current view transform
   */
  setViewTransform(transform: ViewTransform): void {
    this.viewTransform = { ...transform };
  }

  /**
   * Update interaction callbacks
   */
  updateCallbacks(callbacks: Partial<InteractionCallbacks>): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  /**
   * Handle mouse/touch interaction events
   */
  handleInteraction(event: InteractionEvent, hitNodeId: string | null): void {
    switch (event.type) {
      case 'mousedown':
        this.handleMouseDown(event, hitNodeId);
        break;
      case 'mousemove':
        this.handleMouseMove(event);
        break;
      case 'mouseup':
        this.handleMouseUp(event, hitNodeId);
        break;
      case 'click':
        this.handleClick(event, hitNodeId);
        break;
      case 'dblclick':
        this.handleDoubleClick(event, hitNodeId);
        break;
      case 'wheel':
        this.handleWheel(event);
        break;
    }
  }

  private handleMouseDown(event: InteractionEvent, hitNodeId: string | null): void {
    const graphPoint = this.screenToGraph(event.x, event.y);

    if (hitNodeId) {
      // Start node drag
      this.dragState = {
        type: 'node',
        nodeId: hitNodeId,
        startPoint: { x: event.x, y: event.y },
        initialNodePosition: { ...graphPoint },
        isDragging: false
      };

      this.callbacks.onNodeDragStart?.(hitNodeId, graphPoint);
    } else {
      // Start viewport pan
      this.dragState = {
        type: 'viewport',
        startPoint: { x: event.x, y: event.y },
        initialViewTransform: { ...this.viewTransform },
        isDragging: false
      };
    }
  }

  private handleMouseMove(event: InteractionEvent): void {
    if (!this.dragState) return;

    const deltaX = event.x - this.dragState.startPoint.x;
    const deltaY = event.y - this.dragState.startPoint.y;

    // Only consider it dragging if moved more than a threshold
    if (!this.dragState.isDragging) {
      const dragThreshold = 5;
      if (Math.abs(deltaX) > dragThreshold || Math.abs(deltaY) > dragThreshold) {
        this.dragState.isDragging = true;
      }
    }

    if (!this.dragState.isDragging) return;

    if (this.dragState.type === 'node' && this.dragState.nodeId) {
      // Node dragging
      const graphPoint = this.screenToGraph(event.x, event.y);
      this.callbacks.onNodeDrag?.(this.dragState.nodeId, graphPoint);
    } else if (this.dragState.type === 'viewport' && this.dragState.initialViewTransform) {
      // Viewport panning
      const newTransform: ViewTransform = {
        x: this.dragState.initialViewTransform.x + deltaX,
        y: this.dragState.initialViewTransform.y + deltaY,
        scale: this.dragState.initialViewTransform.scale
      };
      
      this.viewTransform = newTransform;
      this.callbacks.onViewportPan?.(newTransform);
    }
  }

  private handleMouseUp(event: InteractionEvent, hitNodeId: string | null): void {
    if (this.dragState) {
      if (this.dragState.type === 'node' && this.dragState.nodeId && this.dragState.isDragging) {
        const graphPoint = this.screenToGraph(event.x, event.y);
        this.callbacks.onNodeDragEnd?.(this.dragState.nodeId, graphPoint);
      }
      
      this.dragState = null;
    }
  }

  private handleClick(event: InteractionEvent, hitNodeId: string | null): void {
    // Only process click if we weren't dragging
    if (this.dragState?.isDragging) return;

    const currentTime = Date.now();
    const isDoubleClick = 
      currentTime - this.lastClickTime < this.doubleClickThreshold &&
      hitNodeId === this.lastClickNodeId;

    if (isDoubleClick) {
      // Handle as double click
      this.handleDoubleClick(event, hitNodeId);
    } else if (hitNodeId) {
      // Single click on node - select it
      this.callbacks.onNodeSelect?.(hitNodeId);
    }

    this.lastClickTime = currentTime;
    this.lastClickNodeId = hitNodeId;
  }

  private handleDoubleClick(event: InteractionEvent, hitNodeId: string | null): void {
    const graphPoint = this.screenToGraph(event.x, event.y);

    if (hitNodeId) {
      this.callbacks.onNodeDoubleClick?.(hitNodeId);
    } else {
      this.callbacks.onCanvasDoubleClick?.(graphPoint);
    }

    // Reset click tracking to prevent triple-click issues
    this.lastClickTime = 0;
    this.lastClickNodeId = null;
  }

  private handleWheel(event: InteractionEvent): void {
    if (!event.deltaY) return;

    const zoomFactor = 0.1;
    const scaleChange = event.deltaY > 0 ? -zoomFactor : zoomFactor;
    const newScale = Math.max(0.1, Math.min(3.0, this.viewTransform.scale + scaleChange));

    if (newScale === this.viewTransform.scale) return;

    // Zoom towards mouse position
    const zoomPoint = { x: event.x, y: event.y };
    const graphPoint = this.screenToGraph(event.x, event.y);

    // Calculate new pan to keep the zoom point stationary
    const scaleDiff = newScale - this.viewTransform.scale;
    const newTransform: ViewTransform = {
      x: this.viewTransform.x - (graphPoint.x * scaleDiff),
      y: this.viewTransform.y - (graphPoint.y * scaleDiff),
      scale: newScale
    };

    this.viewTransform = newTransform;
    this.callbacks.onViewportZoom?.(newTransform, zoomPoint);
  }

  /**
   * Convert screen coordinates to graph coordinates
   */
  private screenToGraph(screenX: number, screenY: number): Point {
    return {
      x: (screenX - this.viewTransform.x) / this.viewTransform.scale,
      y: (screenY - this.viewTransform.y) / this.viewTransform.scale
    };
  }

  /**
   * Get current drag state
   */
  getDragState(): DragState | null {
    return this.dragState ? { ...this.dragState } : null;
  }

  /**
   * Check if currently dragging
   */
  isDragging(): boolean {
    return this.dragState?.isDragging ?? false;
  }

  /**
   * Get current view transform
   */
  getViewTransform(): ViewTransform {
    return { ...this.viewTransform };
  }

  /**
   * Cancel any ongoing drag operation
   */
  cancelDrag(): void {
    this.dragState = null;
  }

  /**
   * Set zoom limits
   */
  setZoomLimits(min: number, max: number): void {
    // This would be used in handleWheel to clamp zoom levels
    // Implementation omitted for brevity but could be added as properties
  }

  /**
   * Focus on a specific point in the graph
   */
  focusOnPoint(graphPoint: Point, scale?: number): ViewTransform {
    const targetScale = scale ?? this.viewTransform.scale;
    
    // Center the point in the viewport (assuming viewport is centered)
    const newTransform: ViewTransform = {
      x: -graphPoint.x * targetScale,
      y: -graphPoint.y * targetScale,
      scale: targetScale
    };

    this.viewTransform = newTransform;
    return newTransform;
  }
}