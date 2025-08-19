import { PlayerStateManager } from './PlayerState';
import type { PlayerState } from './PlayerState';
import { ConditionEvaluator } from './ConditionEvaluator';
import { MiniGameEngine, type MiniGameConfig, type MiniGameResult, type MiniGameSession } from './MiniGameEngine';
import { db } from '../db/dexie';
import type { Storylet, Choice, MiniGame } from '../types';

export interface GameSession {
  id: string;
  arcId: string;
  startTime: number;
  currentStoryletId?: string;
  playerState: PlayerState;
  history: GameAction[];
}

export interface GameAction {
  type: 'navigation' | 'choice' | 'minigame' | 'effect' | 'clue_acquired';
  timestamp: number;
  storyletId?: string;
  choiceId?: string;
  data?: any;
}

export interface NavigationResult {
  success: boolean;
  storylet?: Storylet;
  blockedBy?: string; // Condition that blocked navigation
  error?: string;
}

export interface ChoiceResult {
  success: boolean;
  nextStorylet?: Storylet;
  effectsApplied?: Record<string, any>;
  cluesAcquired?: string[];
  miniGameTriggered?: string;
  miniGameSession?: MiniGameSession;
  error?: string;
}

export interface MiniGameCompletionResult {
  success: boolean;
  nextStorylet?: Storylet;
  score?: number;
  error?: string;
}

export class GameEngine {
  private playerState: PlayerStateManager;
  private conditionEvaluator: ConditionEvaluator;
  private miniGameEngine: MiniGameEngine;
  private currentSession?: GameSession;
  private actionHistory: GameAction[] = [];
  private activeMiniGame?: MiniGameSession;

  constructor(initialPlayerState?: Partial<PlayerState>) {
    this.playerState = new PlayerStateManager(initialPlayerState);
    this.conditionEvaluator = new ConditionEvaluator(this.playerState);
    this.miniGameEngine = new MiniGameEngine();
    
    // Initialize mini-game implementations
    this.miniGameEngine.registerAllImplementations().catch(error => {
      console.warn('Failed to register mini-game implementations:', error);
    });
  }

  // Session Management
  async startSession(arcId: string, startStoryletId?: string): Promise<GameSession> {
    const arc = await db.arcs.get(arcId);
    if (!arc) {
      throw new Error(`Arc not found: ${arcId}`);
    }

    const storylets = await db.storylets.where('arcId').equals(arcId).toArray();
    if (storylets.length === 0) {
      throw new Error(`No storylets found in arc: ${arcId}`);
    }

    // Find start storylet
    let startStorylet: Storylet | undefined;
    if (startStoryletId) {
      startStorylet = storylets.find(s => s.id === startStoryletId);
    }
    if (!startStorylet) {
      startStorylet = storylets.find(s => s.start) || storylets[0];
    }

    // Reset player state for new session
    this.playerState.reset({
      currentArcId: arcId,
      currentStoryletId: startStorylet.id
    });

    this.currentSession = {
      id: `session_${Date.now()}`,
      arcId,
      startTime: Date.now(),
      currentStoryletId: startStorylet.id,
      playerState: this.playerState.getState(),
      history: []
    };

    this.actionHistory = [];
    this.logAction({
      type: 'navigation',
      timestamp: Date.now(),
      storyletId: startStorylet.id,
      data: { reason: 'session_start' }
    });

    // Visit the start storylet
    await this.navigateToStorylet(startStorylet.id);
    
    return this.currentSession;
  }

  getCurrentSession(): GameSession | undefined {
    return this.currentSession;
  }

  getPlayerState(): PlayerStateManager {
    return this.playerState;
  }

  getConditionEvaluator(): ConditionEvaluator {
    return this.conditionEvaluator;
  }

  // Navigation
  async navigateToStorylet(storyletId: string): Promise<NavigationResult> {
    try {
      const storylet = await db.storylets.get(storyletId);
      if (!storylet) {
        return { success: false, error: `Storylet not found: ${storyletId}` };
      }

      // Check conditions
      if (storylet.conditions) {
        const conditionResult = this.evaluateConditions(storylet.conditions);
        if (!conditionResult) {
          return { 
            success: false, 
            blockedBy: typeof storylet.conditions === 'string' 
              ? storylet.conditions 
              : JSON.stringify(storylet.conditions)
          };
        }
      }

      // Update player state
      this.playerState.visitStorylet(storyletId, storylet.arcId);
      this.playerState.createSnapshot(storyletId, 'navigate');

      // Apply storylet effects
      if (storylet.effects) {
        this.playerState.applyEffect(storylet.effects);
      }

      // Grant clues
      const cluesAcquired: string[] = [];
      if (storylet.clueIds && storylet.clueIds.length > 0) {
        for (const clueId of storylet.clueIds) {
          const wasNew = this.playerState.acquireClue(clueId);
          if (wasNew) {
            cluesAcquired.push(clueId);
          }
        }
      }

      // Update session
      if (this.currentSession) {
        this.currentSession.currentStoryletId = storyletId;
        this.currentSession.playerState = this.playerState.getState();
      }

      this.logAction({
        type: 'navigation',
        timestamp: Date.now(),
        storyletId,
        data: { 
          effectsApplied: storylet.effects,
          cluesAcquired: cluesAcquired.length > 0 ? cluesAcquired : undefined
        }
      });

      return { success: true, storylet };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Navigation failed' 
      };
    }
  }

  // Choice handling
  async makeChoice(choice: Choice, fromStoryletId: string): Promise<ChoiceResult> {
    try {
      this.logAction({
        type: 'choice',
        timestamp: Date.now(),
        storyletId: fromStoryletId,
        choiceId: choice.id,
        data: { choice }
      });

      const result: ChoiceResult = { success: true };

      // Handle different choice types
      switch (choice.kind) {
        case 'Effect':
          if (choice.effect) {
            this.playerState.applyEffect(choice.effect);
            result.effectsApplied = choice.effect;
            
            this.logAction({
              type: 'effect',
              timestamp: Date.now(),
              storyletId: fromStoryletId,
              data: { effects: choice.effect }
            });
          }
          break;

        case 'Link':
        case 'Create':
          if (choice.toId) {
            const navResult = await this.navigateToStorylet(choice.toId);
            if (navResult.success) {
              result.nextStorylet = navResult.storylet;
            } else {
              return { success: false, error: navResult.error || navResult.blockedBy };
            }
          }
          break;

        case 'Clue':
          if (choice.clueId) {
            const wasNew = this.playerState.acquireClue(choice.clueId);
            if (wasNew) {
              result.cluesAcquired = [choice.clueId];
              
              this.logAction({
                type: 'clue_acquired',
                timestamp: Date.now(),
                storyletId: fromStoryletId,
                data: { clueId: choice.clueId }
              });

              // Check if clue has mini-game
              const clue = await db.clues.get(choice.clueId);
              if (clue?.miniGameRef) {
                result.miniGameTriggered = clue.miniGameRef;
              }
            }
          }
          break;

        case 'ArcJump':
          if (choice.targetArcId) {
            const targetStorylets = await db.storylets.where('arcId').equals(choice.targetArcId).toArray();
            const startStorylet = targetStorylets.find(s => s.start) || targetStorylets[0];
            
            if (startStorylet) {
              // Complete current arc
              if (this.currentSession?.arcId) {
                this.playerState.completeArc(this.currentSession.arcId);
              }
              
              const navResult = await this.navigateToStorylet(startStorylet.id);
              if (navResult.success) {
                result.nextStorylet = navResult.storylet;
                // Update session arc
                if (this.currentSession) {
                  this.currentSession.arcId = choice.targetArcId;
                }
              } else {
                return { success: false, error: navResult.error || navResult.blockedBy };
              }
            } else {
              return { success: false, error: `No storylets found in target arc: ${choice.targetArcId}` };
            }
          }
          break;
      }

      return result;
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Choice processing failed' 
      };
    }
  }

  // Mini-game integration
  async startMiniGame(miniGameId: string): Promise<MiniGame | null> {
    const miniGame = await db.minigames.get(miniGameId);
    if (!miniGame) {
      return null;
    }

    this.logAction({
      type: 'minigame',
      timestamp: Date.now(),
      data: { 
        miniGameId, 
        template: miniGame.template,
        action: 'start'
      }
    });

    return miniGame;
  }

  async completeMiniGame(miniGameId: string, success: boolean, duration: number = 0): Promise<NavigationResult> {
    const miniGame = await db.minigames.get(miniGameId);
    if (!miniGame) {
      return { success: false, error: `Mini-game not found: ${miniGameId}` };
    }

    // Record result
    this.playerState.recordMiniGameResult(miniGameId, miniGame.template, success, duration);

    this.logAction({
      type: 'minigame',
      timestamp: Date.now(),
      data: { 
        miniGameId, 
        template: miniGame.template,
        action: 'complete',
        success,
        duration
      }
    });

    // Navigate to appropriate outcome
    const targetStoryletId = success ? miniGame.successStoryletId : miniGame.failureStoryletId;
    if (targetStoryletId) {
      return await this.navigateToStorylet(targetStoryletId);
    }

    return { success: true }; // No specific outcome, stay where we are
  }

  // Enhanced mini-game methods using MiniGameEngine
  async startEnhancedMiniGame(config: MiniGameConfig): Promise<MiniGameSession> {
    try {
      const session = await this.miniGameEngine.startMiniGame(config);
      this.activeMiniGame = session;
      
      this.logAction({
        type: 'minigame',
        timestamp: Date.now(),
        data: { 
          miniGameId: config.id, 
          template: config.template,
          action: 'start_enhanced',
          sessionId: session.id
        }
      });

      return session;
    } catch (error) {
      throw new Error(`Failed to start mini-game: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  processMiniGameAction(action: any): MiniGameSession | null {
    if (!this.activeMiniGame) {
      return null;
    }

    const updatedSession = this.miniGameEngine.processAction(action);
    
    if (updatedSession) {
      this.activeMiniGame = updatedSession;
      
      // Log action
      this.logAction({
        type: 'minigame',
        timestamp: Date.now(),
        data: { 
          sessionId: updatedSession.id,
          action: 'player_action',
          actionType: action.type,
          state: updatedSession.state
        }
      });
    }

    return updatedSession;
  }

  async completeMiniGameSession(success?: boolean): Promise<MiniGameCompletionResult> {
    if (!this.activeMiniGame) {
      return { success: false, error: 'No active mini-game session' };
    }

    try {
      // Force completion if needed
      if (success !== undefined && this.activeMiniGame.state === 'playing') {
        this.miniGameEngine.forceComplete(success);
      }

      const session = this.activeMiniGame;
      const result = session.result;

      if (!result) {
        return { success: false, error: 'Mini-game session has no result' };
      }

      // Record result in player state
      this.playerState.recordMiniGameResult(
        session.configId,
        session.template,
        result.success,
        result.timeElapsed
      );

      this.logAction({
        type: 'minigame',
        timestamp: Date.now(),
        data: { 
          sessionId: session.id,
          action: 'complete_enhanced',
          success: result.success,
          score: result.score,
          timeElapsed: result.timeElapsed
        }
      });

      // Clear active session
      this.activeMiniGame = undefined;
      this.miniGameEngine.clearSession();

      return {
        success: true,
        score: result.score
      };

    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Mini-game completion failed' 
      };
    }
  }

  getActiveMiniGameSession(): MiniGameSession | undefined {
    return this.activeMiniGame;
  }

  getMiniGameEngine(): MiniGameEngine {
    return this.miniGameEngine;
  }

  // Condition evaluation
  evaluateConditions(conditions: any): boolean {
    if (!conditions) return true;
    
    if (typeof conditions === 'string') {
      return this.conditionEvaluator.evaluate(conditions);
    }
    
    if (typeof conditions === 'object') {
      // Handle object-based conditions (legacy support)
      return Object.entries(conditions).every(([key, value]) => {
        const playerValue = this.playerState.getVariable(key);
        return playerValue === value;
      });
    }
    
    return true;
  }

  // Utility methods
  getAvailableChoices(storylet: Storylet): Choice[] {
    return storylet.choices.filter(() => {
      // For now, all choices are available
      // In the future, we might add choice-specific conditions
      return true;
    });
  }

  async getCurrentStorylet(): Promise<Storylet | null> {
    if (!this.currentSession?.currentStoryletId) {
      return null;
    }
    return await db.storylets.get(this.currentSession.currentStoryletId) || null;
  }

  getActionHistory(): readonly GameAction[] {
    return [...this.actionHistory];
  }

  private logAction(action: GameAction): void {
    this.actionHistory.push(action);
    if (this.currentSession) {
      this.currentSession.history.push(action);
    }
  }

  // State persistence
  exportSession(): GameSession | null {
    return this.currentSession ? { ...this.currentSession } : null;
  }

  async importSession(session: GameSession): Promise<boolean> {
    try {
      this.currentSession = { ...session };
      this.playerState.reset(session.playerState);
      this.actionHistory = [...session.history];
      return true;
    } catch (error) {
      console.error('Failed to import session:', error);
      return false;
    }
  }

  // Integration with existing runtime store
  syncWithRuntimeStore(): {
    vars: Record<string, number>;
    journalClueIds: string[];
    currentArcId?: string;
    currentStoryletId?: string;
  } {
    const state = this.playerState.getState();
    return {
      vars: this.playerState.toLegacyVars(),
      journalClueIds: Array.from(state.acquiredClueIds),
      currentArcId: state.currentArcId,
      currentStoryletId: state.currentStoryletId
    };
  }

  updateFromRuntimeStore(vars: Record<string, number>, journalClueIds: string[], currentArcId?: string, currentStoryletId?: string): void {
    this.playerState.fromLegacyVars(vars, journalClueIds);
    
    if (currentArcId) {
      this.playerState.setVariable('currentArcId', currentArcId as any);
    }
    if (currentStoryletId) {
      this.playerState.setVariable('currentStoryletId', currentStoryletId as any);
    }
  }
}