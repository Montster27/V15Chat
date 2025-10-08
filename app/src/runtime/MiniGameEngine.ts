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
  | 'logic-cracker'
  | 'memory-tile-flip'
  | 'memory-tiles'
  | 'trivia-quiz'
  | 'trivia'
  | 'spatial-cubed'
  | 'pattern-memory'
  | 'stroop-test'
  | 'trail-making'
  | 'n-back';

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

export interface PatternMemoryConfig extends BaseMiniGameConfig {
  template: 'pattern-memory';
  gridSize: { width: number; height: number };
  startingSequenceLength: number;
  maxSequenceLength: number;
  flashDuration: number; // ms per cell flash
  flashDelay: number; // ms between flashes
}

export interface StroopTestConfig extends BaseMiniGameConfig {
  template: 'stroop-test';
  duration: number; // seconds
  colorWords: string[]; // ['RED', 'BLUE', 'GREEN', 'YELLOW']
  colors: string[]; // ['#ff0000', '#0000ff', '#00ff00', '#ffff00']
  delayBetweenStimuli: number; // ms
}

export interface TrailMakingConfig extends BaseMiniGameConfig {
  template: 'trail-making';
  mode: 'A' | 'B'; // A = numbers only, B = alternating numbers/letters
  targetCount: number; // How many targets to connect
  gridSize: { width: number; height: number }; // Canvas size
  targetSize: number; // Size of each target circle
  penaltyPerError: number; // Time penalty in ms for each error
}

export interface NBackConfig extends BaseMiniGameConfig {
  template: 'n-back';
  nValue: number; // 1-back, 2-back, 3-back, etc.
  totalTrials: number; // Number of stimuli to show
  stimulusDuration: number; // ms each stimulus is shown
  interStimulusInterval: number; // ms between stimuli
  symbols: string[]; // Pool of symbols to use
  targetPercentage: number; // Percentage of trials that should be matches (0-100)
  adaptiveDifficulty: boolean; // Adjust N based on performance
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
  | SpatialCubedConfig
  | PatternMemoryConfig
  | StroopTestConfig
  | TrailMakingConfig
  | NBackConfig;

/**
 * Parameter metadata for better UI generation and validation
 */
export interface ParameterMetadata {
  key: string;
  displayName: string;
  description: string;
  type: 'number' | 'string' | 'boolean' | 'select';
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: any; label: string }>;
  defaultValue: any;
  required?: boolean;
}

/**
 * Template metadata for registration
 */
export interface TemplateMetadata {
  id: MiniGameTemplate;
  name: string;
  description: string;
  icon?: string;
  category?: string;
  parameters: ParameterMetadata[];
}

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

  /**
   * Get parameter metadata for this game type
   */
  abstract getParameterMetadata(): ParameterMetadata[];

  /**
   * Get template metadata for this game type
   */
  abstract getTemplateMetadata(): TemplateMetadata;
}

/**
 * Main engine for executing mini-games
 */
export class MiniGameEngine {
  private implementations = new Map<MiniGameTemplate, typeof MiniGameImplementation>();
  private metadata = new Map<MiniGameTemplate, TemplateMetadata>();
  private activeSession: MiniGameSession | null = null;
  private currentImplementation: MiniGameImplementation | null = null;

  constructor() {
    this.registerDefaultImplementations();
  }

  /**
   * Register a mini-game implementation with metadata
   */
  registerImplementation(template: MiniGameTemplate, implementation: typeof MiniGameImplementation): void {
    this.implementations.set(template, implementation);

    // Extract metadata from a dummy instance
    try {
      const dummyConfig = this.createDefaultConfig(template, 'dummy', 'dummy');
      const instance = new (implementation as any)(dummyConfig);
      const metadata = instance.getTemplateMetadata();
      this.metadata.set(template, metadata);
    } catch (error) {
      console.warn(`Could not extract metadata for template: ${template}`, error);
    }
  }

  /**
   * Get all registered template metadata
   */
  getTemplateMetadata(template?: MiniGameTemplate): TemplateMetadata | TemplateMetadata[] {
    if (template) {
      const meta = this.metadata.get(template);
      if (!meta) throw new Error(`No metadata found for template: ${template}`);
      return meta;
    }
    return Array.from(this.metadata.values());
  }

  /**
   * Get all registered templates with their metadata
   */
  getAvailableTemplatesWithMetadata(): Array<{ id: MiniGameTemplate; metadata: TemplateMetadata }> {
    return Array.from(this.implementations.keys()).map(id => ({
      id,
      metadata: this.metadata.get(id)!
    })).filter(item => item.metadata);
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

      case 'pattern-memory':
        return {
          ...baseConfig,
          template: 'pattern-memory',
          gridSize: { width: 3, height: 3 },
          startingSequenceLength: 2,
          maxSequenceLength: 10,
          flashDuration: 500,
          flashDelay: 200
        } as PatternMemoryConfig;

      case 'stroop-test':
        return {
          ...baseConfig,
          template: 'stroop-test',
          duration: 30,
          colorWords: ['RED', 'BLUE', 'GREEN', 'YELLOW'],
          colors: ['#ff0000', '#0000ff', '#00ff00', '#ffff00'],
          delayBetweenStimuli: 500
        } as StroopTestConfig;

      case 'trail-making':
        return {
          ...baseConfig,
          template: 'trail-making',
          mode: 'A',
          targetCount: 10,
          gridSize: { width: 600, height: 400 },
          targetSize: 40,
          penaltyPerError: 2000
        } as TrailMakingConfig;

      case 'logic-puzzle':
      case 'logic-cracker':
        return {
          ...baseConfig,
          template: 'logic-puzzle',
          solutionLength: 4,
          symbolSet: ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠'],
          maxAttempts: 10,
          feedbackStyle: 'classic',
          solution: ['🔴', '🔵', '🟢', '🟡'] // Will be regenerated
        } as LogicPuzzleConfig;

      case 'n-back':
        return {
          ...baseConfig,
          template: 'n-back',
          nValue: 2,
          totalTrials: 30,
          stimulusDuration: 500,
          interStimulusInterval: 1500,
          symbols: ['A', 'B', 'C', 'D', 'E'],
          targetPercentage: 30,
          adaptiveDifficulty: false
        } as NBackConfig;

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
      const { PatternMemoryGame } = await import('./minigames/PatternMemoryGame');
      const { StroopTestGame } = await import('./minigames/StroopTestGame');
      const { TrailMakingGame } = await import('./minigames/TrailMakingGame');
      const { LogicPuzzleGame } = await import('./minigames/LogicPuzzleGame');
      const { NBackGame } = await import('./minigames/NBackGame');

      this.registerImplementation('sequence-recall', SequenceRecallGame as any);
      this.registerImplementation('pattern-match', PatternMatchGame as any);
      this.registerImplementation('memory-tile-flip', MemoryTileFlipGame as any);
      this.registerImplementation('memory-tiles', MemoryTileFlipGame as any); // Alias
      this.registerImplementation('quick-reaction', QuickReactionGame as any);
      this.registerImplementation('sorting-challenge', SortingChallengeGame as any);
      this.registerImplementation('pattern-memory', PatternMemoryGame as any);
      this.registerImplementation('stroop-test', StroopTestGame as any);
      this.registerImplementation('trail-making', TrailMakingGame as any);
      this.registerImplementation('logic-puzzle', LogicPuzzleGame as any);
      this.registerImplementation('logic-cracker', LogicPuzzleGame as any); // Alias
      this.registerImplementation('n-back', NBackGame as any);

      console.log('🎮 All mini-game implementations registered successfully');
      console.log('📋 Registered templates:', Array.from(this.implementations.keys()));
    } catch (error) {
      console.error('Failed to register mini-game implementations:', error);
      throw error;
    }
  }
}