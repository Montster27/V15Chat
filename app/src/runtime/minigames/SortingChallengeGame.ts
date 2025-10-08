import { MiniGameImplementation, type SortingChallengeConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface SortingItem {
  id: string;
  label: string;
  category: string;
  currentBin?: string;
  isCorrect: boolean;
}

interface SortingChallengeState {
  items: SortingItem[];
  categories: Array<{ id: string; label: string; color?: string; }>;
  sortedItems: number;
  wrongPlacements: number;
  gameStartTime: number;
  phase: 'playing' | 'complete';
  timeRemaining: number;
}

export class SortingChallengeGame extends MiniGameImplementation<SortingChallengeConfig> {

  initialize(): SortingChallengeState {
    // Shuffle items
    const shuffledItems = [...this.config.items];
    for (let i = shuffledItems.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledItems[i], shuffledItems[j]] = [shuffledItems[j], shuffledItems[i]];
    }

    const items: SortingItem[] = shuffledItems.map(item => ({
      ...item,
      isCorrect: false
    }));

    const timeLimit = this.config.timePerItem 
      ? this.config.timePerItem * this.config.items.length
      : (this.config.timeLimit || 60) * 1000;

    return {
      items,
      categories: this.config.categories,
      sortedItems: 0,
      wrongPlacements: 0,
      gameStartTime: Date.now(),
      phase: 'playing',
      timeRemaining: timeLimit
    };
  }

  processAction(currentState: SortingChallengeState, action: any): SortingChallengeState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'PLACE_ITEM':
        if (newState.phase === 'playing') {
          const { itemId, categoryId } = action;
          const itemIndex = newState.items.findIndex(item => item.id === itemId);
          
          if (itemIndex !== -1) {
            const item = newState.items[itemIndex];
            const wasCorrectBefore = item.isCorrect;
            const isCorrectNow = item.category === categoryId;
            
            // Update item
            newState.items = newState.items.map((item, index) => 
              index === itemIndex 
                ? { ...item, currentBin: categoryId, isCorrect: isCorrectNow }
                : item
            );

            // Update counters
            if (!wasCorrectBefore && isCorrectNow) {
              newState.sortedItems++;
            } else if (wasCorrectBefore && !isCorrectNow) {
              newState.sortedItems--;
            }

            if (!isCorrectNow) {
              newState.wrongPlacements++;
            }

            // Check completion
            if (newState.sortedItems === this.config.items.length) {
              newState.phase = 'complete';
            }
          }
        }
        break;

      case 'REMOVE_ITEM':
        if (newState.phase === 'playing') {
          const { itemId } = action;
          const itemIndex = newState.items.findIndex(item => item.id === itemId);
          
          if (itemIndex !== -1) {
            const item = newState.items[itemIndex];
            
            if (item.isCorrect) {
              newState.sortedItems--;
            }
            
            newState.items = newState.items.map((item, index) => 
              index === itemIndex 
                ? { ...item, currentBin: undefined, isCorrect: false }
                : item
            );
          }
        }
        break;

      case 'UPDATE_TIME':
        if (newState.phase === 'playing') {
          const elapsed = Date.now() - newState.gameStartTime;
          const timeLimit = this.config.timePerItem 
            ? this.config.timePerItem * this.config.items.length
            : (this.config.timeLimit || 60) * 1000;
          
          newState.timeRemaining = Math.max(0, timeLimit - elapsed);
          
          if (newState.timeRemaining <= 0) {
            newState.phase = 'complete';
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

  checkCompletion(currentState: SortingChallengeState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const success = currentState.sortedItems === this.config.items.length;
    const accuracy = currentState.sortedItems / this.config.items.length;
    const totalTime = Date.now() - currentState.gameStartTime;
    const score = this.calculateScore(currentState, totalTime, success);

    return {
      success,
      score,
      timeElapsed: totalTime,
      details: {
        sortedItems: currentState.sortedItems,
        totalItems: this.config.items.length,
        accuracy,
        wrongPlacements: currentState.wrongPlacements,
        categories: this.config.categories.length,
        itemResults: currentState.items.map(item => ({
          id: item.id,
          label: item.label,
          correctCategory: item.category,
          placedInCategory: item.currentBin,
          isCorrect: item.isCorrect
        }))
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (!this.config.items || this.config.items.length < 2) {
      errors.push('Must have at least 2 items to sort');
    }

    if (this.config.items.length > 50) {
      errors.push('Cannot have more than 50 items to sort');
    }

    if (!this.config.categories || this.config.categories.length < 2) {
      errors.push('Must have at least 2 categories');
    }

    if (this.config.categories.length > 10) {
      errors.push('Cannot have more than 10 categories');
    }

    // Validate that all items reference valid categories
    const categoryIds = new Set(this.config.categories.map(cat => cat.id));
    const invalidItems = this.config.items.filter(item => !categoryIds.has(item.category));
    if (invalidItems.length > 0) {
      errors.push(`Items reference invalid categories: ${invalidItems.map(item => item.id).join(', ')}`);
    }

    if (this.config.timePerItem && (this.config.timePerItem < 1000 || this.config.timePerItem > 30000)) {
      errors.push('Time per item must be between 1s and 30s');
    }

    if (this.config.shufflePenalty < 0 || this.config.shufflePenalty > 10000) {
      errors.push('Shuffle penalty must be between 0ms and 10s');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) {
      const details = result.details;
      return Math.round(details.accuracy * 50); // Partial credit
    }
    
    const details = result.details;
    const accuracy = details.accuracy || 0;
    const timeBonus = Math.max(0, (this.config.timeLimit || 60) * 1000 - result.timeElapsed) / 1000;
    const errorPenalty = details.wrongPlacements * 5;
    
    return Math.max(0, Math.round((accuracy * 100) + (timeBonus * 2) - errorPenalty));
  }

  private calculateScore(state: SortingChallengeState, totalTime: number, success: boolean): number {
    const accuracy = state.sortedItems / this.config.items.length;
    const timeLimit = (this.config.timeLimit || 60) * 1000;
    const timeBonus = Math.max(0, timeLimit - totalTime) / 1000;
    const errorPenalty = state.wrongPlacements * 5;
    const complexityMultiplier = this.config.categories.length / 3; // Bonus for more categories

    let baseScore = accuracy * 100 * complexityMultiplier;

    if (success) {
      baseScore += timeBonus * 2;
    } else {
      baseScore *= 0.5; // Partial credit for incomplete
    }

    return Math.max(0, Math.round(baseScore - errorPenalty));
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'shufflePenalty',
        displayName: 'Wrong Placement Penalty',
        description: 'Time penalty for incorrect sorting (ms)',
        type: 'number',
        min: 0,
        max: 5000,
        step: 100,
        defaultValue: 1000,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'sorting-challenge',
      name: 'Sorting Challenge',
      description: 'Sort items into the correct categories',
      icon: '📦',
      category: 'Logic',
      parameters: this.getParameterMetadata()
    };
  }
}