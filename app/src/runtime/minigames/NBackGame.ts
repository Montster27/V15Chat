import { MiniGameImplementation, type NBackConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface Trial {
  symbol: string;
  isTarget: boolean; // Should the player respond "match"?
  playerResponse?: boolean; // Did player press match?
  correct?: boolean;
}

interface NBackState {
  currentN: number; // Current N value (can change if adaptive)
  trials: Trial[];
  currentTrialIndex: number;
  sequence: string[]; // Full sequence of symbols shown
  correctResponses: number;
  incorrectResponses: number;
  missedTargets: number;
  falsePositives: number;
  phase: 'playing' | 'complete' | 'waiting';
  startTime: number;
  lastStimulusTime: number;
}

export class NBackGame extends MiniGameImplementation<NBackConfig> {

  initialize(): NBackState {
    const sequence = this.generateSequence();
    const trials = this.createTrials(sequence, this.config.nValue);

    return {
      currentN: this.config.nValue,
      trials,
      currentTrialIndex: 0,
      sequence,
      correctResponses: 0,
      incorrectResponses: 0,
      missedTargets: 0,
      falsePositives: 0,
      phase: 'playing',
      startTime: Date.now(),
      lastStimulusTime: Date.now()
    };
  }

  processAction(currentState: NBackState, action: any): NBackState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'MATCH_PRESSED':
        if (newState.phase === 'playing' && newState.currentTrialIndex < newState.trials.length) {
          const currentTrial = newState.trials[newState.currentTrialIndex];
          currentTrial.playerResponse = true;

          if (currentTrial.isTarget) {
            // Correct match
            currentTrial.correct = true;
            newState.correctResponses++;
          } else {
            // False positive
            currentTrial.correct = false;
            newState.falsePositives++;
            newState.incorrectResponses++;
          }
        }
        break;

      case 'NEXT_STIMULUS':
        if (newState.phase === 'playing') {
          const currentTrial = newState.trials[newState.currentTrialIndex];

          // If no response was given
          if (currentTrial.playerResponse === undefined) {
            currentTrial.playerResponse = false;

            if (currentTrial.isTarget) {
              // Missed target
              currentTrial.correct = false;
              newState.missedTargets++;
              newState.incorrectResponses++;
            } else {
              // Correct non-response
              currentTrial.correct = true;
              newState.correctResponses++;
            }
          }

          newState.currentTrialIndex++;
          newState.lastStimulusTime = Date.now();

          // Check if complete
          if (newState.currentTrialIndex >= newState.trials.length) {
            newState.phase = 'complete';

            // Adaptive difficulty: adjust N for next round if enabled
            if (this.config.adaptiveDifficulty) {
              const accuracy = newState.correctResponses / newState.trials.length;
              if (accuracy >= 0.85 && newState.currentN < 5) {
                newState.currentN++;
              } else if (accuracy < 0.6 && newState.currentN > 1) {
                newState.currentN--;
              }
            }
          }
        }
        break;

      case 'TIMEOUT':
        newState.phase = 'complete';
        break;

      default:
        break;
    }

    return newState;
  }

  checkCompletion(currentState: NBackState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const totalTrials = currentState.trials.length;
    const accuracy = totalTrials > 0 ? currentState.correctResponses / totalTrials : 0;
    const success = accuracy >= 0.7; // 70% accuracy threshold

    const totalTime = Date.now() - currentState.startTime;

    return {
      success,
      score: this.calculateScore(currentState),
      timeElapsed: totalTime,
      details: {
        nValue: currentState.currentN,
        totalTrials,
        correctResponses: currentState.correctResponses,
        incorrectResponses: currentState.incorrectResponses,
        missedTargets: currentState.missedTargets,
        falsePositives: currentState.falsePositives,
        accuracy: Math.round(accuracy * 100),
        adaptiveN: this.config.adaptiveDifficulty ? currentState.currentN : undefined
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.nValue < 1 || this.config.nValue > 5) {
      errors.push('N value must be between 1 and 5');
    }

    if (this.config.totalTrials < 10 || this.config.totalTrials > 100) {
      errors.push('Total trials must be between 10 and 100');
    }

    if (this.config.stimulusDuration < 100 || this.config.stimulusDuration > 5000) {
      errors.push('Stimulus duration must be between 100ms and 5000ms');
    }

    if (this.config.interStimulusInterval < 100 || this.config.interStimulusInterval > 5000) {
      errors.push('Inter-stimulus interval must be between 100ms and 5000ms');
    }

    if (!this.config.symbols || this.config.symbols.length < 2) {
      errors.push('Must have at least 2 symbols');
    }

    if (this.config.targetPercentage < 10 || this.config.targetPercentage > 50) {
      errors.push('Target percentage must be between 10% and 50%');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    const accuracy = result.details.accuracy || 0;
    const nMultiplier = result.details.nValue || 1;

    return Math.round(accuracy * nMultiplier * 10);
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'nValue',
        displayName: 'N-Back Level',
        description: 'How many steps back to match (1-back, 2-back, etc.)',
        type: 'number',
        min: 1,
        max: 5,
        step: 1,
        defaultValue: 2,
        required: true
      },
      {
        key: 'totalTrials',
        displayName: 'Number of Trials',
        description: 'How many stimuli to show',
        type: 'number',
        min: 10,
        max: 100,
        step: 5,
        defaultValue: 30,
        required: true
      },
      {
        key: 'stimulusDuration',
        displayName: 'Stimulus Duration',
        description: 'How long each symbol is shown (ms)',
        type: 'number',
        min: 100,
        max: 3000,
        step: 100,
        defaultValue: 500,
        required: true
      },
      {
        key: 'interStimulusInterval',
        displayName: 'Interval Between',
        description: 'Delay between stimuli (ms)',
        type: 'number',
        min: 100,
        max: 3000,
        step: 100,
        defaultValue: 1500,
        required: true
      },
      {
        key: 'adaptiveDifficulty',
        displayName: 'Adaptive Difficulty',
        description: 'Automatically adjust N based on performance',
        type: 'boolean',
        defaultValue: false,
        required: false
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'n-back',
      name: 'N-Back Test',
      description: 'Working memory test - press match when current matches N steps back',
      icon: '🧮',
      category: 'Memory',
      parameters: this.getParameterMetadata()
    };
  }

  private generateSequence(): string[] {
    const sequence: string[] = [];
    const targetCount = Math.floor(this.config.totalTrials * (this.config.targetPercentage / 100));

    // Pre-determine which positions will be targets
    const targetPositions = new Set<number>();
    while (targetPositions.size < targetCount) {
      // Target positions must be at least N steps from the start
      const pos = this.config.nValue + Math.floor(Math.random() * (this.config.totalTrials - this.config.nValue));
      targetPositions.add(pos);
    }

    // Generate sequence
    for (let i = 0; i < this.config.totalTrials; i++) {
      if (targetPositions.has(i) && i >= this.config.nValue) {
        // This should be a target - use the same symbol as N steps back
        sequence.push(sequence[i - this.config.nValue]);
      } else {
        // Random symbol, but avoid accidental matches
        let symbol: string;
        do {
          symbol = this.config.symbols[Math.floor(Math.random() * this.config.symbols.length)];
        } while (i >= this.config.nValue && symbol === sequence[i - this.config.nValue]);

        sequence.push(symbol);
      }
    }

    return sequence;
  }

  private createTrials(sequence: string[], nValue: number): Trial[] {
    return sequence.map((symbol, index) => {
      const isTarget = index >= nValue && sequence[index] === sequence[index - nValue];
      return {
        symbol,
        isTarget
      };
    });
  }

  private calculateScore(state: NBackState): number {
    const totalTrials = state.trials.length;
    if (totalTrials === 0) return 0;

    const accuracy = state.correctResponses / totalTrials;
    const nMultiplier = state.currentN;
    const baseScore = accuracy * 100 * nMultiplier;

    // Bonus for high accuracy
    const accuracyBonus = accuracy >= 0.9 ? 50 : accuracy >= 0.8 ? 25 : 0;

    return Math.round(baseScore + accuracyBonus);
  }
}
