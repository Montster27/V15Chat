import { Minigame, MinigameReward } from '../types/content.js';
import { GameState } from '../types/gameState.js';

export interface MiniGameSessionResult {
  success: boolean;
  score?: number;
  timeUsed: number;
  attemptsUsed: number;
  rewards: MinigameReward[];
  errors: string[];
}

export interface MiniGameEngineOptions {
  debugMode?: boolean;
  allowMultipleAttempts?: boolean;
}

export class MiniGameEngine {
  private options: MiniGameEngineOptions;
  private activeSessions: Map<string, MiniGameSession> = new Map();

  constructor(options: MiniGameEngineOptions = {}) {
    this.options = {
      debugMode: false,
      allowMultipleAttempts: true,
      ...options,
    };
  }

  /**
   * Start a minigame session
   */
  startSession(minigame: Minigame, gameState: GameState, sessionId?: string): string {
    const id = sessionId || this.generateSessionId();
    
    const session: MiniGameSession = {
      id,
      minigame,
      gameState,
      startTime: Date.now(),
      attempts: 0,
      completed: false,
      score: 0,
    };

    this.activeSessions.set(id, session);

    if (this.options.debugMode) {
      console.log(`Started minigame session: ${minigame.name} (${id})`);
    }

    return id;
  }

  /**
   * Process minigame input/attempt
   */
  processAttempt(
    sessionId: string, 
    input: MiniGameInput
  ): MiniGameAttemptResult {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return {
        success: false,
        error: `Session not found: ${sessionId}`,
        canRetry: false,
      };
    }

    if (session.completed) {
      return {
        success: false,
        error: 'Session already completed',
        canRetry: false,
      };
    }

    session.attempts++;
    const timeElapsed = Date.now() - session.startTime;

    // Check time limit
    if (session.minigame.timeLimit > 0 && timeElapsed > session.minigame.timeLimit * 1000) {
      session.completed = true;
      return {
        success: false,
        error: 'Time limit exceeded',
        canRetry: false,
        timeUsed: timeElapsed,
        attemptsUsed: session.attempts,
      };
    }

    // Process attempt based on minigame type
    const attemptResult = this.evaluateAttempt(session.minigame, input);
    session.score = attemptResult.score || 0;

    // Check if attempt succeeded
    if (attemptResult.success) {
      session.completed = true;
      return {
        success: true,
        score: session.score,
        timeUsed: timeElapsed,
        attemptsUsed: session.attempts,
        canRetry: false,
      };
    }

    // Check if can retry
    const canRetry = (this.options.allowMultipleAttempts === true) && 
                     (session.minigame.maxAttempts === null || 
                      session.attempts < session.minigame.maxAttempts);

    if (!canRetry) {
      session.completed = true;
    }

    return {
      success: false,
      error: attemptResult.error || 'Attempt failed',
      canRetry,
      score: session.score,
      timeUsed: timeElapsed,
      attemptsUsed: session.attempts,
    };
  }

  /**
   * Complete and finalize a minigame session
   */
  completeSession(sessionId: string): MiniGameSessionResult {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return {
        success: false,
        timeUsed: 0,
        attemptsUsed: 0,
        rewards: [],
        errors: [`Session not found: ${sessionId}`],
      };
    }

    const timeUsed = Date.now() - session.startTime;
    const wasSuccessful = session.completed && session.score > 0;

    // Get appropriate rewards
    const rewards = wasSuccessful 
      ? session.minigame.rewards.success 
      : session.minigame.rewards.failure;

    // Clean up session
    this.activeSessions.delete(sessionId);

    if (this.options.debugMode) {
      console.log(`Completed minigame session: ${session.minigame.name} (${sessionId})`);
    }

    return {
      success: wasSuccessful,
      score: session.score,
      timeUsed,
      attemptsUsed: session.attempts,
      rewards,
      errors: [],
    };
  }

  /**
   * Get session status
   */
  getSessionStatus(sessionId: string): MiniGameSessionStatus | null {
    const session = this.activeSessions.get(sessionId);
    if (!session) return null;

    const timeElapsed = Date.now() - session.startTime;
    const timeRemaining = session.minigame.timeLimit > 0 
      ? Math.max(0, (session.minigame.timeLimit * 1000) - timeElapsed)
      : -1;

    const attemptsRemaining = session.minigame.maxAttempts 
      ? Math.max(0, session.minigame.maxAttempts - session.attempts)
      : -1;

    return {
      sessionId,
      minigameName: session.minigame.name,
      completed: session.completed,
      score: session.score,
      attempts: session.attempts,
      attemptsRemaining,
      timeElapsed,
      timeRemaining,
    };
  }

  /**
   * Validate if a player can start a minigame
   */
  canStartMinigame(minigame: Minigame, gameState: GameState): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check if already completed and shouldn't be repeated
    if (gameState.completedMinigames.includes(minigame.id)) {
      warnings.push('Minigame already completed');
    }

    // Check difficulty appropriateness (placeholder - could be based on player stats)
    if (minigame.difficulty === 'hard' && gameState.completedMinigames.length < 2) {
      warnings.push('High difficulty minigame - consider completing easier ones first');
    }

    // Check if related storylets are accessible
    const hasRelatedStoryletAccess = minigame.relatedStorylets.length === 0 || 
      minigame.relatedStorylets.some(storyletId => 
        gameState.history.includes(storyletId) || 
        gameState.currentStorylet === storyletId
      );

    if (!hasRelatedStoryletAccess) {
      errors.push('No access to related storylets');
    }

    return {
      canStart: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Evaluate a minigame attempt based on type and configuration
   */
  private evaluateAttempt(minigame: Minigame, input: MiniGameInput): AttemptEvaluation {
    switch (minigame.type) {
      case 'puzzle':
        return this.evaluatePuzzleAttempt(minigame, input);
      
      case 'navigation':
        return this.evaluateNavigationAttempt(minigame, input);
      
      case 'action':
        return this.evaluateActionAttempt(minigame, input);
      
      default:
        return {
          success: false,
          error: `Unknown minigame type: ${minigame.type}`,
        };
    }
  }

  private evaluatePuzzleAttempt(minigame: Minigame, input: MiniGameInput): AttemptEvaluation {
    if (minigame.config.puzzleType === 'pattern-match') {
      const correctPattern = minigame.config.correctPattern || [];
      const playerPattern = input.pattern || [];

      const isCorrect = correctPattern.length === playerPattern.length &&
        correctPattern.every((symbol, index) => symbol === playerPattern[index]);

      return {
        success: isCorrect,
        score: isCorrect ? 100 : 0,
        error: isCorrect ? undefined : 'Pattern does not match',
      };
    }

    return {
      success: false,
      error: 'Unknown puzzle type',
    };
  }

  private evaluateNavigationAttempt(minigame: Minigame, input: MiniGameInput): AttemptEvaluation {
    // Simplified navigation evaluation
    const goalPosition = minigame.config.goalPosition || [0, 0];
    const playerPosition = input.position || [0, 0];

    const distance = Math.abs(goalPosition[0] - playerPosition[0]) + 
                    Math.abs(goalPosition[1] - playerPosition[1]);

    const success = distance === 0;
    const score = success ? 100 : Math.max(0, 100 - (distance * 10));

    return {
      success,
      score,
      error: success ? undefined : `Distance from goal: ${distance}`,
    };
  }

  private evaluateActionAttempt(_minigame: Minigame, input: MiniGameInput): AttemptEvaluation {
    // Simplified action evaluation - could be extended based on specific action types
    // _minigame parameter reserved for future minigame-specific evaluation logic
    const success = input.action === 'complete';
    
    return {
      success,
      score: success ? 100 : 0,
      error: success ? undefined : 'Action not completed',
    };
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions(): number {
    let cleaned = 0;
    const now = Date.now();
    
    for (const [sessionId, session] of this.activeSessions) {
      const sessionAge = now - session.startTime;
      const maxAge = (session.minigame.timeLimit + 300) * 1000; // 5 minutes grace period
      
      if (sessionAge > maxAge) {
        this.activeSessions.delete(sessionId);
        cleaned++;
        
        if (this.options.debugMode) {
          console.log(`Cleaned up expired session: ${sessionId}`);
        }
      }
    }
    
    return cleaned;
  }
}

// Supporting interfaces
interface MiniGameSession {
  id: string;
  minigame: Minigame;
  gameState: GameState;
  startTime: number;
  attempts: number;
  completed: boolean;
  score: number;
}

export interface MiniGameInput {
  pattern?: string[];
  position?: number[];
  action?: string;
  [key: string]: any;
}

export interface MiniGameAttemptResult {
  success: boolean;
  error?: string;
  score?: number;
  timeUsed?: number;
  attemptsUsed?: number;
  canRetry: boolean;
}

export interface MiniGameSessionStatus {
  sessionId: string;
  minigameName: string;
  completed: boolean;
  score: number;
  attempts: number;
  attemptsRemaining: number;
  timeElapsed: number;
  timeRemaining: number;
}

interface ValidationResult {
  canStart: boolean;
  errors: string[];
  warnings: string[];
}

interface AttemptEvaluation {
  success: boolean;
  score?: number;
  error?: string;
}