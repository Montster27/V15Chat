import { GraphRenderer, type ViewTransform, type RenderContext, type InteractionEvent, type RenderStats } from './GraphRenderer';
import { InteractionManager, type InteractionCallbacks } from '../interactions';
import type { Storylet, MiniGame } from '../../types';

export class CanvasRenderer extends GraphRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private devicePixelRatio: number;
  private interactionManager: InteractionManager;
  private frameStats = {
    frameTime: 0,
    visibleNodes: 0,
    totalNodes: 0,
    memoryUsage: 0
  };

  constructor(callbacks: InteractionCallbacks = {}) {
    super();
    this.devicePixelRatio = window.devicePixelRatio || 1;
    this.interactionManager = new InteractionManager(callbacks);
  }

  async initialize(container: HTMLElement): Promise<void> {
    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.canvas.style.cursor = 'grab';

    // Get initial dimensions
    const rect = container.getBoundingClientRect();
    this.setSize(rect.width, rect.height);

    // Set up high-DPI rendering
    this.setupHighDPI();

    // Get 2D rendering context
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('Failed to get 2D rendering context');
    }

    // Configure context for better performance
    this.setupCanvasContext();

    // Add to container
    container.appendChild(this.canvas);

    // Set up event listeners
    this.setupEventListeners();
  }

  private setupHighDPI(): void {
    if (!this.canvas) return;

    const rect = this.canvas.getBoundingClientRect();
    
    // Scale canvas for high DPI displays
    this.canvas.width = rect.width * this.devicePixelRatio;
    this.canvas.height = rect.height * this.devicePixelRatio;
    
    // Scale back down using CSS
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
  }

  private setupCanvasContext(): void {
    if (!this.ctx) return;

    // Scale context for high DPI
    this.ctx.scale(this.devicePixelRatio, this.devicePixelRatio);
    
    // Enable better text rendering
    this.ctx.textBaseline = 'top';
    this.ctx.font = '14px system-ui, -apple-system, sans-serif';
    
    // Enable smoothing
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
  }

  private setupEventListeners(): void {
    if (!this.canvas) return;

    // Mouse events
    this.canvas.addEventListener('click', this.handleCanvasClick.bind(this));
    this.canvas.addEventListener('mousedown', this.handleCanvasMouseDown.bind(this));
    this.canvas.addEventListener('mousemove', this.handleCanvasMouseMove.bind(this));
    this.canvas.addEventListener('mouseup', this.handleCanvasMouseUp.bind(this));
    this.canvas.addEventListener('wheel', this.handleCanvasWheel.bind(this));
    this.canvas.addEventListener('dblclick', this.handleCanvasDoubleClick.bind(this));

    // Prevent context menu
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  protected onResize(width: number, height: number): void {
    if (!this.canvas || !this.ctx) return;

    // Update canvas size for high DPI
    this.canvas.width = width * this.devicePixelRatio;
    this.canvas.height = height * this.devicePixelRatio;
    
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';

    // Reconfigure context after resize
    this.setupCanvasContext();

    // Re-render
    if (this.context) {
      this.render();
    }
  }

  render(): void {
    if (!this.ctx || !this.context) return;

    const startTime = performance.now();

    // Clear canvas
    this.ctx.clearRect(0, 0, this.width, this.height);

    // Save context state
    this.ctx.save();

    // Apply view transform
    const { viewTransform } = this.context;
    this.ctx.translate(viewTransform.x, viewTransform.y);
    this.ctx.scale(viewTransform.scale, viewTransform.scale);

    // Get visible nodes for performance optimization
    const visibleNodes = this.getVisibleNodes();
    
    // Render in layers for proper z-order
    this.renderConnections(visibleNodes);
    this.renderMinigameConnections(visibleNodes);
    this.renderNodes(visibleNodes);
    this.renderSelection();

    // Restore context state
    this.ctx.restore();

    // Update frame stats
    this.frameStats = {
      frameTime: performance.now() - startTime,
      visibleNodes: visibleNodes.length,
      totalNodes: this.context.nodes.length,
      memoryUsage: (performance as any).memory?.usedJSHeapSize / 1024 / 1024 || 0
    };
  }

  private renderConnections(visibleNodes: Storylet[]): void {
    if (!this.ctx || !this.context) return;

    this.ctx.strokeStyle = '#9aa6b2';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([]);

    // Render choice connections
    visibleNodes.forEach(node => {
      node.choices.forEach(choice => {
        if (choice.kind === 'Link' && choice.toId) {
          const targetNode = this.context!.nodes.find(n => n.id === choice.toId);
          if (targetNode) {
            this.drawConnection(node, targetNode, false);
          }
        }
      });
    });
  }

  private renderMinigameConnections(visibleNodes: Storylet[]): void {
    if (!this.ctx || !this.context) return;

    // Render minigame outcome connections
    visibleNodes.forEach(node => {
      if (node.miniGameRef) {
        const minigame = this.context!.minigames.find(mg => mg.id === node.miniGameRef);
        if (minigame) {
          // Success connection
          if (minigame.successStoryletId) {
            const successNode = this.context!.nodes.find(n => n.id === minigame.successStoryletId);
            if (successNode) {
              this.ctx!.strokeStyle = '#22c55e';
              this.ctx!.setLineDash([5, 5]);
              this.drawConnection(node, successNode, true, 'success');
            }
          }

          // Failure connection
          if (minigame.failureStoryletId) {
            const failureNode = this.context!.nodes.find(n => n.id === minigame.failureStoryletId);
            if (failureNode) {
              this.ctx!.strokeStyle = '#ef4444';
              this.ctx!.setLineDash([5, 5]);
              this.drawConnection(node, failureNode, true, 'failure');
            }
          }
        }
      }
    });
  }

  private drawConnection(
    fromNode: Storylet, 
    toNode: Storylet, 
    isDashed: boolean = false,
    type: 'success' | 'failure' | 'normal' = 'normal'
  ): void {
    if (!this.ctx) return;

    const x1 = (fromNode.x ?? 0) + 220;
    const y1 = (fromNode.y ?? 0) + 60;
    const x2 = toNode.x ?? 0;
    const y2 = (toNode.y ?? 0) + 60;

    // Adjust y offset for minigame connections
    if (type === 'success') {
      // Success connections come from upper part of node
      const adjustedY1 = (fromNode.y ?? 0) + 40;
      this.drawCurve(x1, adjustedY1, x2, y2);
    } else if (type === 'failure') {
      // Failure connections come from lower part of node  
      const adjustedY1 = (fromNode.y ?? 0) + 80;
      this.drawCurve(x1, adjustedY1, x2, y2);
    } else {
      this.drawCurve(x1, y1, x2, y2);
    }

    // Draw arrowhead
    this.drawArrowhead(x2, y2, Math.atan2(y2 - y1, x2 - x1));
  }

  private drawCurve(x1: number, y1: number, x2: number, y2: number): void {
    if (!this.ctx) return;

    this.ctx.beginPath();
    
    // Control points for bezier curve
    const cp1x = x1 + 40;
    const cp1y = y1;
    const cp2x = x2 - 40;
    const cp2y = y2;

    this.ctx.moveTo(x1, y1);
    this.ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, y2);
    this.ctx.stroke();
  }

  private drawArrowhead(x: number, y: number, angle: number): void {
    if (!this.ctx) return;

    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(angle);

    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.lineTo(-10, -4);
    this.ctx.lineTo(-10, 4);
    this.ctx.closePath();
    this.ctx.fill();

    this.ctx.restore();
  }

  private renderNodes(visibleNodes: Storylet[]): void {
    if (!this.ctx) return;

    visibleNodes.forEach(node => {
      this.renderNode(node);
    });
  }

  private renderNode(node: Storylet): void {
    if (!this.ctx) return;

    const x = node.x ?? 0;
    const y = node.y ?? 0;
    const width = 220;
    const height = 120;
    const radius = 10;

    // Determine node styling
    let fillColor = '#ffffff';
    let strokeColor = '#d1d5db';
    let strokeWidth = 1;

    if (node.start) {
      strokeColor = '#10b981';
      strokeWidth = 2;
    } else if (node.end) {
      strokeColor = '#f59e0b';
      strokeWidth = 2;
    }

    if (node.clueIds?.length) {
      fillColor = '#fef3c7';
    }

    if (node.miniGameRef) {
      fillColor = '#e0e7ff';
    }

    // Draw node background
    this.ctx.fillStyle = fillColor;
    this.ctx.strokeStyle = strokeColor;
    this.ctx.lineWidth = strokeWidth;

    this.drawRoundedRect(x, y, width, height, radius);
    this.ctx.fill();
    this.ctx.stroke();

    // Draw node text
    this.renderNodeText(node, x, y, width, height);

    // Draw indicators
    this.renderNodeIndicators(node, x, y, width, height);
  }

  private drawRoundedRect(x: number, y: number, width: number, height: number, radius: number): void {
    if (!this.ctx) return;

    this.ctx.beginPath();
    this.ctx.moveTo(x + radius, y);
    this.ctx.lineTo(x + width - radius, y);
    this.ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    this.ctx.lineTo(x + width, y + height - radius);
    this.ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    this.ctx.lineTo(x + radius, y + height);
    this.ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    this.ctx.lineTo(x, y + radius);
    this.ctx.quadraticCurveTo(x, y, x + radius, y);
    this.ctx.closePath();
  }

  private renderNodeText(node: Storylet, x: number, y: number, width: number, height: number): void {
    if (!this.ctx) return;

    this.ctx.fillStyle = '#1f2937';
    
    // Title
    this.ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    const title = this.truncateText(node.title || 'Untitled', width - 20);
    this.ctx.fillText(title, x + 10, y + 22);

    // Content text
    this.ctx.font = '13px system-ui, -apple-system, sans-serif';
    if (node.text) {
      const availableHeight = (node.clueIds?.length || node.miniGameRef) ? 45 : 65;
      this.renderWrappedText(node.text, x + 10, y + 45, width - 20, availableHeight);
    }
  }

  private renderNodeIndicators(node: Storylet, x: number, y: number, width: number, height: number): void {
    if (!this.ctx) return;

    this.ctx.font = '12px system-ui, -apple-system, sans-serif';
    this.ctx.fillStyle = '#6b7280';

    let indicatorY = y + height - 15;

    // Clue indicator
    if (node.clueIds?.length) {
      const clueText = `📎 ${node.clueIds.length} clue(s)`;
      this.ctx.fillText(clueText, x + 10, indicatorY);
      if (node.miniGameRef) indicatorY -= 15;
    }

    // Minigame indicator
    if (node.miniGameRef) {
      const minigameText = '🎮 Mini-game';
      this.ctx.fillText(minigameText, x + 10, indicatorY);
    }
  }

  private renderSelection(): void {
    if (!this.ctx || !this.context?.selectedId) return;

    const selectedNode = this.context.nodes.find(n => n.id === this.context!.selectedId);
    if (!selectedNode) return;

    const x = selectedNode.x ?? 0;
    const y = selectedNode.y ?? 0;
    const width = 220;
    const height = 120;
    const radius = 10;

    // Draw selection outline
    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 3;
    this.ctx.setLineDash([]);
    
    this.drawRoundedRect(x - 2, y - 2, width + 4, height + 4, radius + 2);
    this.ctx.stroke();
  }

  private truncateText(text: string, maxWidth: number): string {
    if (!this.ctx) return text;

    const metrics = this.ctx.measureText(text);
    if (metrics.width <= maxWidth) return text;

    // Binary search for optimal length
    let low = 0;
    let high = text.length;
    let result = text;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const truncated = text.substring(0, mid) + '...';
      const width = this.ctx.measureText(truncated).width;

      if (width <= maxWidth) {
        result = truncated;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return result;
  }

  private renderWrappedText(text: string, x: number, y: number, maxWidth: number, maxHeight: number): void {
    if (!this.ctx) return;

    const words = text.split(' ');
    const lineHeight = 16;
    const maxLines = Math.floor(maxHeight / lineHeight);
    let currentY = y;
    let currentLine = '';
    let lineCount = 0;

    for (const word of words) {
      const testLine = currentLine + (currentLine ? ' ' : '') + word;
      const metrics = this.ctx.measureText(testLine);

      if (metrics.width > maxWidth && currentLine) {
        // Render current line
        this.ctx.fillText(currentLine, x, currentY);
        currentLine = word;
        currentY += lineHeight;
        lineCount++;

        if (lineCount >= maxLines - 1) {
          // Add ellipsis to last line
          const ellipsisLine = this.truncateText(currentLine, maxWidth);
          this.ctx.fillText(ellipsisLine, x, currentY);
          break;
        }
      } else {
        currentLine = testLine;
      }
    }

    // Render final line if there's room
    if (currentLine && lineCount < maxLines) {
      this.ctx.fillText(currentLine, x, currentY);
    }
  }

  // Event handlers
  private handleCanvasClick(e: MouseEvent): void {
    const rect = this.canvas!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'click', x, y });
  }

  private handleCanvasMouseDown(e: MouseEvent): void {
    const rect = this.canvas!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'mousedown', x, y, button: e.button });
  }

  private handleCanvasMouseMove(e: MouseEvent): void {
    const rect = this.canvas!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'mousemove', x, y });
  }

  private handleCanvasMouseUp(e: MouseEvent): void {
    const rect = this.canvas!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'mouseup', x, y, button: e.button });
  }

  private handleCanvasWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = this.canvas!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ 
      type: 'wheel', 
      x, 
      y, 
      deltaX: e.deltaX, 
      deltaY: e.deltaY 
    });
  }

  private handleCanvasDoubleClick(e: MouseEvent): void {
    const rect = this.canvas!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'dblclick', x, y });
  }

  handleInteraction(event: InteractionEvent): string | null {
    if (!this.context) return null;

    // Find node at interaction point
    const graphCoords = this.screenToGraph(event.x, event.y);
    const hitNodeId = this.findNodeAt(graphCoords.x, graphCoords.y);
    
    // Pass to interaction manager
    this.interactionManager.handleInteraction(event, hitNodeId);
    
    return hitNodeId;
  }

  screenToGraph(screenX: number, screenY: number): { x: number; y: number } {
    if (!this.context) return { x: screenX, y: screenY };

    const { viewTransform } = this.context;
    return {
      x: (screenX - viewTransform.x) / viewTransform.scale,
      y: (screenY - viewTransform.y) / viewTransform.scale
    };
  }

  graphToScreen(graphX: number, graphY: number): { x: number; y: number } {
    if (!this.context) return { x: graphX, y: graphY };

    const { viewTransform } = this.context;
    return {
      x: graphX * viewTransform.scale + viewTransform.x,
      y: graphY * viewTransform.scale + viewTransform.y
    };
  }

  setViewTransform(transform: ViewTransform): void {
    if (!this.context) return;

    this.context.viewTransform = { ...transform };
    this.interactionManager.setViewTransform(transform);
    this.render();
  }

  /**
   * Update interaction callbacks
   */
  updateInteractionCallbacks(callbacks: InteractionCallbacks): void {
    this.interactionManager.updateCallbacks(callbacks);
  }

  /**
   * Get current interaction manager
   */
  getInteractionManager(): InteractionManager {
    return this.interactionManager;
  }

  getStats(): RenderStats {
    return { ...this.frameStats };
  }

  dispose(): void {
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
  }
}