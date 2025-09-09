// Main exports
export { GameEngine } from './engines/GameEngine.js';
export type { GameEngineOptions, GameEngineState, GameStats } from './engines/GameEngine.js';

export { NavigationEngine } from './engines/NavigationEngine.js';
export type { 
  NavigationResult, 
  NavigationEngineOptions, 
  ValidationReport as NavigationValidationReport,
  SanityStepResult 
} from './engines/NavigationEngine.js';

export { StoryletResolver } from './engines/StoryletResolver.js';
export type { 
  StoryletResolverOptions, 
  ValidationResult, 
  StoryletAccessAnalysis 
} from './engines/StoryletResolver.js';

export { ConditionEvaluator } from './engines/ConditionEvaluator.js';
export type { ConditionEvaluatorOptions } from './engines/ConditionEvaluator.js';

export { MiniGameEngine } from './engines/MiniGameEngine.js';
export type { 
  MiniGameEngineOptions,
  MiniGameInput,
  MiniGameAttemptResult,
  MiniGameSessionResult,
  MiniGameSessionStatus
} from './engines/MiniGameEngine.js';

export { ValidationEngine } from './engines/ValidationEngine.js';
export type { 
  ValidationReport,
  ValidationError,
  ValidationWarning,
  ValidationSummary,
  ValidationEngineOptions
} from './engines/ValidationEngine.js';

// Runtime Adapter
export { RuntimeAdapter } from './adapters/RuntimeAdapter.js';
export type { 
  RuntimeAdapterOptions,
  ContentStats,
  ContentIntegrityReport
} from './adapters/RuntimeAdapter.js';

// Re-export types for convenience
export type {
  // Content types
  StoryManifest,
  Arc,
  Storylet,
  Clue,
  Minigame,
  Choice,
  Effect,
  Requirement,
  MinigameConfig,
  MinigameReward,
} from './types/content.js';

export type {
  // Game state types
  GameState,
  GameFlags,
  ContentBundle,
  GameEngineState as EngineState,
} from './types/gameState.js';