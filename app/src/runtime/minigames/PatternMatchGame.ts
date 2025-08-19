import { MiniGameImplementation, type PatternMatchConfig, type MiniGameResult } from '../MiniGameEngine';

interface PatternMatchState {
  grid: string[];
  targetPattern: number[];
  selectedCells: Set<number>;
  phase: 'display' | 'input' | 'complete';
  displayStartTime: number;
  inputStartTime: number;
}

export class PatternMatchGame extends MiniGameImplementation<PatternMatchConfig> {

  initialize(): PatternMatchState {
    const totalCells = this.config.gridSize.width * this.config.gridSize.height;
    
    // Fill grid with random symbols
    const grid: string[] = [];
    for (let i = 0; i < totalCells; i++) {
      const randomSymbol = this.config.symbols[
        Math.floor(Math.random() * this.config.symbols.length)
      ];
      grid.push(randomSymbol);
    }

    // Generate target pattern (random positions)
    const targetPattern: number[] = [];
    const availablePositions = Array.from({ length: totalCells }, (_, i) => i);
    
    for (let i = 0; i < this.config.patternSize; i++) {
      const randomIndex = Math.floor(Math.random() * availablePositions.length);
      const position = availablePositions.splice(randomIndex, 1)[0];
      targetPattern.push(position);
    }

    return {
      grid,
      targetPattern: targetPattern.sort((a, b) => a - b),
      selectedCells: new Set(),
      phase: 'display',
      displayStartTime: Date.now(),
      inputStartTime: 0
    };
  }

  processAction(currentState: PatternMatchState, action: any): PatternMatchState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'START_INPUT':
        if (newState.phase === 'display') {
          newState.phase = 'input';
          newState.inputStartTime = Date.now();
        }
        break;

      case 'SELECT_CELL':
        if (newState.phase === 'input') {
          const cellIndex = action.cellIndex;
          
          if (newState.selectedCells.has(cellIndex)) {
            // Deselect cell
            newState.selectedCells = new Set(newState.selectedCells);
            newState.selectedCells.delete(cellIndex);
          } else {
            // Select cell
            newState.selectedCells = new Set(newState.selectedCells);
            newState.selectedCells.add(cellIndex);
          }

          // Check if pattern complete
          if (newState.selectedCells.size === this.config.patternSize) {
            newState.phase = 'complete';
          }
        }
        break;

      case 'SUBMIT':
        if (newState.phase === 'input') {
          newState.phase = 'complete';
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

  checkCompletion(currentState: PatternMatchState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const selectedArray = Array.from(currentState.selectedCells).sort((a, b) => a - b);
    const correctMatches = currentState.targetPattern.filter(pos => 
      currentState.selectedCells.has(pos)
    ).length;
    
    const success = correctMatches === this.config.patternSize && 
                   selectedArray.length === this.config.patternSize;
    
    const accuracy = correctMatches / this.config.patternSize;
    const totalTime = Date.now() - currentState.displayStartTime;
    const score = this.calculateScore(accuracy, totalTime, success);

    return {
      success,
      score,
      timeElapsed: totalTime,
      details: {
        targetPattern: currentState.targetPattern,
        selectedCells: selectedArray,
        correctMatches,
        accuracy,
        gridSize: this.config.gridSize,
        patternSize: this.config.patternSize
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    const totalCells = this.config.gridSize.width * this.config.gridSize.height;
    
    if (this.config.gridSize.width < 2 || this.config.gridSize.width > 8) {
      errors.push('Grid width must be between 2 and 8');
    }

    if (this.config.gridSize.height < 2 || this.config.gridSize.height > 8) {
      errors.push('Grid height must be between 2 and 8');
    }

    if (this.config.patternSize < 1 || this.config.patternSize > totalCells) {
      errors.push(`Pattern size must be between 1 and ${totalCells} (grid size)`);
    }

    if (this.config.highlightDuration < 500 || this.config.highlightDuration > 10000) {
      errors.push('Highlight duration must be between 500ms and 10s');
    }

    if (!this.config.symbols || this.config.symbols.length < 1) {
      errors.push('Must have at least 1 symbol');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) return 0;
    
    const details = result.details;
    const accuracy = details.accuracy || 0;
    const timeBonus = Math.max(0, (this.config.timeLimit || 60) * 1000 - result.timeElapsed) / 1000;
    
    return Math.round((accuracy * 100) + (timeBonus * 3));
  }

  private calculateScore(accuracy: number, totalTime: number, success: boolean): number {
    if (!success) return 0;

    const timeBonus = Math.max(0, (this.config.timeLimit || 60) * 1000 - totalTime) / 1000;
    const complexityMultiplier = this.config.patternSize / 4; // Bonus for larger patterns
    
    return Math.round((accuracy * 100 * complexityMultiplier) + (timeBonus * 3));
  }
}