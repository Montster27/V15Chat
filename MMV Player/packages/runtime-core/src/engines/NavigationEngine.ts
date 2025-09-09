import { Storylet, Choice, Effect } from '../types/content.js';
import { GameState, ContentBundle } from '../types/gameState.js';
import { StoryletResolver } from './StoryletResolver.js';

export interface NavigationResult {
  success: boolean;
  newStorylet: Storylet | null;
  appliedEffects: Effect[];
  errors: string[];
  warnings: string[];
}

export interface NavigationEngineOptions {
  debugMode?: boolean;
  allowInvalidNavigation?: boolean;
  trackHistory?: boolean;
}

export class NavigationEngine {
  private storyletResolver: StoryletResolver;
  private options: NavigationEngineOptions;

  constructor(options: NavigationEngineOptions = {}) {
    this.options = {
      debugMode: false,
      allowInvalidNavigation: false,
      trackHistory: true,
      ...options,
    };

    this.storyletResolver = new StoryletResolver({
      debugMode: this.options.debugMode,
      allowMissingStorylets: this.options.allowInvalidNavigation,
    });
  }

  /**
   * Navigate to a storylet by making a choice
   */
  navigateByChoice(
    choice: Choice,
    currentStorylet: Storylet,
    contentBundle: ContentBundle,
    gameState: GameState
  ): NavigationResult {
    const result: NavigationResult = {
      success: false,
      newStorylet: null,
      appliedEffects: [],
      errors: [],
      warnings: [],
    };

    try {
      // Validate choice is available
      if (!this.storyletResolver.isChoiceAvailable(choice, gameState)) {
        result.errors.push(`Choice "${choice.id}" is not available`);
        return result;
      }

      // Handle null target (story end)
      if (choice.targetStorylet === null) {
        result.success = true;
        result.newStorylet = null;
        if (this.options.debugMode) {
          console.log('Navigation reached story end');
        }
        return result;
      }

      // Find target storylet
      const targetStorylet = this.storyletResolver.findStorylet(
        choice.targetStorylet!,
        contentBundle.storylets
      );

      if (!targetStorylet) {
        result.errors.push(`Target storylet not found: ${choice.targetStorylet}`);
        return result;
      }

      // Check if target storylet is accessible
      if (!this.storyletResolver.isStoryletAccessible(targetStorylet, gameState)) {
        result.errors.push(`Target storylet "${choice.targetStorylet}" is not accessible`);
        return result;
      }

      // Apply current storylet effects
      result.appliedEffects = [...currentStorylet.effects];

      result.success = true;
      result.newStorylet = targetStorylet;

      if (this.options.debugMode) {
        console.log(`Navigation successful: ${currentStorylet.id} -> ${targetStorylet.id}`);
      }

    } catch (error) {
      result.errors.push(`Navigation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Navigate directly to a storylet by ID
   */
  navigateToStorylet(
    storyletId: string,
    contentBundle: ContentBundle,
    gameState: GameState
  ): NavigationResult {
    const result: NavigationResult = {
      success: false,
      newStorylet: null,
      appliedEffects: [],
      errors: [],
      warnings: [],
    };

    try {
      const storylet = this.storyletResolver.findStorylet(storyletId, contentBundle.storylets);
      
      if (!storylet) {
        result.errors.push(`Storylet not found: ${storyletId}`);
        return result;
      }

      if (!this.storyletResolver.isStoryletAccessible(storylet, gameState)) {
        result.errors.push(`Storylet "${storyletId}" is not accessible`);
        return result;
      }

      result.success = true;
      result.newStorylet = storylet;
      result.appliedEffects = [...storylet.effects];

      if (this.options.debugMode) {
        console.log(`Direct navigation to storylet: ${storyletId}`);
      }

    } catch (error) {
      result.errors.push(`Direct navigation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Get the entry point storylet for starting a new game
   */
  getEntryStorylet(contentBundle: ContentBundle): NavigationResult {
    const result: NavigationResult = {
      success: false,
      newStorylet: null,
      appliedEffects: [],
      errors: [],
      warnings: [],
    };

    try {
      // Find entry arc
      const entryArc = contentBundle.arcs.find(arc => arc.id === contentBundle.manifest.entryArc);
      
      if (!entryArc) {
        result.errors.push(`Entry arc not found: ${contentBundle.manifest.entryArc}`);
        return result;
      }

      // Get initial storylet from entry arc
      const entryStorylet = this.storyletResolver.findStorylet(
        entryArc.initialStorylet,
        contentBundle.storylets
      );

      if (!entryStorylet) {
        result.errors.push(`Entry storylet not found: ${entryArc.initialStorylet}`);
        return result;
      }

      result.success = true;
      result.newStorylet = entryStorylet;

      if (this.options.debugMode) {
        console.log(`Entry storylet loaded: ${entryStorylet.id}`);
      }

    } catch (error) {
      result.errors.push(`Entry storylet error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Find next available storylets from current position
   */
  getNextAvailableStorylets(
    currentStorylet: Storylet,
    contentBundle: ContentBundle,
    gameState: GameState
  ): Storylet[] {
    const availableChoices = this.storyletResolver.getAvailableChoices(currentStorylet, gameState);
    const nextStorylets: Storylet[] = [];

    for (const choice of availableChoices) {
      if (choice.targetStorylet) {
        const targetStorylet = this.storyletResolver.findStorylet(
          choice.targetStorylet,
          contentBundle.storylets
        );
        
        if (targetStorylet && 
            this.storyletResolver.isStoryletAccessible(targetStorylet, gameState)) {
          nextStorylets.push(targetStorylet);
        }
      }
    }

    return nextStorylets;
  }

  /**
   * Find all reachable storylets from current position (breadth-first search)
   */
  getReachableStorylets(
    startingStorylet: Storylet,
    contentBundle: ContentBundle,
    gameState: GameState,
    maxDepth: number = 10
  ): Map<string, { storylet: Storylet; depth: number }> {
    const reachable = new Map<string, { storylet: Storylet; depth: number }>();
    const queue: Array<{ storylet: Storylet; depth: number }> = [
      { storylet: startingStorylet, depth: 0 }
    ];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const { storylet, depth } = queue.shift()!;
      
      if (visited.has(storylet.id) || depth > maxDepth) {
        continue;
      }

      visited.add(storylet.id);
      reachable.set(storylet.id, { storylet, depth });

      // Add next storylets to queue
      const nextStorylets = this.getNextAvailableStorylets(storylet, contentBundle, gameState);
      for (const nextStorylet of nextStorylets) {
        if (!visited.has(nextStorylet.id)) {
          queue.push({ storylet: nextStorylet, depth: depth + 1 });
        }
      }
    }

    return reachable;
  }

  /**
   * Validate navigation paths in content bundle
   */
  validateNavigationPaths(contentBundle: ContentBundle): ValidationReport {
    const report: ValidationReport = {
      errors: [],
      warnings: [],
      deadEndStorylets: [],
      unreachableStorylets: [],
      circularPaths: [],
    };

    try {
      // Find all storylets
      const allStorylets = contentBundle.storylets;
      const storyletIds = new Set(allStorylets.map(s => s.id));

      // Check for dead ends and broken references
      for (const storylet of allStorylets) {
        let hasValidChoice = false;
        
        for (const choice of storylet.choices) {
          if (choice.targetStorylet === null) {
            hasValidChoice = true; // Valid end point
          } else if (choice.targetStorylet && storyletIds.has(choice.targetStorylet)) {
            hasValidChoice = true;
          } else if (choice.targetStorylet) {
            report.errors.push(`Storylet "${storylet.id}" has choice targeting non-existent storylet: ${choice.targetStorylet}`);
          }
        }

        if (!hasValidChoice && storylet.choices.length > 0) {
          report.deadEndStorylets.push(storylet.id);
        }
      }

      // Check reachability from entry point
      const entryResult = this.getEntryStorylet(contentBundle);
      if (entryResult.success && entryResult.newStorylet) {
        const emptyGameState: GameState = {
          currentStorylet: null,
          currentArc: null,
          completedArcs: [],
          discoveredClues: [],
          flags: {},
          completedMinigames: [],
          unlockedStorylets: [],
          history: [],
          saveTimestamp: new Date().toISOString(),
        };

        const reachable = this.getReachableStorylets(
          entryResult.newStorylet,
          contentBundle,
          emptyGameState,
          20
        );

        for (const storylet of allStorylets) {
          if (!reachable.has(storylet.id)) {
            report.unreachableStorylets.push(storylet.id);
          }
        }
      }

    } catch (error) {
      report.errors.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return report;
  }

  /**
   * Perform a single step navigation for testing
   */
  performSanityStep(contentBundle: ContentBundle): SanityStepResult {
    const result: SanityStepResult = {
      success: false,
      entryStorylet: null,
      availableChoices: [],
      navigationAttempt: null,
      errors: [],
      warnings: [],
    };

    try {
      // Get entry storylet
      const entryResult = this.getEntryStorylet(contentBundle);
      if (!entryResult.success || !entryResult.newStorylet) {
        result.errors.push(...entryResult.errors);
        return result;
      }

      result.entryStorylet = entryResult.newStorylet;

      // Create minimal game state for testing
      const testGameState: GameState = {
        currentStorylet: entryResult.newStorylet.id,
        currentArc: entryResult.newStorylet.arc,
        completedArcs: [],
        discoveredClues: [],
        flags: {},
        completedMinigames: [],
        unlockedStorylets: [],
        history: [],
        saveTimestamp: new Date().toISOString(),
      };

      // Get available choices
      result.availableChoices = this.storyletResolver.getAvailableChoices(
        entryResult.newStorylet,
        testGameState
      );

      // Try to navigate using first choice (if available)
      if (result.availableChoices.length > 0) {
        const firstChoice = result.availableChoices[0];
        const navResult = this.navigateByChoice(
          firstChoice,
          entryResult.newStorylet,
          contentBundle,
          testGameState
        );

        result.navigationAttempt = {
          choice: firstChoice,
          result: navResult,
        };

        if (!navResult.success) {
          result.errors.push(...navResult.errors);
        }
      } else {
        result.warnings.push('No available choices found in entry storylet');
      }

      result.success = result.errors.length === 0;

    } catch (error) {
      result.errors.push(`Sanity step error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }
}

export interface ValidationReport {
  errors: string[];
  warnings: string[];
  deadEndStorylets: string[];
  unreachableStorylets: string[];
  circularPaths: string[];
}

export interface SanityStepResult {
  success: boolean;
  entryStorylet: Storylet | null;
  availableChoices: Choice[];
  navigationAttempt: {
    choice: Choice;
    result: NavigationResult;
  } | null;
  errors: string[];
  warnings: string[];
}