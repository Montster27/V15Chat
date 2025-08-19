import { GameEngine } from './GameEngine';
import { StoryletResolver } from './StoryletResolver';
import { ValidationEngine } from './ValidationEngine';
import type { MiniGameConfig, MiniGameSession } from './MiniGameEngine';
import type { ValidationReport, ValidationIssue } from './ValidationEngine';
import type { Storylet, Choice, Arc } from '../types';
import { db } from '../db/dexie';

export interface NavigationOptions {
  validateConditions?: boolean;
  recordHistory?: boolean;
  applyEffects?: boolean;
  grantClues?: boolean;
}

export interface NavigationResult {
  success: boolean;
  fromStorylet?: Storylet;
  toStorylet?: Storylet;
  choice?: Choice;
  conditionsBlocked?: string[];
  effectsApplied?: Record<string, any>;
  cluesGranted?: string[];
  miniGameTriggered?: string;
  miniGameSession?: MiniGameSession;
  arcChanged?: {
    fromArcId: string;
    toArcId: string;
  };
  error?: string;
  warnings?: string[];
}

export interface NavigationPath {
  storylets: Storylet[];
  choices: Choice[];
  totalDistance: number;
  conditionsRequired: string[];
  effectsApplied: Record<string, any>;
}

export interface BreadcrumbTrail {
  storyletId: string;
  storyletTitle: string;
  choiceText?: string;
  timestamp: number;
  arcId: string;
}

export class NavigationEngine {
  private gameEngine: GameEngine;
  public resolver: StoryletResolver;
  private validationEngine: ValidationEngine;
  private breadcrumbs: BreadcrumbTrail[] = [];
  private maxBreadcrumbs = 50;

  constructor(gameEngine: GameEngine) {
    this.gameEngine = gameEngine;
    this.resolver = new StoryletResolver();
    this.validationEngine = new ValidationEngine(this.resolver);
  }

  /**
   * Navigate directly to a storylet by ID
   */
  async navigateToStorylet(
    storyletId: string, 
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    const opts = {
      validateConditions: true,
      recordHistory: true,
      applyEffects: true,
      grantClues: true,
      ...options
    };

    try {
      // Get current storylet for breadcrumb
      const currentStorylet = await this.gameEngine.getCurrentStorylet();
      
      // Resolve target storylet
      const targetStorylet = await this.resolver.getStoryletById(storyletId);
      if (!targetStorylet) {
        return {
          success: false,
          error: `Storylet not found: ${storyletId}`
        };
      }

      // Use GameEngine for the actual navigation
      const gameResult = await this.gameEngine.navigateToStorylet(storyletId);
      
      const result: NavigationResult = {
        success: gameResult.success,
        fromStorylet: currentStorylet || undefined,
        toStorylet: gameResult.storylet,
        error: gameResult.error
      };

      if (!gameResult.success) {
        if (gameResult.blockedBy) {
          result.conditionsBlocked = [gameResult.blockedBy];
        }
        return result;
      }

      // Record breadcrumb if successful
      if (opts.recordHistory && targetStorylet) {
        this.addBreadcrumb({
          storyletId: targetStorylet.id,
          storyletTitle: targetStorylet.title,
          timestamp: Date.now(),
          arcId: targetStorylet.arcId
        });
      }

      // Check for effects applied
      if (targetStorylet.effects) {
        result.effectsApplied = targetStorylet.effects;
      }

      // Check for clues granted
      if (targetStorylet.clueIds && targetStorylet.clueIds.length > 0) {
        result.cluesGranted = targetStorylet.clueIds;
      }

      // Check for mini-game
      if (targetStorylet.miniGameRef) {
        result.miniGameTriggered = targetStorylet.miniGameRef;
      }

      return result;

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Navigation failed'
      };
    }
  }

  /**
   * Make a choice and navigate to the result
   */
  async makeChoice(
    choice: Choice, 
    fromStoryletId: string,
    options: NavigationOptions = {}
  ): Promise<NavigationResult> {
    try {
      const fromStorylet = await this.resolver.getStoryletById(fromStoryletId);
      if (!fromStorylet) {
        return {
          success: false,
          error: `Source storylet not found: ${fromStoryletId}`
        };
      }

      // Validate choice belongs to storylet
      const validChoice = fromStorylet.choices.find(c => c.id === choice.id);
      if (!validChoice) {
        return {
          success: false,
          error: `Choice ${choice.id} not found in storylet ${fromStoryletId}`
        };
      }

      // Use GameEngine for choice processing
      const gameResult = await this.gameEngine.makeChoice(choice, fromStoryletId);
      
      const result: NavigationResult = {
        success: gameResult.success,
        fromStorylet,
        choice: validChoice,
        error: gameResult.error
      };

      if (!gameResult.success) {
        return result;
      }

      // Add choice-specific information
      if (gameResult.effectsApplied) {
        result.effectsApplied = gameResult.effectsApplied;
      }

      if (gameResult.cluesAcquired) {
        result.cluesGranted = gameResult.cluesAcquired;
      }

      if (gameResult.miniGameTriggered) {
        result.miniGameTriggered = gameResult.miniGameTriggered;
      }

      if (gameResult.nextStorylet) {
        result.toStorylet = gameResult.nextStorylet;
        
        // Check if we changed arcs
        if (fromStorylet.arcId !== gameResult.nextStorylet.arcId) {
          result.arcChanged = {
            fromArcId: fromStorylet.arcId,
            toArcId: gameResult.nextStorylet.arcId
          };
        }

        // Record breadcrumb
        if (options.recordHistory !== false) {
          this.addBreadcrumb({
            storyletId: gameResult.nextStorylet.id,
            storyletTitle: gameResult.nextStorylet.title,
            choiceText: choice.text,
            timestamp: Date.now(),
            arcId: gameResult.nextStorylet.arcId
          });
        }
      }

      return result;

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Choice processing failed'
      };
    }
  }

  /**
   * Find the shortest path between two storylets
   */
  async findPath(
    fromStoryletId: string,
    toStoryletId: string,
    maxDepth: number = 10
  ): Promise<NavigationPath | null> {
    if (fromStoryletId === toStoryletId) {
      const storylet = await this.resolver.getStoryletById(fromStoryletId);
      return storylet ? {
        storylets: [storylet],
        choices: [],
        totalDistance: 0,
        conditionsRequired: [],
        effectsApplied: {}
      } : null;
    }

    // BFS to find shortest path
    const queue: {
      storyletId: string;
      path: string[];
      choicePath: Choice[];
      distance: number;
      conditions: string[];
      effects: Record<string, any>;
    }[] = [{
      storyletId: fromStoryletId,
      path: [fromStoryletId],
      choicePath: [],
      distance: 0,
      conditions: [],
      effects: {}
    }];

    const visited = new Set<string>();
    visited.add(fromStoryletId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      
      if (current.distance >= maxDepth) continue;

      const storylet = await this.resolver.getStoryletById(current.storyletId);
      if (!storylet) continue;

      for (const choice of storylet.choices) {
        let targetId: string | null = null;

        switch (choice.kind) {
          case 'Link':
          case 'Create':
            targetId = choice.toId;
            break;
          case 'ArcJump':
            if (choice.targetArcId) {
              // Find the start storylet of target arc
              const targetArc = await db.arcs.get(choice.targetArcId);
              if (targetArc) {
                const storylets = await db.storylets.where('arcId').equals(choice.targetArcId).toArray();
                const startStorylet = storylets.find(s => s.start) || storylets[0];
                targetId = startStorylet?.id || null;
              }
            }
            break;
          // Effect and Clue choices don't navigate
        }

        if (!targetId || visited.has(targetId)) continue;

        const newPath = [...current.path, targetId];
        const newChoicePath = [...current.choicePath, choice];
        const newConditions = [...current.conditions];
        const newEffects = { ...current.effects };

        // Add storylet conditions if any
        const targetStorylet = await this.resolver.getStoryletById(targetId);
        if (targetStorylet?.conditions) {
          newConditions.push(typeof targetStorylet.conditions === 'string' 
            ? targetStorylet.conditions 
            : JSON.stringify(targetStorylet.conditions));
        }

        // Add choice effects
        if (choice.effect) {
          Object.entries(choice.effect).forEach(([key, value]) => {
            if (typeof value === 'number') {
              newEffects[key] = (newEffects[key] || 0) + value;
            }
          });
        }

        // Add storylet effects
        if (targetStorylet?.effects) {
          Object.entries(targetStorylet.effects).forEach(([key, value]) => {
            if (typeof value === 'number') {
              newEffects[key] = (newEffects[key] || 0) + value;
            }
          });
        }

        if (targetId === toStoryletId) {
          // Found the target! Build the path
          const pathStorylets = await Promise.all(
            newPath.map(id => this.resolver.getStoryletById(id))
          );

          return {
            storylets: pathStorylets.filter(s => s !== null) as Storylet[],
            choices: newChoicePath,
            totalDistance: current.distance + 1,
            conditionsRequired: [...new Set(newConditions)],
            effectsApplied: newEffects
          };
        }

        visited.add(targetId);
        queue.push({
          storyletId: targetId,
          path: newPath,
          choicePath: newChoicePath,
          distance: current.distance + 1,
          conditions: newConditions,
          effects: newEffects
        });
      }
    }

    return null; // No path found
  }

  /**
   * Get all possible next storylets from current position
   */
  async getPossibleDestinations(storyletId?: string): Promise<{
    storylet: Storylet;
    choice: Choice;
    accessible: boolean;
    blockedBy?: string;
  }[]> {
    const currentStoryletId = storyletId || this.gameEngine.getCurrentSession()?.currentStoryletId;
    if (!currentStoryletId) {
      return [];
    }

    const storylet = await this.resolver.getStoryletById(currentStoryletId);
    if (!storylet) {
      return [];
    }

    const destinations: {
      storylet: Storylet;
      choice: Choice;
      accessible: boolean;
      blockedBy?: string;
    }[] = [];

    for (const choice of storylet.choices) {
      let targetStoryletId: string | null = null;

      switch (choice.kind) {
        case 'Link':
        case 'Create':
          targetStoryletId = choice.toId;
          break;
        case 'ArcJump':
          if (choice.targetArcId) {
            const storylets = await db.storylets.where('arcId').equals(choice.targetArcId).toArray();
            const startStorylet = storylets.find(s => s.start) || storylets[0];
            targetStoryletId = startStorylet?.id || null;
          }
          break;
        // Effect and Clue choices don't navigate to new storylets
      }

      if (targetStoryletId) {
        const targetStorylet = await this.resolver.getStoryletById(targetStoryletId);
        if (targetStorylet) {
          let accessible = true;
          let blockedBy: string | undefined;

          // Check if target is accessible
          if (targetStorylet.conditions) {
            const conditionString = typeof targetStorylet.conditions === 'string' 
              ? targetStorylet.conditions 
              : JSON.stringify(targetStorylet.conditions);
            
            const conditionResult = this.gameEngine.evaluateConditions(targetStorylet.conditions);
            if (!conditionResult) {
              accessible = false;
              blockedBy = conditionString;
            }
          }

          destinations.push({
            storylet: targetStorylet,
            choice,
            accessible,
            blockedBy
          });
        }
      }
    }

    return destinations;
  }

  /**
   * Check if a specific storylet is accessible from current position
   */
  async canReach(storyletId: string, maxSteps: number = 5): Promise<boolean> {
    const currentStoryletId = this.gameEngine.getCurrentSession()?.currentStoryletId;
    if (!currentStoryletId) {
      return false;
    }

    if (currentStoryletId === storyletId) {
      return true;
    }

    const path = await this.findPath(currentStoryletId, storyletId, maxSteps);
    return path !== null;
  }

  /**
   * Get breadcrumb trail of recent navigation
   */
  getBreadcrumbs(): readonly BreadcrumbTrail[] {
    return [...this.breadcrumbs];
  }

  /**
   * Navigate back to a previous storylet in breadcrumb trail
   */
  async navigateBack(steps: number = 1): Promise<NavigationResult> {
    if (steps <= 0 || steps > this.breadcrumbs.length) {
      return {
        success: false,
        error: `Cannot go back ${steps} steps. Only ${this.breadcrumbs.length} breadcrumbs available.`
      };
    }

    const targetIndex = this.breadcrumbs.length - steps - 1;
    if (targetIndex < 0) {
      return {
        success: false,
        error: 'Cannot navigate before the beginning of breadcrumb trail'
      };
    }

    const targetBreadcrumb = this.breadcrumbs[targetIndex];
    
    // Remove breadcrumbs after the target
    this.breadcrumbs = this.breadcrumbs.slice(0, targetIndex + 1);

    return await this.navigateToStorylet(targetBreadcrumb.storyletId, {
      recordHistory: false // Don't create new breadcrumb for back navigation
    });
  }

  /**
   * Clear navigation history
   */
  clearBreadcrumbs(): void {
    this.breadcrumbs = [];
  }

  /**
   * Get navigation statistics for current session
   */
  getNavigationStats() {
    const session = this.gameEngine.getCurrentSession();
    const playerState = this.gameEngine.getPlayerState().getState();
    
    const arcVisits = new Map<string, number>();
    this.breadcrumbs.forEach(crumb => {
      arcVisits.set(crumb.arcId, (arcVisits.get(crumb.arcId) || 0) + 1);
    });

    return {
      totalStoryletVisits: this.breadcrumbs.length,
      uniqueStoryletsVisited: playerState.visitedStoryletIds.size,
      arcsVisited: arcVisits.size,
      arcVisitCounts: Object.fromEntries(arcVisits),
      currentArcId: session?.arcId,
      currentStoryletId: session?.currentStoryletId,
      sessionDuration: session ? Date.now() - session.startTime : 0,
      averageTimePerStorylet: this.breadcrumbs.length > 0 
        ? (session ? Date.now() - session.startTime : 0) / this.breadcrumbs.length 
        : 0
    };
  }

  private addBreadcrumb(breadcrumb: BreadcrumbTrail): void {
    this.breadcrumbs.push(breadcrumb);
    
    // Keep only the most recent breadcrumbs
    if (this.breadcrumbs.length > this.maxBreadcrumbs) {
      this.breadcrumbs = this.breadcrumbs.slice(-this.maxBreadcrumbs);
    }
  }

  /**
   * Reset navigation engine state
   */
  reset(): void {
    this.breadcrumbs = [];
  }

  /**
   * Export navigation state for persistence
   */
  exportState() {
    return {
      breadcrumbs: [...this.breadcrumbs],
      timestamp: Date.now()
    };
  }

  /**
   * Import navigation state from persistence
   */
  importState(state: { breadcrumbs: BreadcrumbTrail[]; timestamp: number }): void {
    this.breadcrumbs = [...(state.breadcrumbs || [])];
    
    // Limit imported breadcrumbs
    if (this.breadcrumbs.length > this.maxBreadcrumbs) {
      this.breadcrumbs = this.breadcrumbs.slice(-this.maxBreadcrumbs);
    }
  }

  /**
   * Start an enhanced mini-game using MiniGameEngine
   */
  async startEnhancedMiniGame(config: MiniGameConfig): Promise<NavigationResult> {
    try {
      const session = await this.gameEngine.startEnhancedMiniGame(config);
      
      return {
        success: true,
        miniGameSession: session,
        miniGameTriggered: config.id
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to start mini-game'
      };
    }
  }

  /**
   * Process a mini-game action
   */
  processMiniGameAction(action: any): MiniGameSession | null {
    return this.gameEngine.processMiniGameAction(action);
  }

  /**
   * Complete the active mini-game session
   */
  async completeMiniGameSession(success?: boolean): Promise<NavigationResult> {
    try {
      const result = await this.gameEngine.completeMiniGameSession(success);
      
      return {
        success: result.success,
        error: result.error
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to complete mini-game'
      };
    }
  }

  /**
   * Get the active mini-game session
   */
  getActiveMiniGameSession(): MiniGameSession | undefined {
    return this.gameEngine.getActiveMiniGameSession();
  }

  /**
   * Create a default mini-game configuration for a storylet
   */
  createMiniGameForStorylet(
    storyletId: string, 
    template: string,
    title: string
  ): MiniGameConfig | null {
    try {
      const miniGameEngine = this.gameEngine.getMiniGameEngine();
      return miniGameEngine.createDefaultConfig(
        template as any,
        `${storyletId}_${template}`,
        title
      );
    } catch (error) {
      console.error('Failed to create mini-game config:', error);
      return null;
    }
  }

  /**
   * Get available mini-game templates
   */
  getAvailableMiniGameTemplates(): string[] {
    const miniGameEngine = this.gameEngine.getMiniGameEngine();
    return miniGameEngine.getAvailableTemplates();
  }

  /**
   * Validate the current arc
   */
  async validateCurrentArc(): Promise<ValidationReport | null> {
    const session = this.gameEngine.getCurrentSession();
    if (!session || !session.arcId) {
      return null;
    }

    return await this.validationEngine.validateArc(session.arcId);
  }

  /**
   * Validate a specific arc
   */
  async validateArc(arcId: string): Promise<ValidationReport> {
    return await this.validationEngine.validateArc(arcId);
  }

  /**
   * Validate specific storylets
   */
  async validateStorylets(storyletIds: string[]): Promise<ValidationReport> {
    return await this.validationEngine.validateStorylets(storyletIds);
  }

  /**
   * Validate the entire project
   */
  async validateProject(): Promise<ValidationReport> {
    return await this.validationEngine.validateProject();
  }

  /**
   * Get the validation engine instance
   */
  getValidationEngine(): ValidationEngine {
    return this.validationEngine;
  }

  /**
   * Analyze arc topology for structural issues
   */
  async analyzeArcTopology(arcId: string) {
    return await this.validationEngine.analyzeArcTopology(arcId);
  }

  /**
   * Quick validation check for navigation safety
   * Returns issues that might affect current navigation
   */
  async getNavigationIssues(): Promise<ValidationIssue[]> {
    const session = this.gameEngine.getCurrentSession();
    if (!session || !session.arcId || !session.currentStoryletId) {
      return [];
    }

    const report = await this.validateStorylets([session.currentStoryletId]);
    return report.results.flatMap(r => r.issues).filter(issue => 
      issue.severity === 'error' || 
      (issue.severity === 'warning' && issue.category === 'accessibility')
    );
  }
}