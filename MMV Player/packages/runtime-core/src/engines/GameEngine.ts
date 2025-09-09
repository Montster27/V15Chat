import { GameState, ContentBundle } from '../types/gameState.js';
import { Effect, Storylet, Choice } from '../types/content.js';
import { NavigationEngine, NavigationResult } from './NavigationEngine.js';
import { ConditionEvaluator } from './ConditionEvaluator.js';
import { MiniGameEngine } from './MiniGameEngine.js';
import { ValidationEngine } from './ValidationEngine.js';
import { RuntimeAdapter } from '../adapters/RuntimeAdapter.js';

export interface GameEngineOptions {
  debugMode?: boolean;
  autoSave?: boolean;
  strictMode?: boolean;
  trackHistory?: boolean;
  profileId?: number;
  autosaveSlot?: number;
}

export interface GameEngineState {
  gameState: GameState;
  currentStorylet: Storylet | null;
  availableChoices: Choice[];
  isValid: boolean;
  errors: string[];
}

export class GameEngine {
  private navigationEngine: NavigationEngine;
  private conditionEvaluator: ConditionEvaluator;
  private miniGameEngine: MiniGameEngine;
  private validationEngine: ValidationEngine;
  private runtimeAdapter: RuntimeAdapter;
  
  private gameState: GameState;
  private options: GameEngineOptions;
  private contentBundle: ContentBundle | null = null;

  constructor(options: GameEngineOptions = {}) {
    this.options = {
      debugMode: false,
      autoSave: false,
      strictMode: false,
      trackHistory: true,
      autosaveSlot: 0,
      ...options,
    };

    // Initialize engines
    this.navigationEngine = new NavigationEngine({
      debugMode: this.options.debugMode,
      allowInvalidNavigation: !this.options.strictMode,
      trackHistory: this.options.trackHistory,
    });

    this.conditionEvaluator = new ConditionEvaluator({
      debugMode: this.options.debugMode,
      strictMode: this.options.strictMode,
    });

    this.miniGameEngine = new MiniGameEngine({
      debugMode: this.options.debugMode,
    });

    this.validationEngine = new ValidationEngine({
      debugMode: this.options.debugMode,
      strict: this.options.strictMode,
    });

    this.runtimeAdapter = new RuntimeAdapter({
      debugMode: this.options.debugMode,
      cacheResults: true,
    });

    // Initialize empty game state
    this.gameState = this.createEmptyGameState();

    if (this.options.debugMode) {
      console.log('GameEngine initialized with options:', this.options);
    }
  }

  /**
   * Initialize the game engine with content bundle
   */
  initialize(contentBundle: ContentBundle): { success: boolean; errors: string[] } {
    const result = { success: false, errors: [] as string[] };

    try {
      // Validate content bundle first
      const validation = this.validationEngine.quickValidate(contentBundle);
      if (!validation.isValid) {
        result.errors = validation.criticalErrors;
        return result;
      }

      // Initialize runtime adapter
      this.runtimeAdapter.initialize(contentBundle);
      
      // Store content bundle for autosave functionality
      this.contentBundle = contentBundle;

      // Set up initial game state
      const entryResult = this.navigationEngine.getEntryStorylet(contentBundle);
      if (!entryResult.success || !entryResult.newStorylet) {
        result.errors = [`Failed to find entry storylet: ${entryResult.errors.join(', ')}`];
        return result;
      }

      // Initialize game state with entry storylet
      this.gameState = {
        ...this.createEmptyGameState(),
        currentStorylet: entryResult.newStorylet.id,
        currentArc: entryResult.newStorylet.arc,
        history: [entryResult.newStorylet.id],
      };

      // Apply entry storylet effects
      this.applyEffects(entryResult.appliedEffects);

      result.success = true;

      if (this.options.debugMode) {
        console.log('GameEngine initialized with entry storylet:', entryResult.newStorylet.id);
      }

    } catch (error) {
      result.errors = [`Initialization error: ${error instanceof Error ? error.message : 'Unknown error'}`];
    }

    return result;
  }

  /**
   * Get current game engine state
   */
  getCurrentState(): GameEngineState {
    const currentStorylet = this.runtimeAdapter.getStorylet(this.gameState.currentStorylet || '');
    const availableChoices = currentStorylet 
      ? this.getAvailableChoices(currentStorylet)
      : [];

    return {
      gameState: { ...this.gameState },
      currentStorylet,
      availableChoices,
      isValid: true,
      errors: [],
    };
  }

  /**
   * Make a choice and advance the game state
   */
  makeChoice(choiceId: string): NavigationResult {
    const currentStorylet = this.runtimeAdapter.getStorylet(this.gameState.currentStorylet || '');
    if (!currentStorylet) {
      return {
        success: false,
        newStorylet: null,
        appliedEffects: [],
        errors: ['No current storylet'],
        warnings: [],
      };
    }

    const choice = currentStorylet.choices.find(c => c.id === choiceId);
    if (!choice) {
      return {
        success: false,
        newStorylet: null,
        appliedEffects: [],
        errors: [`Choice not found: ${choiceId}`],
        warnings: [],
      };
    }

    const contentBundle = this.runtimeAdapter.getContentBundle();
    if (!contentBundle) {
      return {
        success: false,
        newStorylet: null,
        appliedEffects: [],
        errors: ['No content bundle available'],
        warnings: [],
      };
    }

    const result = this.navigationEngine.navigateByChoice(
      choice,
      currentStorylet,
      contentBundle,
      this.gameState
    );

    if (result.success) {
      // Update game state
      if (result.newStorylet) {
        this.gameState.currentStorylet = result.newStorylet.id;
        this.gameState.currentArc = result.newStorylet.arc;
        
        if (this.options.trackHistory) {
          this.gameState.history = [...this.gameState.history, result.newStorylet.id];
        }

        // Apply storylet effects
        this.applyEffects(result.newStorylet.effects);
      } else {
        // Story ended
        this.gameState.currentStorylet = null;
        this.gameState.currentArc = null;
      }

      // Apply choice effects
      this.applyEffects(result.appliedEffects);

      // Update timestamp
      this.gameState.saveTimestamp = new Date().toISOString();

      // Autosave would be handled by the parent application

      if (this.options.debugMode) {
        console.log('Choice made successfully:', {
          choice: choiceId,
          newStorylet: result.newStorylet?.id,
          effects: result.appliedEffects.length,
        });
      }
    }

    return result;
  }

  /**
   * Navigate directly to a storylet
   */
  navigateToStorylet(storyletId: string): NavigationResult {
    const contentBundle = this.runtimeAdapter.getContentBundle();
    if (!contentBundle) {
      return {
        success: false,
        newStorylet: null,
        appliedEffects: [],
        errors: ['No content bundle available'],
        warnings: [],
      };
    }

    const result = this.navigationEngine.navigateToStorylet(
      storyletId,
      contentBundle,
      this.gameState
    );

    if (result.success && result.newStorylet) {
      this.gameState.currentStorylet = result.newStorylet.id;
      this.gameState.currentArc = result.newStorylet.arc;
      
      if (this.options.trackHistory) {
        this.gameState.history = [...this.gameState.history, result.newStorylet.id];
      }

      this.applyEffects(result.appliedEffects);
      this.gameState.saveTimestamp = new Date().toISOString();

      // Autosave would be handled by the parent application
    }

    return result;
  }

  /**
   * Get available choices for current storylet
   */
  getAvailableChoices(storylet?: Storylet): Choice[] {
    const currentStorylet = storylet || this.runtimeAdapter.getStorylet(this.gameState.currentStorylet || '');
    if (!currentStorylet) return [];

    return currentStorylet.choices.filter(choice =>
      this.conditionEvaluator.evaluateRequirements(choice.requirements || [], this.gameState)
    );
  }

  /**
   * Apply effects to game state
   */
  applyEffects(effects: Effect[]): void {
    for (const effect of effects) {
      switch (effect.type) {
        case 'add_clue':
          if (effect.clue && !this.gameState.discoveredClues.includes(effect.clue)) {
            this.gameState.discoveredClues = [...this.gameState.discoveredClues, effect.clue];
          }
          break;

        case 'set_flag':
          if (effect.flag !== undefined && effect.value !== undefined) {
            this.gameState.flags = {
              ...this.gameState.flags,
              [effect.flag]: effect.value,
            };
          }
          break;

        case 'complete_arc':
          if (effect.arc && !this.gameState.completedArcs.includes(effect.arc)) {
            this.gameState.completedArcs = [...this.gameState.completedArcs, effect.arc];
          }
          break;

        case 'unlock_storylet':
          if (effect.storylet && !this.gameState.unlockedStorylets.includes(effect.storylet)) {
            this.gameState.unlockedStorylets = [...this.gameState.unlockedStorylets, effect.storylet];
          }
          break;

        default:
          if (this.options.debugMode) {
            console.warn('Unknown effect type:', effect);
          }
          break;
      }
    }

    if (this.options.debugMode && effects.length > 0) {
      console.log('Applied effects:', effects);
    }
  }

  /**
   * Save game state
   */
  saveGame(key: string = 'default'): boolean {
    try {
      const saveData = {
        ...this.gameState,
        saveTimestamp: new Date().toISOString(),
      };

      localStorage.setItem(`mmv-game-save-${key}`, JSON.stringify(saveData));
      
      if (this.options.debugMode) {
        console.log(`Game saved to key: ${key}`);
      }
      
      return true;
    } catch (error) {
      if (this.options.debugMode) {
        console.error('Failed to save game:', error);
      }
      return false;
    }
  }

  /**
   * Load game state
   */
  loadGame(key: string = 'default'): boolean {
    try {
      const saveData = localStorage.getItem(`mmv-game-save-${key}`);
      if (!saveData) return false;

      const parsedState = JSON.parse(saveData);
      
      // Validate loaded state structure
      if (this.isValidGameState(parsedState)) {
        this.gameState = parsedState;
        
        if (this.options.debugMode) {
          console.log(`Game loaded from key: ${key}`);
        }
        
        return true;
      } else {
        if (this.options.debugMode) {
          console.error('Invalid save data structure');
        }
        return false;
      }
    } catch (error) {
      if (this.options.debugMode) {
        console.error('Failed to load game:', error);
      }
      return false;
    }
  }

  /**
   * Reset game to initial state
   */
  resetGame(): { success: boolean; errors: string[] } {
    const contentBundle = this.runtimeAdapter.getContentBundle();
    if (!contentBundle) {
      return { success: false, errors: ['No content bundle available'] };
    }

    return this.initialize(contentBundle);
  }

  /**
   * Get game statistics
   */
  getGameStats(): GameStats {
    const currentStorylet = this.runtimeAdapter.getStorylet(this.gameState.currentStorylet || '');
    const contentStats = this.runtimeAdapter.getContentStats();

    return {
      currentStorylet: currentStorylet?.id || null,
      currentArc: this.gameState.currentArc,
      completedArcs: this.gameState.completedArcs.length,
      totalArcs: contentStats.totalArcs,
      discoveredClues: this.gameState.discoveredClues.length,
      totalClues: contentStats.totalClues,
      completedMinigames: this.gameState.completedMinigames.length,
      totalMinigames: contentStats.totalMinigames,
      flags: Object.keys(this.gameState.flags).length,
      historyLength: this.gameState.history.length,
      progressPercentage: this.calculateProgressPercentage(),
    };
  }

  /**
   * Get runtime adapter for direct access to content
   */
  getRuntimeAdapter(): RuntimeAdapter {
    return this.runtimeAdapter;
  }

  /**
   * Get specific engines for advanced usage
   */
  getEngines() {
    return {
      navigation: this.navigationEngine,
      condition: this.conditionEvaluator,
      minigame: this.miniGameEngine,
      validation: this.validationEngine,
    };
  }

  // Private helper methods
  private createEmptyGameState(): GameState {
    return {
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
  }

  private isValidGameState(state: any): state is GameState {
    return (
      typeof state === 'object' &&
      state !== null &&
      Array.isArray(state.completedArcs) &&
      Array.isArray(state.discoveredClues) &&
      typeof state.flags === 'object' &&
      Array.isArray(state.completedMinigames) &&
      Array.isArray(state.unlockedStorylets) &&
      Array.isArray(state.history)
    );
  }

  private calculateProgressPercentage(): number {
    const contentStats = this.runtimeAdapter.getContentStats();
    if (contentStats.totalStorylets === 0) return 0;

    const visitedStorylets = new Set(this.gameState.history).size;
    return Math.round((visitedStorylets / contentStats.totalStorylets) * 100);
  }


}

export interface GameStats {
  currentStorylet: string | null;
  currentArc: string | null;
  completedArcs: number;
  totalArcs: number;
  discoveredClues: number;
  totalClues: number;
  completedMinigames: number;
  totalMinigames: number;
  flags: number;
  historyLength: number;
  progressPercentage: number;
}