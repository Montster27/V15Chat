import { QuadTree, type Rectangle, type Point, type QuadTreeItem } from './QuadTree';
import type { Storylet } from '../../types';

export interface SpatialQueryResult<T> {
  item: QuadTreeItem<T>;
  distance?: number;
}

/**
 * Spatial index for efficient graph operations
 * Wraps QuadTree with graph-specific functionality
 */
export class SpatialIndex {
  private quadTree: QuadTree<Storylet>;
  private bounds: Rectangle;
  private items: Map<string, QuadTreeItem<Storylet>> = new Map();

  constructor(bounds: Rectangle) {
    this.bounds = bounds;
    this.quadTree = new QuadTree<Storylet>(bounds, 10, 5);
  }

  /**
   * Update the spatial index with new nodes
   */
  updateNodes(nodes: Storylet[]): void {
    this.quadTree.clear();
    this.items.clear();

    // Calculate bounds that encompass all nodes
    if (nodes.length > 0) {
      this.bounds = this.calculateBounds(nodes);
      this.quadTree.rebuild(this.bounds, []);
    }

    // Insert all nodes into the quadtree
    for (const node of nodes) {
      const item: QuadTreeItem<Storylet> = {
        id: node.id,
        bounds: this.getNodeBounds(node),
        data: node
      };
      
      this.items.set(node.id, item);
      this.quadTree.insert(item);
    }
  }

  /**
   * Find all nodes within the viewport bounds
   */
  getNodesInViewport(viewport: Rectangle): Storylet[] {
    const candidates = this.quadTree.retrieve(viewport);
    const result: Storylet[] = [];

    for (const candidate of candidates) {
      if (QuadTree.intersects(candidate.bounds, viewport)) {
        result.push(candidate.data);
      }
    }

    return result;
  }

  /**
   * Find the node at a specific point (for click detection)
   */
  getNodeAtPoint(point: Point): Storylet | null {
    const candidates = this.quadTree.retrieveNearPoint(point, 1);
    
    for (const candidate of candidates) {
      if (QuadTree.pointInRect(point, candidate.bounds)) {
        return candidate.data;
      }
    }

    return null;
  }

  /**
   * Find all nodes near a point within a radius
   */
  getNodesNearPoint(point: Point, radius: number): SpatialQueryResult<Storylet>[] {
    const candidates = this.quadTree.retrieveNearPoint(point, radius);
    const results: SpatialQueryResult<Storylet>[] = [];

    for (const candidate of candidates) {
      const distance = this.distanceToNode(point, candidate.data);
      if (distance <= radius) {
        results.push({
          item: candidate,
          distance
        });
      }
    }

    // Sort by distance
    return results.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  }

  /**
   * Get all nodes that intersect with a given rectangle
   */
  getNodesInArea(area: Rectangle): Storylet[] {
    const candidates = this.quadTree.retrieve(area);
    const result: Storylet[] = [];

    for (const candidate of candidates) {
      if (QuadTree.intersects(candidate.bounds, area)) {
        result.push(candidate.data);
      }
    }

    return result;
  }

  /**
   * Calculate the bounding rectangle for all nodes
   */
  private calculateBounds(nodes: Storylet[]): Rectangle {
    if (nodes.length === 0) {
      return { x: 0, y: 0, width: 1000, height: 1000 };
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const node of nodes) {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const width = 220; // Node width
      const height = 120; // Node height

      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + width);
      maxY = Math.max(maxY, y + height);
    }

    // Add padding
    const padding = 500;
    return {
      x: minX - padding,
      y: minY - padding,
      width: (maxX - minX) + (padding * 2),
      height: (maxY - minY) + (padding * 2)
    };
  }

  /**
   * Get bounding rectangle for a single node
   */
  private getNodeBounds(node: Storylet): Rectangle {
    return {
      x: node.x ?? 0,
      y: node.y ?? 0,
      width: 220,
      height: 120
    };
  }

  /**
   * Calculate distance from a point to the center of a node
   */
  private distanceToNode(point: Point, node: Storylet): number {
    const nodeCenterX = (node.x ?? 0) + 110; // Half of node width
    const nodeCenterY = (node.y ?? 0) + 60;  // Half of node height
    
    const dx = point.x - nodeCenterX;
    const dy = point.y - nodeCenterY;
    
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Check if the spatial index is empty
   */
  isEmpty(): boolean {
    return this.items.size === 0;
  }

  /**
   * Get total number of indexed nodes
   */
  getNodeCount(): number {
    return this.items.size;
  }

  /**
   * Get spatial index statistics
   */
  getStats(): {
    nodeCount: number;
    quadTreeObjects: number;
    bounds: Rectangle;
    debugInfo: any;
  } {
    return {
      nodeCount: this.items.size,
      quadTreeObjects: this.quadTree.getTotalObjects(),
      bounds: { ...this.bounds },
      debugInfo: this.quadTree.getDebugInfo()
    };
  }

  /**
   * Update a single node's position in the spatial index
   */
  updateNodePosition(nodeId: string, x: number, y: number): void {
    const existingItem = this.items.get(nodeId);
    if (!existingItem) return;

    // Update node position
    existingItem.data.x = x;
    existingItem.data.y = y;
    existingItem.bounds = this.getNodeBounds(existingItem.data);

    // Rebuild the entire quadtree (for simplicity)
    // In a more optimized version, we could remove and re-insert the single item
    const allItems = Array.from(this.items.values());
    this.quadTree.rebuild(this.bounds, allItems);
  }

  /**
   * Get the current bounds of the spatial index
   */
  getBounds(): Rectangle {
    return { ...this.bounds };
  }
}