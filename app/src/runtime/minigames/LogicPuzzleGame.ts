import { MiniGameImplementation, type LogicPuzzleConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface Attempt {
  guess: string[];
  correctPosition: number; // Exact matches (right symbol, right position)
  correctSymbol: number; // Right symbol, wrong position
}

interface LogicPuzzleState {
  solution: string[];
  attempts: Attempt[];
  currentGuess: string[];
  phase: 'playing' | 'complete';
  attemptsRemaining: number;
  won: boolean;
  startTime: number;
}

export class LogicPuzzleGame extends MiniGameImplementation<LogicPuzzleConfig> {

  initialize(): LogicPuzzleState {
    const solution = this.generateSolution();

    return {
      solution,
      attempts: [],
      currentGuess: [],
      phase: 'playing',
      attemptsRemaining: this.config.maxAttempts,
      won: false,
      startTime: Date.now()
    };
  }

  processAction(currentState: LogicPuzzleState, action: any): LogicPuzzleState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'ADD_SYMBOL':
        if (newState.phase === 'playing' && newState.currentGuess.length < this.config.solutionLength) {
          newState.currentGuess = [...newState.currentGuess, action.symbol];
        }
        break;

      case 'REMOVE_SYMBOL':
        if (newState.phase === 'playing' && newState.currentGuess.length > 0) {
          newState.currentGuess = newState.currentGuess.slice(0, -1);
        }
        break;

      case 'CLEAR_GUESS':
        if (newState.phase === 'playing') {
          newState.currentGuess = [];
        }
        break;

      case 'SUBMIT_GUESS':
        if (newState.phase === 'playing' && newState.currentGuess.length === this.config.solutionLength) {
          const feedback = this.evaluateGuess(newState.currentGuess, newState.solution);

          newState.attempts.push({
            guess: [...newState.currentGuess],
            correctPosition: feedback.correctPosition,
            correctSymbol: feedback.correctSymbol
          });

          newState.attemptsRemaining--;

          // Check if won
          if (feedback.correctPosition === this.config.solutionLength) {
            newState.won = true;
            newState.phase = 'complete';
          } else if (newState.attemptsRemaining <= 0) {
            // Out of attempts
            newState.phase = 'complete';
          }

          // Clear current guess for next attempt
          newState.currentGuess = [];
        }
        break;

      case 'USE_HINT':
        if (newState.phase === 'playing' && action.hintIndex !== undefined) {
          // Reveal one position in the solution
          const hintSymbol = newState.solution[action.hintIndex];
          // Store hint information or apply it to current guess
          // For simplicity, we'll just allow the action and let UI handle it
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

  checkCompletion(currentState: LogicPuzzleState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const success = currentState.won;
    const totalTime = Date.now() - currentState.startTime;
    const attemptsUsed = this.config.maxAttempts - currentState.attemptsRemaining;

    return {
      success,
      score: this.calculateScore(success, attemptsUsed, totalTime),
      timeElapsed: totalTime,
      details: {
        won: currentState.won,
        solution: currentState.solution,
        attempts: currentState.attempts,
        attemptsUsed,
        maxAttempts: this.config.maxAttempts,
        solutionLength: this.config.solutionLength
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.solutionLength < 2 || this.config.solutionLength > 8) {
      errors.push('Solution length must be between 2 and 8');
    }

    if (!this.config.symbolSet || this.config.symbolSet.length < 2) {
      errors.push('Must have at least 2 symbols');
    }

    if (this.config.symbolSet.length < this.config.solutionLength) {
      errors.push('Symbol set must have at least as many symbols as solution length');
    }

    if (this.config.maxAttempts < 1 || this.config.maxAttempts > 20) {
      errors.push('Max attempts must be between 1 and 20');
    }

    if (!this.config.solution || this.config.solution.length !== this.config.solutionLength) {
      errors.push('Solution must match solution length');
    }

    if (this.config.feedbackStyle !== 'classic' && this.config.feedbackStyle !== 'custom') {
      errors.push('Feedback style must be "classic" or "custom"');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) return 0;

    const attemptsBonus = (result.details.maxAttempts - result.details.attemptsUsed) * 10;
    const timeBonus = Math.max(0, (180000 - result.timeElapsed) / 1000); // 3 min baseline

    return Math.round(attemptsBonus + timeBonus);
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'solutionLength',
        displayName: 'Code Length',
        description: 'Number of symbols in the secret code',
        type: 'number',
        min: 2,
        max: 8,
        step: 1,
        defaultValue: 4,
        required: true
      },
      {
        key: 'maxAttempts',
        displayName: 'Max Attempts',
        description: 'Number of guesses allowed',
        type: 'number',
        min: 1,
        max: 20,
        step: 1,
        defaultValue: 10,
        required: true
      },
      {
        key: 'feedbackStyle',
        displayName: 'Feedback Style',
        description: 'How feedback is displayed',
        type: 'select',
        options: [
          { value: 'classic', label: 'Classic (pegs)' },
          { value: 'custom', label: 'Custom (numbers)' }
        ],
        defaultValue: 'classic',
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'logic-puzzle',
      name: 'Logic Puzzle',
      description: 'Mastermind-style code breaking - deduce the secret code',
      icon: '🔐',
      category: 'Logic',
      parameters: this.getParameterMetadata()
    };
  }

  private generateSolution(): string[] {
    const solution: string[] = [];
    for (let i = 0; i < this.config.solutionLength; i++) {
      const randomIndex = Math.floor(Math.random() * this.config.symbolSet.length);
      solution.push(this.config.symbolSet[randomIndex]);
    }
    return solution;
  }

  private evaluateGuess(guess: string[], solution: string[]): { correctPosition: number; correctSymbol: number } {
    let correctPosition = 0;
    let correctSymbol = 0;

    // Create copies to mark used symbols
    const solutionCopy = [...solution];
    const guessCopy = [...guess];

    // First pass: count exact matches
    for (let i = 0; i < guess.length; i++) {
      if (guess[i] === solution[i]) {
        correctPosition++;
        solutionCopy[i] = ''; // Mark as used
        guessCopy[i] = ''; // Mark as used
      }
    }

    // Second pass: count correct symbols in wrong positions
    for (let i = 0; i < guessCopy.length; i++) {
      if (guessCopy[i] !== '') {
        const foundIndex = solutionCopy.indexOf(guessCopy[i]);
        if (foundIndex !== -1) {
          correctSymbol++;
          solutionCopy[foundIndex] = ''; // Mark as used
        }
      }
    }

    return { correctPosition, correctSymbol };
  }

  private calculateScore(won: boolean, attemptsUsed: number, totalTime: number): number {
    if (!won) return 0;

    const maxAttempts = this.config.maxAttempts;
    const attemptScore = ((maxAttempts - attemptsUsed) / maxAttempts) * 100;
    const timeBonus = Math.max(0, (180000 - totalTime) / 1000); // 3 minutes baseline
    const lengthMultiplier = this.config.solutionLength / 4;

    return Math.round((attemptScore * lengthMultiplier) + (timeBonus * 2));
  }
}
