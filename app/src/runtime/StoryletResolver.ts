import { db } from '../db/dexie';
import type { Storylet, Arc, Choice } from '../types';

export interface StoryletLookupResult {
  storylet: Storylet | null;
  arc?: Arc;
  cached: boolean;
  loadTime: number;
}

export interface StoryletValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  storylet: Storylet;
}

export interface ChoiceValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  choice: Choice;
  targetExists: boolean;
  targetAccessible?: boolean;
}

export interface ArcTopology {
  arcId: string;
  storylets: Storylet[];
  entryPoints: Storylet[];
  exitPoints: Storylet[];
  orphans: Storylet[]; // No incoming choices
  deadEnds: Storylet[]; // No outgoing choices (except exit points)
  loops: string[][]; // Arrays of storylet IDs forming loops
}

export class StoryletResolver {
  private storyletCache = new Map<string, { storylet: Storylet; timestamp: number }>();
  private arcCache = new Map<string, { arc: Arc; timestamp: number }>();
  private topologyCache = new Map<string, { topology: ArcTopology; timestamp: number }>();
  private cacheTimeout = 5 * 60 * 1000; // 5 minutes
  private maxCacheSize = 200;

  /**
   * Get storylet by ID with caching
   */
  async getStoryletById(storyletId: string): Promise<Storylet | null> {
    // Check cache first
    const cached = this.storyletCache.get(storyletId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.storylet;
    }

    // Fetch from database
    const storylet = await db.storylets.get(storyletId);
    
    if (storylet) {
      // Cache the result
      this.cacheStorylet(storylet);
    }

    return storylet || null;
  }

  /**
   * Get storylet with detailed lookup information
   */
  async lookupStorylet(storyletId: string): Promise<StoryletLookupResult> {
    const startTime = Date.now();
    
    // Check cache
    const cached = this.storyletCache.get(storyletId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      const arc = await this.getArcById(cached.storylet.arcId);
      return {
        storylet: cached.storylet,
        arc: arc || undefined,
        cached: true,
        loadTime: Date.now() - startTime
      };
    }

    // Fetch from database
    const storylet = await db.storylets.get(storyletId);
    let arc: Arc | null = null;
    
    if (storylet) {
      this.cacheStorylet(storylet);
      arc = await this.getArcById(storylet.arcId);
    }

    return {
      storylet: storylet || null,
      arc: arc || undefined,
      cached: false,
      loadTime: Date.now() - startTime
    };
  }

  /**
   * Get all storylets in an arc
   */
  async getStoryletsInArc(arcId: string): Promise<Storylet[]> {
    const storylets = await db.storylets.where('arcId').equals(arcId).toArray();
    
    // Cache all storylets
    storylets.forEach(storylet => this.cacheStorylet(storylet));
    
    return storylets;
  }

  /**
   * Get arc by ID with caching
   */
  async getArcById(arcId: string): Promise<Arc | null> {
    // Check cache
    const cached = this.arcCache.get(arcId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.arc;
    }

    // Fetch from database
    const arc = await db.arcs.get(arcId);
    
    if (arc) {
      // Cache the result
      this.cacheArc(arc);
    }

    return arc || null;
  }

  /**
   * Find storylets by title (partial match)
   */
  async findStoryletsByTitle(titleQuery: string, arcId?: string): Promise<Storylet[]> {
    const query = titleQuery.toLowerCase();
    
    let storylets: Storylet[];
    if (arcId) {
      storylets = await this.getStoryletsInArc(arcId);
    } else {
      storylets = await db.storylets.toArray();
    }

    return storylets.filter(storylet => 
      storylet.title.toLowerCase().includes(query)
    );
  }

  /**
   * Validate a storylet and its choices
   */
  async validateStorylet(storylet: Storylet): Promise<StoryletValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic validation
    if (!storylet.id) {
      errors.push('Storylet missing ID');
    }

    if (!storylet.title || storylet.title.trim() === '') {
      warnings.push('Storylet has empty title');
    }

    if (!storylet.text || storylet.text.trim() === '') {
      warnings.push('Storylet has empty text');
    }

    if (!storylet.arcId) {
      errors.push('Storylet missing arc ID');
    }

    // Validate arc exists
    if (storylet.arcId) {
      const arc = await this.getArcById(storylet.arcId);
      if (!arc) {
        errors.push(`Storylet references non-existent arc: ${storylet.arcId}`);
      }
    }

    // Validate choices
    const choiceIds = new Set<string>();
    for (const choice of storylet.choices) {
      // Check for duplicate choice IDs
      if (choiceIds.has(choice.id)) {
        errors.push(`Duplicate choice ID: ${choice.id}`);
      }
      choiceIds.add(choice.id);

      // Validate choice
      const choiceValidation = await this.validateChoice(choice, storylet.arcId);
      errors.push(...choiceValidation.errors);
      warnings.push(...choiceValidation.warnings);
    }

    // Check for clue references
    if (storylet.clueIds) {
      for (const clueId of storylet.clueIds) {
        const clue = await db.clues.get(clueId);
        if (!clue) {
          warnings.push(`Storylet references non-existent clue: ${clueId}`);
        }
      }
    }

    // Check mini-game reference
    if (storylet.miniGameRef) {
      const miniGame = await db.minigames.get(storylet.miniGameRef);
      if (!miniGame) {
        warnings.push(`Storylet references non-existent mini-game: ${storylet.miniGameRef}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      storylet
    };
  }

  /**
   * Validate a choice
   */
  async validateChoice(choice: Choice, arcId: string): Promise<ChoiceValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic validation
    if (!choice.id) {
      errors.push('Choice missing ID');
    }

    if (!choice.text || choice.text.trim() === '') {
      warnings.push('Choice has empty text');
    }

    if (!choice.kind) {
      errors.push('Choice missing kind');
    }

    let targetExists = true;
    let targetAccessible: boolean | undefined;

    // Validate choice-specific requirements
    switch (choice.kind) {
      case 'Link':
      case 'Create':
        if (!choice.toId) {
          errors.push(`${choice.kind} choice missing target ID`);
          targetExists = false;
        } else {
          const target = await this.getStoryletById(choice.toId);
          if (!target) {
            errors.push(`${choice.kind} choice references non-existent storylet: ${choice.toId}`);
            targetExists = false;
          } else if (target.arcId !== arcId) {
            warnings.push(`${choice.kind} choice references storylet in different arc: ${target.arcId}`);
          }
        }
        break;

      case 'Effect':
        if (!choice.effect || Object.keys(choice.effect).length === 0) {
          warnings.push('Effect choice has no effects defined');
        }
        break;

      case 'Clue':
        if (!choice.clueId) {
          errors.push('Clue choice missing clue ID');
        } else {
          const clue = await db.clues.get(choice.clueId);
          if (!clue) {
            errors.push(`Clue choice references non-existent clue: ${choice.clueId}`);
          }
        }
        break;

      case 'ArcJump':
        if (!choice.targetArcId) {
          errors.push('ArcJump choice missing target arc ID');
        } else {
          const targetArc = await this.getArcById(choice.targetArcId);
          if (!targetArc) {
            errors.push(`ArcJump choice references non-existent arc: ${choice.targetArcId}`);
          } else {
            // Check if target arc has entry points
            const targetStorylets = await this.getStoryletsInArc(choice.targetArcId);
            const entryPoint = targetStorylets.find(s => s.start) || targetStorylets[0];
            if (!entryPoint) {
              errors.push(`ArcJump target arc has no entry point: ${choice.targetArcId}`);
            }
          }
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      choice,
      targetExists,
      targetAccessible
    };
  }

  /**
   * Analyze arc topology for validation and visualization
   */
  async analyzeArcTopology(arcId: string): Promise<ArcTopology> {
    // Check cache
    const cached = this.topologyCache.get(arcId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.topology;
    }

    const storylets = await this.getStoryletsInArc(arcId);
    
    // Find entry points (marked as start or referenced by arc exit points)
    const entryPoints = storylets.filter(s => s.start);
    
    // Find exit points (marked as end or referenced by arc exitStoryletIds)
    const arc = await this.getArcById(arcId);
    const exitStoryletIds = new Set(arc?.exitStoryletIds || []);
    const exitPoints = storylets.filter(s => s.end || exitStoryletIds.has(s.id));
    
    // Find all storylets referenced by choices
    const referencedStorylets = new Set<string>();
    storylets.forEach(storylet => {
      storylet.choices.forEach(choice => {
        if ((choice.kind === 'Link' || choice.kind === 'Create') && choice.toId) {
          referencedStorylets.add(choice.toId);
        }
      });
    });

    // Find orphans (no incoming choices and not entry points)
    const orphans = storylets.filter(storylet => 
      !referencedStorylets.has(storylet.id) && !storylet.start
    );

    // Find dead ends (no outgoing choices and not exit points)
    const deadEnds = storylets.filter(storylet => 
      storylet.choices.filter(choice => choice.kind === 'Link' || choice.kind === 'Create').length === 0 &&
      !storylet.end &&
      !exitStoryletIds.has(storylet.id)
    );

    // Basic loop detection (cycles in the choice graph)
    const loops = this.findLoops(storylets);

    const topology: ArcTopology = {
      arcId,
      storylets,
      entryPoints,
      exitPoints,
      orphans,
      deadEnds,
      loops
    };

    // Cache the result
    this.cacheTopology(arcId, topology);

    return topology;
  }

  /**
   * Get reachable storylets from a starting point
   */
  async getReachableStorylets(startStoryletId: string, maxDepth: number = 20): Promise<string[]> {
    const visited = new Set<string>();
    const queue = [{ id: startStoryletId, depth: 0 }];

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      
      if (visited.has(id) || depth > maxDepth) continue;
      visited.add(id);

      const storylet = await this.getStoryletById(id);
      if (!storylet) continue;

      // Add all linked storylets to queue
      for (const choice of storylet.choices) {
        if ((choice.kind === 'Link' || choice.kind === 'Create') && choice.toId) {
          if (!visited.has(choice.toId)) {
            queue.push({ id: choice.toId, depth: depth + 1 });
          }
        }
      }
    }

    return Array.from(visited);
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.storyletCache.clear();
    this.arcCache.clear();
    this.topologyCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      storylets: {
        size: this.storyletCache.size,
        maxSize: this.maxCacheSize,
        timeout: this.cacheTimeout
      },
      arcs: {
        size: this.arcCache.size,
        maxSize: this.maxCacheSize,
        timeout: this.cacheTimeout
      },
      topology: {
        size: this.topologyCache.size,
        maxSize: this.maxCacheSize,
        timeout: this.cacheTimeout
      }
    };
  }

  /**
   * Preload storylets for an arc into cache
   */
  async preloadArc(arcId: string): Promise<void> {
    const storylets = await this.getStoryletsInArc(arcId);
    const arc = await this.getArcById(arcId);
    
    // These are automatically cached by the get methods
    console.log(`Preloaded ${storylets.length} storylets for arc ${arcId}`);
  }

  private cacheStorylet(storylet: Storylet): void {
    // Remove oldest entries if cache is too large
    if (this.storyletCache.size >= this.maxCacheSize) {
      const oldestKey = this.storyletCache.keys().next().value;
      if (oldestKey) {
        this.storyletCache.delete(oldestKey);
      }
    }

    this.storyletCache.set(storylet.id, {
      storylet,
      timestamp: Date.now()
    });
  }

  private cacheArc(arc: Arc): void {
    if (this.arcCache.size >= this.maxCacheSize) {
      const oldestKey = this.arcCache.keys().next().value;
      if (oldestKey) {
        this.arcCache.delete(oldestKey);
      }
    }

    this.arcCache.set(arc.id, {
      arc,
      timestamp: Date.now()
    });
  }

  private cacheTopology(arcId: string, topology: ArcTopology): void {
    if (this.topologyCache.size >= this.maxCacheSize) {
      const oldestKey = this.topologyCache.keys().next().value;
      if (oldestKey) {
        this.topologyCache.delete(oldestKey);
      }
    }

    this.topologyCache.set(arcId, {
      topology,
      timestamp: Date.now()
    });
  }

  /**
   * Simple loop detection using DFS
   */
  private findLoops(storylets: Storylet[]): string[][] {
    const loops: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const storyletMap = new Map(storylets.map(s => [s.id, s]));

    const dfs = (storyletId: string, path: string[]): void => {
      if (recursionStack.has(storyletId)) {
        // Found a cycle
        const cycleStart = path.indexOf(storyletId);
        if (cycleStart !== -1) {
          loops.push(path.slice(cycleStart));
        }
        return;
      }

      if (visited.has(storyletId)) {
        return;
      }

      visited.add(storyletId);
      recursionStack.add(storyletId);

      const storylet = storyletMap.get(storyletId);
      if (storylet) {
        for (const choice of storylet.choices) {
          if ((choice.kind === 'Link' || choice.kind === 'Create') && choice.toId) {
            dfs(choice.toId, [...path, storyletId]);
          }
        }
      }

      recursionStack.delete(storyletId);
    };

    // Start DFS from all storylets to catch disconnected loops
    for (const storylet of storylets) {
      if (!visited.has(storylet.id)) {
        dfs(storylet.id, []);
      }
    }

    return loops;
  }
}