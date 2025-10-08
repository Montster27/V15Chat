import { MiniGameImplementation, type PatternMemoryConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface PatternMemoryState {
  currentRound: number;
  currentSequence: Array<{ row: number; col: number }>;
  phase: 'flashing' | 'input' | 'complete' | 'waiting';
  currentFlashIndex: number;
  userInput: Array<{ row: number; col: number }>;
  score: number; // Longest correct sequence
  failed: boolean;
  flashStartTime: number;
  inputStartTime: number;
}

export class PatternMemoryGame extends MiniGameImplementation<PatternMemoryConfig> {

  initialize(): PatternMemoryState {
    return {
      currentRound: 1,
      currentSequence: [],
      phase: 'waiting',
      currentFlashIndex: 0,
      userInput: [],
      score: 0,
      failed: false,
      flashStartTime: 0,
      inputStartTime: 0
    };
  }

  processAction(currentState: PatternMemoryState, action: any): PatternMemoryState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'START_ROUND':
        // Generate sequence for this round
        const sequenceLength = Math.min(
          this.config.startingSequenceLength + newState.currentRound - 1,
          this.config.maxSequenceLength
        );

        newState.currentSequence = this.generateSequence(sequenceLength);
        newState.phase = 'flashing';
        newState.currentFlashIndex = 0;
        newState.userInput = [];
        newState.flashStartTime = Date.now();
        break;

      case 'FLASH_NEXT':
        if (newState.phase === 'flashing') {
          newState.currentFlashIndex++;
          if (newState.currentFlashIndex >= newState.currentSequence.length) {
            newState.phase = 'input';
            newState.inputStartTime = Date.now();
          }
        }
        break;

      case 'CELL_CLICK':
        if (newState.phase === 'input') {
          const cell = { row: action.row, col: action.col };
          newState.userInput.push(cell);

          // Check if input matches
          const expectedCell = newState.currentSequence[newState.userInput.length - 1];
          if (cell.row !== expectedCell.row || cell.col !== expectedCell.col) {
            // Wrong cell - game over
            newState.failed = true;
            newState.phase = 'complete';
          } else if (newState.userInput.length === newState.currentSequence.length) {
            // Round complete - check if we should continue
            newState.score = newState.currentSequence.length;

            if (newState.currentSequence.length >= this.config.maxSequenceLength) {
              // Reached max length - success!
              newState.phase = 'complete';
            } else {
              // Continue to next round
              newState.currentRound++;
              newState.phase = 'waiting';
            }
          }
        }
        break;

      case 'TIMEOUT':
        newState.phase = 'complete';
        newState.failed = true;
        break;

      default:
        break;
    }

    return newState;
  }

  checkCompletion(currentState: PatternMemoryState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const success = !currentState.failed && currentState.score >= this.config.startingSequenceLength;
    const totalTime = Date.now() - currentState.flashStartTime;

    return {
      success,
      score: currentState.score,
      timeElapsed: totalTime,
      details: {
        longestSequence: currentState.score,
        rounds: currentState.currentRound,
        failed: currentState.failed
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.gridSize.width < 2 || this.config.gridSize.width > 10) {
      errors.push('Grid width must be between 2 and 10');
    }

    if (this.config.gridSize.height < 2 || this.config.gridSize.height > 10) {
      errors.push('Grid height must be between 2 and 10');
    }

    if (this.config.startingSequenceLength < 1 || this.config.startingSequenceLength > 20) {
      errors.push('Starting sequence length must be between 1 and 20');
    }

    if (this.config.maxSequenceLength < this.config.startingSequenceLength) {
      errors.push('Max sequence length must be >= starting sequence length');
    }

    if (this.config.flashDuration < 100 || this.config.flashDuration > 5000) {
      errors.push('Flash duration must be between 100ms and 5000ms');
    }

    if (this.config.flashDelay < 0 || this.config.flashDelay > 2000) {
      errors.push('Flash delay must be between 0ms and 2000ms');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    return result.details.longestSequence * 10;
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'gridSize',
        displayName: 'Grid Size',
        description: 'Size of the game grid (width x height)',
        type: 'number',
        min: 2,
        max: 10,
        step: 1,
        defaultValue: 3,
        required: true
      },
      {
        key: 'startingSequenceLength',
        displayName: 'Starting Length',
        description: 'Initial sequence length',
        type: 'number',
        min: 1,
        max: 10,
        step: 1,
        defaultValue: 2,
        required: true
      },
      {
        key: 'maxSequenceLength',
        displayName: 'Max Length',
        description: 'Maximum sequence length before win',
        type: 'number',
        min: 2,
        max: 20,
        step: 1,
        defaultValue: 10,
        required: true
      },
      {
        key: 'flashDuration',
        displayName: 'Flash Duration',
        description: 'Milliseconds each cell flashes',
        type: 'number',
        min: 100,
        max: 2000,
        step: 50,
        defaultValue: 500,
        required: true
      },
      {
        key: 'flashDelay',
        displayName: 'Flash Delay',
        description: 'Delay between cell flashes (ms)',
        type: 'number',
        min: 0,
        max: 1000,
        step: 50,
        defaultValue: 200,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'pattern-memory',
      name: 'Pattern Memory',
      description: '3x3 grid memory game - watch the pattern and repeat it back',
      icon: '🔲',
      category: 'Memory',
      parameters: this.getParameterMetadata()
    };
  }

  private generateSequence(length: number): Array<{ row: number; col: number }> {
    const sequence: Array<{ row: number; col: number }> = [];
    const totalCells = this.config.gridSize.width * this.config.gridSize.height;
    const usedIndices = new Set<number>();

    for (let i = 0; i < length; i++) {
      let cellIndex: number;
      do {
        cellIndex = Math.floor(Math.random() * totalCells);
      } while (usedIndices.has(cellIndex));

      usedIndices.add(cellIndex);

      const row = Math.floor(cellIndex / this.config.gridSize.width);
      const col = cellIndex % this.config.gridSize.width;

      sequence.push({ row, col });
    }

    return sequence;
  }
}
