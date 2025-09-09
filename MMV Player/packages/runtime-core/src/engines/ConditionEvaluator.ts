import { GameState } from '../types/gameState.js';
import { Requirement } from '../types/content.js';

export interface ConditionEvaluatorOptions {
  strictMode?: boolean;
  debugMode?: boolean;
}

export class ConditionEvaluator {
  private options: ConditionEvaluatorOptions;

  constructor(options: ConditionEvaluatorOptions = {}) {
    this.options = {
      strictMode: false,
      debugMode: false,
      ...options,
    };
  }

  /**
   * Evaluate if all requirements are met given current game state
   */
  evaluateRequirements(requirements: Requirement[], gameState: GameState): boolean {
    if (!requirements || requirements.length === 0) {
      return true;
    }

    return requirements.every(requirement => this.evaluateRequirement(requirement, gameState));
  }

  /**
   * Evaluate a single requirement
   */
  evaluateRequirement(requirement: Requirement, gameState: GameState): boolean {
    try {
      switch (requirement.type) {
        case 'arc_completed':
          return this.checkArcCompleted(requirement.arc!, gameState);

        case 'flag_set':
          return this.checkFlagValue(requirement.flag!, requirement.value!, gameState);

        case 'clue_discovered':
          return this.checkClueDiscovered(requirement.clue!, gameState);

        case 'minigame_completed':
          return this.checkMinigameCompleted(requirement.minigame!, gameState);

        default:
          if (this.options.strictMode) {
            throw new Error(`Unknown requirement type: ${(requirement as any).type}`);
          }
          if (this.options.debugMode) {
            console.warn(`Unknown requirement type: ${(requirement as any).type}`);
          }
          return true;
      }
    } catch (error) {
      if (this.options.debugMode) {
        console.error(`Error evaluating requirement:`, requirement, error);
      }
      return this.options.strictMode ? false : true;
    }
  }

  /**
   * Check if an arc is completed
   */
  private checkArcCompleted(arcId: string, gameState: GameState): boolean {
    return gameState.completedArcs.includes(arcId);
  }

  /**
   * Check if a flag has the expected value
   */
  private checkFlagValue(flagName: string, expectedValue: boolean | string | number, gameState: GameState): boolean {
    const flagValue = gameState.flags[flagName];
    return flagValue === expectedValue;
  }

  /**
   * Check if a clue has been discovered
   */
  private checkClueDiscovered(clueId: string, gameState: GameState): boolean {
    return gameState.discoveredClues.includes(clueId);
  }

  /**
   * Check if a minigame has been completed
   */
  private checkMinigameCompleted(minigameId: string, gameState: GameState): boolean {
    return gameState.completedMinigames.includes(minigameId);
  }

  /**
   * Get detailed evaluation results for debugging
   */
  evaluateRequirementsWithDetails(
    requirements: Requirement[], 
    gameState: GameState
  ): Array<{ requirement: Requirement; satisfied: boolean; reason?: string }> {
    return requirements.map(requirement => {
      try {
        const satisfied = this.evaluateRequirement(requirement, gameState);
        return {
          requirement,
          satisfied,
          reason: satisfied ? 'Requirement satisfied' : this.getFailureReason(requirement, gameState),
        };
      } catch (error) {
        return {
          requirement,
          satisfied: false,
          reason: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    });
  }

  /**
   * Get human-readable reason for requirement failure
   */
  private getFailureReason(requirement: Requirement, gameState: GameState): string {
    switch (requirement.type) {
      case 'arc_completed':
        return `Arc "${requirement.arc}" not completed. Completed arcs: [${gameState.completedArcs.join(', ')}]`;

      case 'flag_set':
        const currentValue = gameState.flags[requirement.flag!];
        return `Flag "${requirement.flag}" is ${currentValue}, expected ${requirement.value}`;

      case 'clue_discovered':
        return `Clue "${requirement.clue}" not discovered. Discovered clues: [${gameState.discoveredClues.join(', ')}]`;

      case 'minigame_completed':
        return `Minigame "${requirement.minigame}" not completed. Completed minigames: [${gameState.completedMinigames.join(', ')}]`;

      default:
        return `Unknown requirement type: ${(requirement as any).type}`;
    }
  }
}