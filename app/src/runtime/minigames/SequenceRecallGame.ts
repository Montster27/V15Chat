import { MiniGameImplementation, type SequenceRecallConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface SequenceRecallState {
  sequence: string[];
  currentStep: number;
  phase: 'display' | 'input' | 'complete';
  userInput: string[];
  mistakes: number;
  displayStartTime: number;
  inputStartTime: number;
}

export class SequenceRecallGame extends MiniGameImplementation<SequenceRecallConfig> {
  
  initialize(): SequenceRecallState {
    // Generate random sequence
    const sequence: string[] = [];
    for (let i = 0; i < this.config.sequenceLength; i++) {
      const randomElement = this.config.elements[
        Math.floor(Math.random() * this.config.elements.length)
      ];
      sequence.push(randomElement.id);
    }

    return {
      sequence,
      currentStep: 0,
      phase: 'display',
      userInput: [],
      mistakes: 0,
      displayStartTime: Date.now(),
      inputStartTime: 0
    };
  }

  processAction(currentState: SequenceRecallState, action: any): SequenceRecallState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'DISPLAY_NEXT':
        if (newState.phase === 'display') {
          newState.currentStep++;
          if (newState.currentStep >= newState.sequence.length) {
            newState.phase = 'input';
            newState.currentStep = 0;
            newState.inputStartTime = Date.now();
          }
        }
        break;

      case 'INPUT_ELEMENT':
        if (newState.phase === 'input') {
          const expectedElement = newState.sequence[newState.currentStep];
          newState.userInput.push(action.elementId);

          if (action.elementId === expectedElement) {
            // Correct input
            newState.currentStep++;
            if (newState.currentStep >= newState.sequence.length) {
              newState.phase = 'complete';
            }
          } else {
            // Wrong input
            newState.mistakes++;
            if (newState.mistakes > this.config.allowedMistakes) {
              newState.phase = 'complete';
            } else {
              // Allow continuation depending on configuration
              newState.currentStep++;
              if (newState.currentStep >= newState.sequence.length) {
                newState.phase = 'complete';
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

  checkCompletion(currentState: SequenceRecallState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const success = currentState.mistakes <= this.config.allowedMistakes && 
                   currentState.currentStep >= this.config.sequenceLength;
    
    const totalTime = Date.now() - currentState.displayStartTime;
    const score = this.calculateScore(currentState, totalTime, success);

    return {
      success,
      score,
      timeElapsed: totalTime,
      details: {
        sequence: currentState.sequence,
        userInput: currentState.userInput,
        mistakes: currentState.mistakes,
        allowedMistakes: this.config.allowedMistakes,
        completed: currentState.currentStep >= this.config.sequenceLength
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.sequenceLength < 1 || this.config.sequenceLength > 20) {
      errors.push('Sequence length must be between 1 and 20');
    }

    if (this.config.displaySpeed < 100 || this.config.displaySpeed > 5000) {
      errors.push('Display speed must be between 100ms and 5000ms');
    }

    if (this.config.inputWindow < 1000 || this.config.inputWindow > 30000) {
      errors.push('Input window must be between 1s and 30s');
    }

    if (this.config.allowedMistakes < 0 || this.config.allowedMistakes > 10) {
      errors.push('Allowed mistakes must be between 0 and 10');
    }

    if (!this.config.elements || this.config.elements.length < 2) {
      errors.push('Must have at least 2 elements to choose from');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) return 0;
    
    const details = result.details;
    const accuracy = 1 - (details.mistakes / this.config.sequenceLength);
    const timeBonus = Math.max(0, (this.config.timeLimit || 60) * 1000 - result.timeElapsed) / 1000;
    
    return Math.round((accuracy * 100) + (timeBonus * 5));
  }

  private calculateScore(state: SequenceRecallState, totalTime: number, success: boolean): number {
    if (!success) return 0;

    const accuracy = 1 - (state.mistakes / this.config.sequenceLength);
    const timeBonus = Math.max(0, (this.config.timeLimit || 60) * 1000 - totalTime) / 1000;
    const lengthMultiplier = this.config.sequenceLength / 4; // Bonus for longer sequences

    return Math.round((accuracy * 100 * lengthMultiplier) + (timeBonus * 5));
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'sequenceLength',
        displayName: 'Sequence Length',
        description: 'Number of elements in the sequence to remember',
        type: 'number',
        min: 1,
        max: 20,
        step: 1,
        defaultValue: 4,
        required: true
      },
      {
        key: 'displaySpeed',
        displayName: 'Display Speed',
        description: 'Milliseconds to show each element',
        type: 'number',
        min: 100,
        max: 5000,
        step: 100,
        defaultValue: 1000,
        required: true
      },
      {
        key: 'inputWindow',
        displayName: 'Input Time Limit',
        description: 'Time allowed for player input (milliseconds)',
        type: 'number',
        min: 1000,
        max: 30000,
        step: 1000,
        defaultValue: 5000,
        required: true
      },
      {
        key: 'allowedMistakes',
        displayName: 'Allowed Mistakes',
        description: 'Number of mistakes before failure',
        type: 'number',
        min: 0,
        max: 10,
        step: 1,
        defaultValue: 1,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'sequence-recall',
      name: 'Sequence Recall',
      description: 'Simon Says-style memory challenge - watch and repeat the sequence',
      icon: '🧠',
      category: 'Memory',
      parameters: this.getParameterMetadata()
    };
  }
}