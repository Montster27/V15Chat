import { GraphRenderer, type ViewTransform, type RenderContext, type InteractionEvent, type RenderStats } from './GraphRenderer';
import type { Storylet, MiniGame } from '../../types';

export class SVGRenderer extends GraphRenderer {
  private svg: SVGSVGElement | null = null;
  private container: HTMLElement | null = null;
  private panGroup: SVGGElement | null = null;
  private frameStats = {
    frameTime: 0,
    visibleNodes: 0,
    totalNodes: 0,
    memoryUsage: 0
  };

  async initialize(container: HTMLElement): Promise<void> {
    this.container = container;
    
    // Create SVG element
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.style.width = '100%';
    this.svg.style.height = '100%';
    this.svg.style.display = 'block';
    this.svg.style.cursor = 'grab';
    this.svg.classList.add('canvas-bg');

    // Get initial dimensions
    const rect = container.getBoundingClientRect();
    this.setSize(rect.width, rect.height);

    // Create SVG structure
    this.setupSVGStructure();
    
    // Add to container
    container.appendChild(this.svg);

    // Set up event listeners
    this.setupEventListeners();
  }

  private setupSVGStructure(): void {
    if (!this.svg) return;

    // Create defs for markers
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    
    // Standard arrow marker
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    arrow.setAttribute('id', 'arrow');
    arrow.setAttribute('markerWidth', '10');
    arrow.setAttribute('markerHeight', '10');
    arrow.setAttribute('refX', '8');
    arrow.setAttribute('refY', '3');
    arrow.setAttribute('orient', 'auto');
    const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    arrowPath.setAttribute('d', 'M0,0 L0,6 L9,3 z');
    arrowPath.setAttribute('fill', '#9aa6b2');
    arrow.appendChild(arrowPath);
    defs.appendChild(arrow);

    // Success arrow marker
    const arrowSuccess = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    arrowSuccess.setAttribute('id', 'arrow-success');
    arrowSuccess.setAttribute('markerWidth', '10');
    arrowSuccess.setAttribute('markerHeight', '10');
    arrowSuccess.setAttribute('refX', '8');
    arrowSuccess.setAttribute('refY', '3');
    arrowSuccess.setAttribute('orient', 'auto');
    const arrowSuccessPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    arrowSuccessPath.setAttribute('d', 'M0,0 L0,6 L9,3 z');
    arrowSuccessPath.setAttribute('fill', '#22c55e');
    arrowSuccess.appendChild(arrowSuccessPath);
    defs.appendChild(arrowSuccess);

    // Failure arrow marker
    const arrowFailure = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    arrowFailure.setAttribute('id', 'arrow-failure');
    arrowFailure.setAttribute('markerWidth', '10');
    arrowFailure.setAttribute('markerHeight', '10');
    arrowFailure.setAttribute('refX', '8');
    arrowFailure.setAttribute('refY', '3');
    arrowFailure.setAttribute('orient', 'auto');
    const arrowFailurePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    arrowFailurePath.setAttribute('d', 'M0,0 L0,6 L9,3 z');
    arrowFailurePath.setAttribute('fill', '#ef4444');
    arrowFailure.appendChild(arrowFailurePath);
    defs.appendChild(arrowFailure);

    this.svg.appendChild(defs);

    // Create main pan group
    this.panGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.svg.appendChild(this.panGroup);
  }

  private setupEventListeners(): void {
    if (!this.svg) return;

    this.svg.addEventListener('click', this.handleSVGClick.bind(this));
    this.svg.addEventListener('mousedown', this.handleSVGMouseDown.bind(this));
    this.svg.addEventListener('mousemove', this.handleSVGMouseMove.bind(this));
    this.svg.addEventListener('mouseup', this.handleSVGMouseUp.bind(this));
    this.svg.addEventListener('wheel', this.handleSVGWheel.bind(this));
    this.svg.addEventListener('dblclick', this.handleSVGDoubleClick.bind(this));
  }

  protected onResize(width: number, height: number): void {
    if (!this.svg) return;

    this.svg.setAttribute('width', width.toString());
    this.svg.setAttribute('height', height.toString());

    // Update context viewport if available
    if (this.context) {
      this.context.viewport = { width, height };
      this.render();
    }
  }

  render(): void {
    if (!this.panGroup || !this.context) return;

    const startTime = performance.now();

    // Clear existing content
    while (this.panGroup.firstChild) {
      this.panGroup.removeChild(this.panGroup.firstChild);
    }

    // Apply view transform
    const { viewTransform } = this.context;
    this.panGroup.setAttribute('transform', `translate(${viewTransform.x}, ${viewTransform.y}) scale(${viewTransform.scale})`);

    // Get visible nodes for performance optimization
    const visibleNodes = this.getVisibleNodes();

    // Render in layers for proper z-order
    this.renderConnections(visibleNodes);
    this.renderMinigameConnections(visibleNodes);
    this.renderNodes(visibleNodes);

    // Update frame stats
    this.frameStats = {
      frameTime: performance.now() - startTime,
      visibleNodes: visibleNodes.length,
      totalNodes: this.context.nodes.length,
      memoryUsage: (performance as any).memory?.usedJSHeapSize / 1024 / 1024 || 0
    };
  }

  private renderConnections(visibleNodes: Storylet[]): void {
    if (!this.panGroup || !this.context) return;

    // Render choice connections
    visibleNodes.forEach(node => {
      node.choices.forEach(choice => {
        if (choice.kind === 'Link' && choice.toId) {
          const targetNode = this.context!.nodes.find(n => n.id === choice.toId);
          if (targetNode) {
            this.drawConnection(node, targetNode, choice.text, false);
          }
        }
      });
    });
  }

  private renderMinigameConnections(visibleNodes: Storylet[]): void {
    if (!this.panGroup || !this.context) return;

    // Render minigame outcome connections
    visibleNodes.forEach(node => {
      if (node.miniGameRef) {
        const minigame = this.context!.minigames.find(mg => mg.id === node.miniGameRef);
        if (minigame) {
          const isSelected = this.context!.selectedId === node.id;

          // Success connection
          if (minigame.successStoryletId) {
            const successNode = this.context!.nodes.find(n => n.id === minigame.successStoryletId);
            if (successNode) {
              this.drawMinigameConnection(node, successNode, 'success', '✓ Success', isSelected);
            }
          }

          // Failure connection
          if (minigame.failureStoryletId) {
            const failureNode = this.context!.nodes.find(n => n.id === minigame.failureStoryletId);
            if (failureNode) {
              this.drawMinigameConnection(node, failureNode, 'failure', '✗ Failure', isSelected);
            }
          }
        }
      }
    });
  }

  private drawConnection(fromNode: Storylet, toNode: Storylet, label: string, isSelected: boolean): void {
    if (!this.panGroup) return;

    const x1 = (fromNode.x ?? 0) + 220;
    const y1 = (fromNode.y ?? 0) + 60;
    const x2 = toNode.x ?? 0;
    const y2 = (toNode.y ?? 0) + 60;

    const d = `M ${x1} ${y1} C ${x1 + 40} ${y1}, ${x2 - 40} ${y2}, ${x2} ${y2}`;

    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');

    // Connection path
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', 'link' + (isSelected ? ' link--selected' : ''));
    path.setAttribute('marker-end', 'url(#arrow)');
    group.appendChild(path);

    // Label
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'link-label');
    text.setAttribute('x', ((x1 + x2) / 2).toString());
    text.setAttribute('y', ((y1 + y2) / 2 - 6).toString());
    text.textContent = label;
    group.appendChild(text);

    this.panGroup.appendChild(group);
  }

  private drawMinigameConnection(
    fromNode: Storylet, 
    toNode: Storylet, 
    type: 'success' | 'failure',
    label: string,
    isSelected: boolean
  ): void {
    if (!this.panGroup) return;

    const x1 = (fromNode.x ?? 0) + 220;
    const y1 = (fromNode.y ?? 0) + (type === 'success' ? 40 : 80);
    const x2 = toNode.x ?? 0;
    const y2 = (toNode.y ?? 0) + (type === 'success' ? 40 : 80);

    const d = `M ${x1} ${y1} C ${x1 + 60} ${y1}, ${x2 - 60} ${y2}, ${x2} ${y2}`;

    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');

    // Connection path
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', `link-minigame-${type}${isSelected ? ' link--selected' : ''}`);
    path.setAttribute('marker-end', `url(#arrow-${type})`);
    path.setAttribute('stroke-dasharray', '5,5');
    group.appendChild(path);

    // Label
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'link-label');
    text.setAttribute('x', ((x1 + x2) / 2).toString());
    text.setAttribute('y', ((y1 + y2) / 2 + (type === 'success' ? -15 : 15)).toString());
    text.setAttribute('fill', type === 'success' ? '#22c55e' : '#ef4444');
    text.textContent = label;
    group.appendChild(text);

    this.panGroup.appendChild(group);
  }

  private renderNodes(visibleNodes: Storylet[]): void {
    if (!this.panGroup) return;

    visibleNodes.forEach(node => {
      this.renderNode(node);
    });
  }

  private renderNode(node: Storylet): void {
    if (!this.panGroup || !this.context) return;

    const x = node.x ?? 0;
    const y = node.y ?? 0;
    const isSelected = this.context.selectedId === node.id;

    // Node class
    let cls = 'storylet-node ';
    if (node.start) cls += 'storylet-node--start ';
    if (node.end) cls += 'storylet-node--end ';
    if (node.clueIds?.length) cls += 'storylet-node--has-clue ';
    if (node.miniGameRef) cls += 'storylet-node--has-minigame ';
    if (isSelected) cls += 'storylet-node--selected ';

    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('transform', `translate(${x},${y})`);
    group.style.cursor = 'move';
    group.setAttribute('data-node-id', node.id);

    // Node rectangle
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('class', cls.trim());
    rect.setAttribute('width', '220');
    rect.setAttribute('height', '120');
    rect.setAttribute('rx', '10');
    rect.setAttribute('ry', '10');
    group.appendChild(rect);

    // Title text
    const title = this.createWrappedText(
      node.title || 'Untitled',
      10, 22, 200, 18, 15, 1.0, true
    );
    title.style.fontWeight = '600';
    group.appendChild(title);

    // Content text
    const maxContentHeight = (node.clueIds?.length || node.miniGameRef) ? 45 : 65;
    const content = this.createWrappedText(
      node.text || '',
      10, 45, 200, maxContentHeight, 13, 1.3, true
    );
    group.appendChild(content);

    // Indicators
    this.renderNodeIndicators(group, node);

    this.panGroup.appendChild(group);
  }

  private createWrappedText(
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    maxHeight: number,
    fontSize: number,
    lineHeight: number,
    ellipsis: boolean
  ): SVGTextElement {
    const textElement = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    textElement.setAttribute('x', x.toString());
    textElement.setAttribute('y', y.toString());
    textElement.style.fontSize = `${fontSize}px`;

    // Simple text wrapping implementation
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    const maxLines = Math.floor(maxHeight / (fontSize * lineHeight));

    for (const word of words) {
      const testLine = currentLine + (currentLine ? ' ' : '') + word;
      // Approximate character width
      const approxWidth = testLine.length * fontSize * 0.6;
      
      if (approxWidth > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
        
        if (lines.length >= maxLines - 1) {
          if (ellipsis) currentLine += '...';
          break;
        }
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine);
    }

    // Add tspan elements for each line
    lines.forEach((line, index) => {
      const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      tspan.setAttribute('x', x.toString());
      tspan.setAttribute('dy', index === 0 ? '0' : (fontSize * lineHeight).toString());
      tspan.textContent = line;
      textElement.appendChild(tspan);
    });

    return textElement;
  }

  private renderNodeIndicators(group: SVGGElement, node: Storylet): void {
    let indicatorY = 110;

    // Clue indicator
    if (node.clueIds?.length) {
      const clueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      clueText.setAttribute('x', '10');
      clueText.setAttribute('y', (node.miniGameRef ? 105 : indicatorY).toString());
      clueText.style.fontSize = '12px';
      clueText.textContent = `📎 ${node.clueIds.length} clue(s)`;
      group.appendChild(clueText);
    }

    // Minigame indicator
    if (node.miniGameRef) {
      const mgText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      mgText.setAttribute('x', '10');
      mgText.setAttribute('y', (node.clueIds?.length ? 115 : indicatorY).toString());
      mgText.style.fontSize = '12px';
      mgText.textContent = '🎮 Mini-game';
      group.appendChild(mgText);
    }
  }

  // Event handlers
  private handleSVGClick(e: MouseEvent): void {
    const rect = this.svg!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'click', x, y });
  }

  private handleSVGMouseDown(e: MouseEvent): void {
    const rect = this.svg!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'mousedown', x, y, button: e.button });
  }

  private handleSVGMouseMove(e: MouseEvent): void {
    const rect = this.svg!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'mousemove', x, y });
  }

  private handleSVGMouseUp(e: MouseEvent): void {
    const rect = this.svg!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'mouseup', x, y, button: e.button });
  }

  private handleSVGWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = this.svg!.getBoundingClientRect();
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

  private handleSVGDoubleClick(e: MouseEvent): void {
    const rect = this.svg!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.handleInteraction({ type: 'dblclick', x, y });
  }

  handleInteraction(event: InteractionEvent): string | null {
    if (!this.context) return null;

    // Convert screen coordinates to graph coordinates
    const graphCoords = this.screenToGraph(event.x, event.y);
    
    // Find node at interaction point
    const hitNodeId = this.findNodeAt(graphCoords.x, graphCoords.y);
    
    return hitNodeId;
  }

  screenToGraph(screenX: number, screenY: number): { x: number; y: number } {
    if (!this.context || !this.svg) return { x: screenX, y: screenY };

    // Create SVG point and transform
    const pt = this.svg.createSVGPoint();
    pt.x = screenX;
    pt.y = screenY;
    
    // Get inverse transform matrix
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return { x: screenX, y: screenY };
    
    const transformed = pt.matrixTransform(ctm.inverse());
    
    // Apply view transform inverse
    const { viewTransform } = this.context;
    return {
      x: (transformed.x - viewTransform.x) / viewTransform.scale,
      y: (transformed.y - viewTransform.y) / viewTransform.scale
    };
  }

  graphToScreen(graphX: number, graphY: number): { x: number; y: number } {
    if (!this.context || !this.svg) return { x: graphX, y: graphY };

    const { viewTransform } = this.context;
    
    // Apply view transform
    const transformedX = graphX * viewTransform.scale + viewTransform.x;
    const transformedY = graphY * viewTransform.scale + viewTransform.y;
    
    // Create SVG point and transform to screen coordinates
    const pt = this.svg.createSVGPoint();
    pt.x = transformedX;
    pt.y = transformedY;
    
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return { x: transformedX, y: transformedY };
    
    const transformed = pt.matrixTransform(ctm);
    return { x: transformed.x, y: transformed.y };
  }

  setViewTransform(transform: ViewTransform): void {
    if (!this.context) return;

    this.context.viewTransform = { ...transform };
    this.render();
  }

  getStats(): RenderStats {
    return { ...this.frameStats };
  }

  dispose(): void {
    if (this.svg && this.svg.parentNode) {
      this.svg.parentNode.removeChild(this.svg);
    }
    this.svg = null;
    this.panGroup = null;
    this.container = null;
  }
}