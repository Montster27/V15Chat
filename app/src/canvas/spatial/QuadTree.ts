export interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface QuadTreeItem<T = any> {
  id: string;
  bounds: Rectangle;
  data: T;
}

/**
 * QuadTree implementation for efficient spatial queries
 * Used to quickly find nodes within viewport bounds or near click points
 */
export class QuadTree<T = any> {
  private maxObjects: number;
  private maxLevels: number;
  private level: number;
  private bounds: Rectangle;
  private objects: QuadTreeItem<T>[] = [];
  private nodes: QuadTree<T>[] = [];

  constructor(bounds: Rectangle, maxObjects = 10, maxLevels = 5, level = 0) {
    this.bounds = bounds;
    this.maxObjects = maxObjects;
    this.maxLevels = maxLevels;
    this.level = level;
  }

  /**
   * Clear the quadtree
   */
  clear(): void {
    this.objects = [];
    
    for (const node of this.nodes) {
      if (node) {
        node.clear();
      }
    }
    
    this.nodes = [];
  }

  /**
   * Split the node into 4 subnodes
   */
  private split(): void {
    const subWidth = this.bounds.width / 2;
    const subHeight = this.bounds.height / 2;
    const x = this.bounds.x;
    const y = this.bounds.y;

    this.nodes[0] = new QuadTree<T>(
      { x: x + subWidth, y, width: subWidth, height: subHeight },
      this.maxObjects, this.maxLevels, this.level + 1
    );
    
    this.nodes[1] = new QuadTree<T>(
      { x, y, width: subWidth, height: subHeight },
      this.maxObjects, this.maxLevels, this.level + 1
    );
    
    this.nodes[2] = new QuadTree<T>(
      { x, y: y + subHeight, width: subWidth, height: subHeight },
      this.maxObjects, this.maxLevels, this.level + 1
    );
    
    this.nodes[3] = new QuadTree<T>(
      { x: x + subWidth, y: y + subHeight, width: subWidth, height: subHeight },
      this.maxObjects, this.maxLevels, this.level + 1
    );
  }

  /**
   * Determine which node the object belongs to
   */
  private getIndex(bounds: Rectangle): number {
    let index = -1;
    const verticalMidpoint = this.bounds.x + (this.bounds.width / 2);
    const horizontalMidpoint = this.bounds.y + (this.bounds.height / 2);

    // Object can completely fit within the top quadrants
    const topQuadrant = bounds.y < horizontalMidpoint && 
                       bounds.y + bounds.height < horizontalMidpoint;
    
    // Object can completely fit within the bottom quadrants
    const bottomQuadrant = bounds.y > horizontalMidpoint;

    // Object can completely fit within the left quadrants
    if (bounds.x < verticalMidpoint && bounds.x + bounds.width < verticalMidpoint) {
      if (topQuadrant) {
        index = 1;
      } else if (bottomQuadrant) {
        index = 2;
      }
    }
    // Object can completely fit within the right quadrants
    else if (bounds.x > verticalMidpoint) {
      if (topQuadrant) {
        index = 0;
      } else if (bottomQuadrant) {
        index = 3;
      }
    }

    return index;
  }

  /**
   * Insert an object into the quadtree
   */
  insert(item: QuadTreeItem<T>): void {
    if (this.nodes.length > 0) {
      const index = this.getIndex(item.bounds);
      
      if (index !== -1) {
        this.nodes[index].insert(item);
        return;
      }
    }

    this.objects.push(item);

    if (this.objects.length > this.maxObjects && this.level < this.maxLevels) {
      if (this.nodes.length === 0) {
        this.split();
      }

      let i = 0;
      while (i < this.objects.length) {
        const index = this.getIndex(this.objects[i].bounds);
        
        if (index !== -1) {
          this.nodes[index].insert(this.objects.splice(i, 1)[0]);
        } else {
          i++;
        }
      }
    }
  }

  /**
   * Retrieve all objects that could collide with the given bounds
   */
  retrieve(bounds: Rectangle): QuadTreeItem<T>[] {
    const index = this.getIndex(bounds);
    let returnObjects = [...this.objects];

    if (this.nodes.length > 0) {
      if (index !== -1) {
        returnObjects = returnObjects.concat(this.nodes[index].retrieve(bounds));
      } else {
        // Object doesn't fit completely in any quadrant, check all
        for (const node of this.nodes) {
          returnObjects = returnObjects.concat(node.retrieve(bounds));
        }
      }
    }

    return returnObjects;
  }

  /**
   * Find all objects near a point within a given radius
   */
  retrieveNearPoint(point: Point, radius: number): QuadTreeItem<T>[] {
    const searchBounds: Rectangle = {
      x: point.x - radius,
      y: point.y - radius,
      width: radius * 2,
      height: radius * 2
    };

    return this.retrieve(searchBounds);
  }

  /**
   * Get total number of objects in the tree
   */
  getTotalObjects(): number {
    let total = this.objects.length;
    
    for (const node of this.nodes) {
      total += node.getTotalObjects();
    }
    
    return total;
  }

  /**
   * Check if two rectangles intersect
   */
  static intersects(rect1: Rectangle, rect2: Rectangle): boolean {
    return !(
      rect1.x > rect2.x + rect2.width ||
      rect1.x + rect1.width < rect2.x ||
      rect1.y > rect2.y + rect2.height ||
      rect1.y + rect1.height < rect2.y
    );
  }

  /**
   * Check if a point is inside a rectangle
   */
  static pointInRect(point: Point, rect: Rectangle): boolean {
    return point.x >= rect.x &&
           point.x <= rect.x + rect.width &&
           point.y >= rect.y &&
           point.y <= rect.y + rect.height;
  }

  /**
   * Get debug information about the quadtree structure
   */
  getDebugInfo(): { level: number; objects: number; subnodes: number; bounds: Rectangle } {
    return {
      level: this.level,
      objects: this.objects.length,
      subnodes: this.nodes.length,
      bounds: { ...this.bounds }
    };
  }

  /**
   * Rebuild the quadtree with new bounds
   */
  rebuild(newBounds: Rectangle, items: QuadTreeItem<T>[]): void {
    this.bounds = newBounds;
    this.clear();
    
    for (const item of items) {
      this.insert(item);
    }
  }
}