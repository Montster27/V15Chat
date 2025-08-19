import type { Storylet } from '../types';

/**
 * Base configuration interface that all mini-games extend
 */
export interface BaseMiniGameConfig {
  id: string;
  title: string;
  description: string;
  template: MiniGameTemplate;
  timeLimit?: number; // seconds
  assets?: {
    images?: string[];
    sounds?: string[];
  };
}

/**
 * All available mini-game templates
 */
export type MiniGameTemplate = 
  | 'sequence-recall'
  | 'pattern-match' 
  | 'sorting-challenge'
  | 'spot-difference'
  | 'quick-reaction'
  | 'logic-puzzle'
  | 'memory-tile-flip'
  | 'trivia-quiz'
  | 'spatial-cubed';

/**
 * Result of a mini-game session
 */
export interface MiniGameResult {
  success: boolean;
  score: number;
  timeElapsed: number;
  details: Record<string, any>;
  error?: string;
}

/**
 * Runtime state during mini-game execution
 */
export interface MiniGameSession {
  id: string;
  configId: string;
  template: MiniGameTemplate;
  startTime: number;
  state: 'playing' | 'completed' | 'failed' | 'timeout';
  currentData: any; // Template-specific game state
  result?: MiniGameResult;
}

/**
 * Template-specific configurations
 */
export interface SequenceRecallConfig extends BaseMiniGameConfig {
  template: 'sequence-recall';
  sequenceLength: number;
  displaySpeed: number; // ms per element
  inputWindow: number; // ms
  allowedMistakes: number;
  elements: Array<{ id: string; color: string; shape?: string; sound?: string; }>;
}

export interface PatternMatchConfig extends BaseMiniGameConfig {
  template: 'pattern-match';
  gridSize: { width: number; height: number };
  patternSize: number;
  highlightDuration: number; // ms
  symbols: string[];
}

export interface SortingChallengeConfig extends BaseMiniGameConfig {
  template: 'sorting-challenge';
  items: Array<{ id: string; label: string; category: string; }>;
  categories: Array<{ id: string; label: string; color?: string; }>;
  timePerItem?: number; // ms
  shufflePenalty: number; // ms penalty for wrong placement
}

export interface SpotDifferenceConfig extends BaseMiniGameConfig {
  template: 'spot-difference';
  imageA: string;
  imageB: string;
  differences: Array<{ x: number; y: number; radius: number; }>;
  falseClickPenalty: number; // ms penalty
}

export interface QuickReactionConfig extends BaseMiniGameConfig {
  template: 'quick-reaction';
  repetitions: number;
  delayRange: { min: number; max: number }; // ms
  timeWindow: number; // ms to respond
  passThreshold: number; // ms average reaction time to pass
}

export interface LogicPuzzleConfig extends BaseMiniGameConfig {
  template: 'logic-puzzle';
  solutionLength: number;
  symbolSet: string[];
  maxAttempts: number;
  feedbackStyle: 'classic' | 'custom';
  solution: string[];
}

export interface MemoryTileFlipConfig extends BaseMiniGameConfig {
  template: 'memory-tile-flip';
  gridSize: { width: number; height: number };
  symbols: string[];
  mismatchPenalty: number; // ms penalty
}

export interface TriviaQuizConfig extends BaseMiniGameConfig {
  template: 'trivia-quiz';
  questions: Array<{
    id: string;
    question: string;
    type: 'multiple-choice' | 'true-false';
    options?: string[];
    correctAnswer: string | number;
    timePerQuestion?: number;
  }>;
  pointsPerCorrect: number;
  penaltyPerWrong: number;
}

export interface SpatialCubedConfig extends BaseMiniGameConfig {
  template: 'spatial-cubed';
  gridSize: { width: number; height: number };
  targetPattern: Array<Array<{
    color: 'red' | 'white' | 'diagonal-ne' | 'diagonal-nw';
  }>>;
  cubeTypes: Array<{
    faces: Array<{
      color: 'red' | 'white' | 'diagonal-ne' | 'diagonal-nw';
    }>;
  }>;
}

/**
 * Union type of all possible mini-game configurations
 */
export type MiniGameConfig = 
  | SequenceRecallConfig
  | PatternMatchConfig
  | SortingChallengeConfig
  | SpotDifferenceConfig
  | QuickReactionConfig
  | LogicPuzzleConfig
  | MemoryTileFlipConfig
  | TriviaQuizConfig
  | SpatialCubedConfig;

/**
 * Abstract base class for mini-game implementations
 */
export abstract class MiniGameImplementation<T extends BaseMiniGameConfig = BaseMiniGameConfig> {
  protected config: T;
  
  constructor(config: T) {
    this.config = config;
  }

  /**
   * Initialize the mini-game and return initial state
   */
  abstract initialize(): any;

  /**
   * Process a player action and return updated state
   */
  abstract processAction(currentState: any, action: any): any;

  /**
   * Check if the game should end and return result
   */
  abstract checkCompletion(currentState: any): MiniGameResult | null;

  /**
   * Validate the configuration is complete and valid
   */
  abstract validateConfig(): { valid: boolean; errors: string[]; };

  /**
   * Get default scoring for this mini-game type
   */
  abstract getDefaultScore(result: MiniGameResult): number;
}

/**
 * Main engine for executing mini-games
 */
export class MiniGameEngine {
  private implementations = new Map<MiniGameTemplate, typeof MiniGameImplementation>();
  private activeSession: MiniGameSession | null = null;
  private currentImplementation: MiniGameImplementation | null = null;

  constructor() {
    this.registerDefaultImplementations();
  }

  /**
   * Register a mini-game implementation
   */
  registerImplementation(template: MiniGameTemplate, implementation: typeof MiniGameImplementation): void {
    this.implementations.set(template, implementation);
  }

  /**
   * Start a new mini-game session
   */
  async startMiniGame(config: MiniGameConfig): Promise<MiniGameSession> {
    // Validate configuration
    const ImplementationClass = this.implementations.get(config.template);
    if (!ImplementationClass) {
      throw new Error(`No implementation found for template: ${config.template}`);
    }

    const implementation = new (ImplementationClass as any)(config);
    const validation = implementation.validateConfig();
    
    if (!validation.valid) {
      throw new Error(`Invalid configuration: ${validation.errors.join(', ')}`);
    }

    // Create session
    const session: MiniGameSession = {
      id: `minigame_${Date.now()}`,
      configId: config.id,
      template: config.template,
      startTime: Date.now(),
      state: 'playing',
      currentData: implementation.initialize()
    };

    this.activeSession = session;
    this.currentImplementation = implementation;

    return session;
  }

  /**
   * Process a player action in the active mini-game
   */
  processAction(action: any): MiniGameSession | null {
    if (!this.activeSession || !this.currentImplementation) {
      return null;
    }

    if (this.activeSession.state !== 'playing') {
      return this.activeSession;
    }

    // Process the action
    this.activeSession.currentData = this.currentImplementation.processAction(
      this.activeSession.currentData, 
      action
    );

    // Check for completion
    const result = this.currentImplementation.checkCompletion(this.activeSession.currentData);
    
    if (result) {
      this.activeSession.result = {
        ...result,
        timeElapsed: Date.now() - this.activeSession.startTime
      };
      this.activeSession.state = result.success ? 'completed' : 'failed';
    }

    return this.activeSession;
  }

  /**
   * Force complete the active mini-game (for timeout or quit)
   */
  forceComplete(success: boolean): MiniGameSession | null {
    if (!this.activeSession || !this.currentImplementation) {
      return null;
    }

    if (this.activeSession.state === 'playing') {
      this.activeSession.result = {
        success,
        score: 0,
        timeElapsed: Date.now() - this.activeSession.startTime,
        details: { forced: true }
      };
      this.activeSession.state = success ? 'completed' : 'timeout';
    }

    return this.activeSession;
  }

  /**
   * Get the current active session
   */
  getActiveSession(): MiniGameSession | null {
    return this.activeSession;
  }

  /**
   * Clear the active session
   */
  clearSession(): void {
    this.activeSession = null;
    this.currentImplementation = null;
  }

  /**
   * Get available templates
   */
  getAvailableTemplates(): MiniGameTemplate[] {
    return Array.from(this.implementations.keys());
  }

  /**
   * Create a default configuration for a template
   */
  createDefaultConfig(template: MiniGameTemplate, id: string, title: string): MiniGameConfig {
    const baseConfig = {
      id,
      title,
      description: `Default ${template} mini-game`,
      template,
      timeLimit: 60
    };

    switch (template) {
      case 'sequence-recall':
        return {
          ...baseConfig,
          template: 'sequence-recall',
          sequenceLength: 4,
          displaySpeed: 800,
          inputWindow: 3000,
          allowedMistakes: 0,
          elements: [
            { id: 'red', color: '#ff4444' },
            { id: 'blue', color: '#4444ff' },
            { id: 'green', color: '#44ff44' },
            { id: 'yellow', color: '#ffff44' }
          ]
        } as SequenceRecallConfig;

      case 'pattern-match':
        return {
          ...baseConfig,
          template: 'pattern-match',
          gridSize: { width: 4, height: 4 },
          patternSize: 4,
          highlightDuration: 2000,
          symbols: ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠']
        } as PatternMatchConfig;

      case 'sorting-challenge':
        return {
          ...baseConfig,
          template: 'sorting-challenge',
          items: [
            { id: 'apple', label: '🍎', category: 'fruit' },
            { id: 'carrot', label: '🥕', category: 'vegetable' },
            { id: 'banana', label: '🍌', category: 'fruit' },
            { id: 'broccoli', label: '🥦', category: 'vegetable' }
          ],
          categories: [
            { id: 'fruit', label: 'Fruits', color: '#ff6b6b' },
            { id: 'vegetable', label: 'Vegetables', color: '#4ecdc4' }
          ],
          shufflePenalty: 2000
        } as SortingChallengeConfig;

      // Add other default configurations as needed...
      
      default:
        throw new Error(`No default configuration available for template: ${template}`);
    }
  }

  private registerDefaultImplementations(): void {
    // Import and register all implementations
    try {
      // Note: In a real implementation, these would be dynamic imports
      // For now, we'll register the implementations when they're available
      console.log('🎮 MiniGameEngine initialized - implementations will be registered dynamically');
    } catch (error) {
      console.warn('Failed to register some mini-game implementations:', error);
    }
  }

  /**
   * Register all available implementations
   */
  async registerAllImplementations(): Promise<void> {
    try {
      // Dynamic imports to avoid circular dependencies
      const { SequenceRecallGame } = await import('./minigames/SequenceRecallGame');
      const { PatternMatchGame } = await import('./minigames/PatternMatchGame');
      const { MemoryTileFlipGame } = await import('./minigames/MemoryTileFlipGame');
      const { QuickReactionGame } = await import('./minigames/QuickReactionGame');
      const { SortingChallengeGame } = await import('./minigames/SortingChallengeGame');

      this.registerImplementation('sequence-recall', SequenceRecallGame as any);
      this.registerImplementation('pattern-match', PatternMatchGame as any);
      this.registerImplementation('memory-tile-flip', MemoryTileFlipGame as any);
      this.registerImplementation('quick-reaction', QuickReactionGame as any);
      this.registerImplementation('sorting-challenge', SortingChallengeGame as any);

      console.log('🎮 All mini-game implementations registered successfully');
    } catch (error) {
      console.error('Failed to register mini-game implementations:', error);
      throw error;
    }
  }
}