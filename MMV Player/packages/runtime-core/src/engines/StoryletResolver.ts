import { Storylet, Choice, Requirement } from '../types/content.js';
import { GameState } from '../types/gameState.js';
import { ConditionEvaluator } from './ConditionEvaluator.js';

export interface StoryletResolverOptions {
  debugMode?: boolean;
  allowMissingStorylets?: boolean;
}

export class StoryletResolver {
  private conditionEvaluator: ConditionEvaluator;
  private options: StoryletResolverOptions;

  constructor(options: StoryletResolverOptions = {}) {
    this.options = {
      debugMode: false,
      allowMissingStorylets: false,
      ...options,
    };
    
    this.conditionEvaluator = new ConditionEvaluator({
      debugMode: this.options.debugMode,
      strictMode: !this.options.allowMissingStorylets,
    });
  }

  /**
   * Find storylet by ID
   */
  findStorylet(storyletId: string, storylets: Storylet[]): Storylet | null {
    const storylet = storylets.find(s => s.id === storyletId);
    
    if (!storylet && this.options.debugMode) {
      console.warn(`Storylet not found: ${storyletId}`);
    }
    
    return storylet || null;
  }

  /**
   * Check if a storylet is accessible given current game state
   */
  isStoryletAccessible(storylet: Storylet, gameState: GameState): boolean {
    if (!storylet.requirements || storylet.requirements.length === 0) {
      return true;
    }

    return this.conditionEvaluator.evaluateRequirements(storylet.requirements, gameState);
  }

  /**
   * Get available choices for a storylet filtered by game state
   */
  getAvailableChoices(storylet: Storylet, gameState: GameState): Choice[] {
    return storylet.choices.filter(choice => 
      this.isChoiceAvailable(choice, gameState)
    );
  }

  /**
   * Check if a choice is available given current game state
   */
  isChoiceAvailable(choice: Choice, gameState: GameState): boolean {
    if (!choice.requirements || choice.requirements.length === 0) {
      return true;
    }

    return this.conditionEvaluator.evaluateRequirements(choice.requirements, gameState);
  }

  /**
   * Find all accessible storylets in an arc
   */
  getAccessibleStoryletsInArc(
    arcId: string, 
    storylets: Storylet[], 
    gameState: GameState
  ): Storylet[] {
    const arcStorylets = storylets.filter(s => s.arc === arcId);
    
    return arcStorylets.filter(storylet => 
      this.isStoryletAccessible(storylet, gameState)
    );
  }

  /**
   * Get storylets that are unlocked (in unlockedStorylets but not yet requirements-satisfied)
   */
  getUnlockedStorylets(storylets: Storylet[], gameState: GameState): Storylet[] {
    return storylets.filter(storylet =>
      gameState.unlockedStorylets.includes(storylet.id) ||
      this.isStoryletAccessible(storylet, gameState)
    );
  }

  /**
   * Validate storylet structure and relationships
   */
  validateStorylet(storylet: Storylet, allStorylets: Storylet[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields
    if (!storylet.id) {
      errors.push('Storylet missing required id');
    }
    if (!storylet.title) {
      warnings.push('Storylet missing title');
    }
    if (!storylet.content) {
      warnings.push('Storylet has empty content');
    }
    if (!storylet.arc) {
      errors.push('Storylet missing arc assignment');
    }

    // Validate choices
    storylet.choices.forEach((choice, index) => {
      if (!choice.id) {
        errors.push(`Choice ${index} missing id`);
      }
      if (!choice.text) {
        warnings.push(`Choice ${index} missing text`);
      }
      
      // Check target storylet exists (if not null)
      if (choice.targetStorylet && 
          choice.targetStorylet !== null &&
          !allStorylets.find(s => s.id === choice.targetStorylet)) {
        errors.push(`Choice "${choice.id}" targets non-existent storylet: ${choice.targetStorylet}`);
      }
    });

    // Check for circular references
    const visited = new Set<string>();
    const hasCircularReference = this.checkCircularReferences(
      storylet, 
      allStorylets, 
      visited
    );
    
    if (hasCircularReference) {
      warnings.push('Potential circular reference detected');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Check for circular references in storylet choices
   */
  private checkCircularReferences(
    storylet: Storylet, 
    allStorylets: Storylet[], 
    visited: Set<string>,
    depth: number = 0
  ): boolean {
    if (depth > 10) return true; // Prevent infinite recursion
    if (visited.has(storylet.id)) return true;
    
    visited.add(storylet.id);
    
    for (const choice of storylet.choices) {
      if (choice.targetStorylet) {
        const targetStorylet = allStorylets.find(s => s.id === choice.targetStorylet);
        if (targetStorylet && this.checkCircularReferences(targetStorylet, allStorylets, visited, depth + 1)) {
          return true;
        }
      }
    }
    
    visited.delete(storylet.id);
    return false;
  }

  /**
   * Get detailed analysis of a storylet's accessibility
   */
  analyzeStoryletAccess(
    storylet: Storylet, 
    gameState: GameState
  ): StoryletAccessAnalysis {
    const requirementResults = this.conditionEvaluator.evaluateRequirementsWithDetails(
      storylet.requirements || [],
      gameState
    );

    const choiceAnalysis = storylet.choices.map(choice => ({
      choice,
      available: this.isChoiceAvailable(choice, gameState),
      requirementResults: this.conditionEvaluator.evaluateRequirementsWithDetails(
        choice.requirements || [],
        gameState
      ),
    }));

    return {
      storylet,
      accessible: requirementResults.every(r => r.satisfied),
      requirementResults,
      availableChoicesCount: choiceAnalysis.filter(c => c.available).length,
      totalChoicesCount: storylet.choices.length,
      choiceAnalysis,
    };
  }
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface StoryletAccessAnalysis {
  storylet: Storylet;
  accessible: boolean;
  requirementResults: Array<{
    requirement: Requirement;
    satisfied: boolean;
    reason?: string;
  }>;
  availableChoicesCount: number;
  totalChoicesCount: number;
  choiceAnalysis: Array<{
    choice: Choice;
    available: boolean;
    requirementResults: Array<{
      requirement: Requirement;
      satisfied: boolean;
      reason?: string;
    }>;
  }>;
}