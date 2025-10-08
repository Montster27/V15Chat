import { MiniGameImplementation, type StroopTestConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface StroopTestState {
  currentWordIndex: number;
  currentColorIndex: number;
  correctResponses: number;
  incorrectResponses: number;
  phase: 'playing' | 'complete';
  stimuliShown: number;
  startTime: number;
  lastStimulusTime: number;
}

export class StroopTestGame extends MiniGameImplementation<StroopTestConfig> {

  initialize(): StroopTestState {
    return {
      currentWordIndex: this.getRandomIndex(this.config.colorWords.length),
      currentColorIndex: this.getRandomIndex(this.config.colors.length),
      correctResponses: 0,
      incorrectResponses: 0,
      phase: 'playing',
      stimuliShown: 0,
      startTime: Date.now(),
      lastStimulusTime: Date.now()
    };
  }

  processAction(currentState: StroopTestState, action: any): StroopTestState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'COLOR_SELECTED':
        if (newState.phase === 'playing') {
          // Check if selected color matches the ink color (not the word)
          const correctColorIndex = newState.currentColorIndex;

          if (action.colorIndex === correctColorIndex) {
            newState.correctResponses++;
          } else {
            newState.incorrectResponses++;
          }

          // Generate next stimulus
          newState.currentWordIndex = this.getRandomIndex(this.config.colorWords.length);
          newState.currentColorIndex = this.getRandomIndex(this.config.colors.length);
          newState.stimuliShown++;
          newState.lastStimulusTime = Date.now();
        }
        break;

      case 'TIMEOUT':
      case 'TIME_UP':
        newState.phase = 'complete';
        break;

      default:
        break;
    }

    // Check if time limit reached
    const elapsedSeconds = (Date.now() - newState.startTime) / 1000;
    if (elapsedSeconds >= this.config.duration) {
      newState.phase = 'complete';
    }

    return newState;
  }

  checkCompletion(currentState: StroopTestState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const totalResponses = currentState.correctResponses + currentState.incorrectResponses;
    const accuracy = totalResponses > 0 ? currentState.correctResponses / totalResponses : 0;
    const success = accuracy >= 0.7 && currentState.correctResponses >= 5; // 70% accuracy and at least 5 correct

    const totalTime = Date.now() - currentState.startTime;

    return {
      success,
      score: currentState.correctResponses,
      timeElapsed: totalTime,
      details: {
        correctResponses: currentState.correctResponses,
        incorrectResponses: currentState.incorrectResponses,
        totalResponses,
        accuracy: Math.round(accuracy * 100),
        averageResponseTime: totalResponses > 0 ? totalTime / totalResponses : 0
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.duration < 10 || this.config.duration > 300) {
      errors.push('Duration must be between 10 and 300 seconds');
    }

    if (!this.config.colorWords || this.config.colorWords.length < 2) {
      errors.push('Must have at least 2 color words');
    }

    if (!this.config.colors || this.config.colors.length < 2) {
      errors.push('Must have at least 2 colors');
    }

    if (this.config.colorWords.length !== this.config.colors.length) {
      errors.push('Number of color words must match number of colors');
    }

    if (this.config.delayBetweenStimuli < 0 || this.config.delayBetweenStimuli > 5000) {
      errors.push('Delay between stimuli must be between 0ms and 5000ms');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    const accuracy = result.details.accuracy || 0;
    const correct = result.details.correctResponses || 0;
    return Math.round((correct * 10) + (accuracy / 10));
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'duration',
        displayName: 'Test Duration',
        description: 'How long the test runs (seconds)',
        type: 'number',
        min: 10,
        max: 120,
        step: 5,
        defaultValue: 30,
        required: true
      },
      {
        key: 'delayBetweenStimuli',
        displayName: 'Stimulus Delay',
        description: 'Delay between responses (milliseconds)',
        type: 'number',
        min: 0,
        max: 2000,
        step: 100,
        defaultValue: 500,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'stroop-test',
      name: 'Stroop Test',
      description: 'Click the ink color, not the word! Test your cognitive control',
      icon: '🎨',
      category: 'Reaction',
      parameters: this.getParameterMetadata()
    };
  }

  private getRandomIndex(max: number): number {
    return Math.floor(Math.random() * max);
  }
}
