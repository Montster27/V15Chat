import { MiniGameImplementation, type QuickReactionConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface ReactionRound {
  id: number;
  targetAppearTime: number;
  playerReactionTime?: number;
  success: boolean;
}

interface QuickReactionState {
  currentRound: number;
  rounds: ReactionRound[];
  phase: 'waiting' | 'target-visible' | 'round-complete' | 'game-complete';
  gameStartTime: number;
  targetStartTime: number;
  lastDelay: number;
}

export class QuickReactionGame extends MiniGameImplementation<QuickReactionConfig> {

  initialize(): QuickReactionState {
    const rounds: ReactionRound[] = [];
    
    for (let i = 0; i < this.config.repetitions; i++) {
      const delay = this.config.delayRange.min + 
        Math.random() * (this.config.delayRange.max - this.config.delayRange.min);
      
      rounds.push({
        id: i,
        targetAppearTime: delay,
        success: false
      });
    }

    return {
      currentRound: 0,
      rounds,
      phase: 'waiting',
      gameStartTime: Date.now(),
      targetStartTime: 0,
      lastDelay: rounds[0].targetAppearTime
    };
  }

  processAction(currentState: QuickReactionState, action: any): QuickReactionState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'START_ROUND':
        if (newState.phase === 'waiting') {
          // Start the delay for the target to appear
          const currentRound = newState.rounds[newState.currentRound];
          newState.targetStartTime = Date.now() + currentRound.targetAppearTime;
          newState.phase = 'target-visible';
        }
        break;

      case 'PLAYER_REACTION':
        if (newState.phase === 'target-visible') {
          const reactionTime = Date.now();
          const targetAppearTime = newState.targetStartTime;
          const actualReactionTime = reactionTime - targetAppearTime;
          
          const currentRoundIndex = newState.currentRound;
          const success = actualReactionTime <= this.config.timeWindow && actualReactionTime >= 0;
          
          // Update the current round
          newState.rounds = newState.rounds.map((round, index) => 
            index === currentRoundIndex 
              ? { 
                  ...round, 
                  playerReactionTime: actualReactionTime, 
                  success 
                }
              : round
          );

          newState.currentRound++;
          newState.phase = 'round-complete';

          // Check if game is complete
          if (newState.currentRound >= this.config.repetitions) {
            newState.phase = 'game-complete';
          }
        }
        break;

      case 'NEXT_ROUND':
        if (newState.phase === 'round-complete') {
          if (newState.currentRound < this.config.repetitions) {
            newState.phase = 'waiting';
            newState.lastDelay = newState.rounds[newState.currentRound].targetAppearTime;
          } else {
            newState.phase = 'game-complete';
          }
        }
        break;

      case 'TIMEOUT':
      case 'EARLY_CLICK':
        if (newState.phase === 'target-visible') {
          const currentRoundIndex = newState.currentRound;
          
          newState.rounds = newState.rounds.map((round, index) => 
            index === currentRoundIndex 
              ? { 
                  ...round, 
                  playerReactionTime: action.type === 'TIMEOUT' ? this.config.timeWindow + 1000 : -1, 
                  success: false 
                }
              : round
          );

          newState.currentRound++;
          newState.phase = 'round-complete';

          if (newState.currentRound >= this.config.repetitions) {
            newState.phase = 'game-complete';
          }
        }
        break;

      default:
        break;
    }

    return newState;
  }

  checkCompletion(currentState: QuickReactionState): MiniGameResult | null {
    if (currentState.phase !== 'game-complete') {
      return null;
    }

    const successfulRounds = currentState.rounds.filter(round => round.success);
    const validReactionTimes = successfulRounds
      .map(round => round.playerReactionTime)
      .filter(time => time !== undefined && time >= 0) as number[];
    
    const averageReactionTime = validReactionTimes.length > 0 
      ? validReactionTimes.reduce((sum, time) => sum + time, 0) / validReactionTimes.length
      : Infinity;

    const success = averageReactionTime <= this.config.passThreshold;
    const successRate = successfulRounds.length / this.config.repetitions;
    const totalTime = Date.now() - currentState.gameStartTime;
    const score = this.calculateScore(averageReactionTime, successRate, success);

    return {
      success,
      score,
      timeElapsed: totalTime,
      details: {
        rounds: currentState.rounds.map(round => ({
          id: round.id,
          reactionTime: round.playerReactionTime,
          success: round.success
        })),
        averageReactionTime,
        successfulRounds: successfulRounds.length,
        totalRounds: this.config.repetitions,
        successRate,
        passThreshold: this.config.passThreshold
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.repetitions < 1 || this.config.repetitions > 20) {
      errors.push('Repetitions must be between 1 and 20');
    }

    if (this.config.delayRange.min < 500 || this.config.delayRange.min > 10000) {
      errors.push('Minimum delay must be between 500ms and 10s');
    }

    if (this.config.delayRange.max < this.config.delayRange.min || this.config.delayRange.max > 15000) {
      errors.push('Maximum delay must be greater than minimum delay and less than 15s');
    }

    if (this.config.timeWindow < 100 || this.config.timeWindow > 5000) {
      errors.push('Time window must be between 100ms and 5s');
    }

    if (this.config.passThreshold < 100 || this.config.passThreshold > this.config.timeWindow) {
      errors.push('Pass threshold must be between 100ms and the time window');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) return 0;
    
    const details = result.details;
    const reactionScore = Math.max(0, 100 - (details.averageReactionTime / 10));
    const accuracyScore = details.successRate * 100;
    
    return Math.round((reactionScore + accuracyScore) / 2);
  }

  private calculateScore(averageReactionTime: number, successRate: number, success: boolean): number {
    if (!success) return 0;

    const reactionScore = Math.max(0, 100 - (averageReactionTime / 10));
    const accuracyScore = successRate * 100;
    const consistencyBonus = successRate > 0.8 ? 20 : 0;

    return Math.round((reactionScore + accuracyScore + consistencyBonus) / 2);
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'repetitions',
        displayName: 'Number of Rounds',
        description: 'How many reaction tests to perform',
        type: 'number',
        min: 1,
        max: 20,
        step: 1,
        defaultValue: 5,
        required: true
      },
      {
        key: 'timeWindow',
        displayName: 'Response Window',
        description: 'Maximum time to respond (ms)',
        type: 'number',
        min: 500,
        max: 5000,
        step: 100,
        defaultValue: 1000,
        required: true
      },
      {
        key: 'passThreshold',
        displayName: 'Pass Threshold',
        description: 'Average reaction time to pass (ms)',
        type: 'number',
        min: 100,
        max: 2000,
        step: 50,
        defaultValue: 500,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'quick-reaction',
      name: 'Quick Reaction',
      description: 'Test your reaction speed - respond as quickly as possible',
      icon: '⚡',
      category: 'Reaction',
      parameters: this.getParameterMetadata()
    };
  }
}