import { MiniGameImplementation, type MemoryTileFlipConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface Card {
  id: number;
  symbol: string;
  isFlipped: boolean;
  isMatched: boolean;
}

interface MemoryTileFlipState {
  cards: Card[];
  flippedCards: number[];
  matches: number;
  attempts: number;
  mistakes: number;
  gameStartTime: number;
  phase: 'playing' | 'complete';
}

export class MemoryTileFlipGame extends MiniGameImplementation<MemoryTileFlipConfig> {

  initialize(): MemoryTileFlipState {
    const totalCards = this.config.gridSize.width * this.config.gridSize.height;
    
    if (totalCards % 2 !== 0) {
      throw new Error('Grid must have an even number of cards for pairing');
    }

    const pairs = totalCards / 2;
    const symbols = this.config.symbols.slice(0, pairs);
    
    if (symbols.length < pairs) {
      // Repeat symbols if we don't have enough
      const needed = pairs - symbols.length;
      for (let i = 0; i < needed; i++) {
        symbols.push(this.config.symbols[i % this.config.symbols.length]);
      }
    }

    // Create pairs of cards
    const cardSymbols: string[] = [];
    symbols.forEach(symbol => {
      cardSymbols.push(symbol, symbol);
    });

    // Shuffle the cards
    for (let i = cardSymbols.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cardSymbols[i], cardSymbols[j]] = [cardSymbols[j], cardSymbols[i]];
    }

    const cards: Card[] = cardSymbols.map((symbol, index) => ({
      id: index,
      symbol,
      isFlipped: false,
      isMatched: false
    }));

    return {
      cards,
      flippedCards: [],
      matches: 0,
      attempts: 0,
      mistakes: 0,
      gameStartTime: Date.now(),
      phase: 'playing'
    };
  }

  processAction(currentState: MemoryTileFlipState, action: any): MemoryTileFlipState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'FLIP_CARD':
        if (newState.phase === 'playing') {
          const cardId = action.cardId;
          const card = newState.cards.find(c => c.id === cardId);
          
          if (!card || card.isFlipped || card.isMatched || newState.flippedCards.length >= 2) {
            break; // Invalid flip
          }

          // Create new cards array with flipped card
          newState.cards = newState.cards.map(c => 
            c.id === cardId ? { ...c, isFlipped: true } : c
          );

          newState.flippedCards = [...newState.flippedCards, cardId];

          // Check for match when two cards are flipped
          if (newState.flippedCards.length === 2) {
            newState.attempts++;
            
            const [firstId, secondId] = newState.flippedCards;
            const firstCard = newState.cards.find(c => c.id === firstId);
            const secondCard = newState.cards.find(c => c.id === secondId);

            if (firstCard && secondCard && firstCard.symbol === secondCard.symbol) {
              // Match found!
              newState.cards = newState.cards.map(c => 
                (c.id === firstId || c.id === secondId) 
                  ? { ...c, isMatched: true }
                  : c
              );
              newState.matches++;
              newState.flippedCards = [];

              // Check if game is complete
              const totalPairs = newState.cards.length / 2;
              if (newState.matches === totalPairs) {
                newState.phase = 'complete';
              }
            } else {
              // No match - cards will be flipped back after a delay
              // This would be handled by the UI component
              newState.mistakes++;
            }
          }
        }
        break;

      case 'FLIP_BACK_CARDS':
        if (newState.phase === 'playing' && newState.flippedCards.length === 2) {
          // Flip back non-matched cards
          newState.cards = newState.cards.map(c => 
            newState.flippedCards.includes(c.id) && !c.isMatched
              ? { ...c, isFlipped: false }
              : c
          );
          newState.flippedCards = [];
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

  checkCompletion(currentState: MemoryTileFlipState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const totalPairs = currentState.cards.length / 2;
    const success = currentState.matches === totalPairs;
    const totalTime = Date.now() - currentState.gameStartTime;
    const score = this.calculateScore(currentState, totalTime, success);

    return {
      success,
      score,
      timeElapsed: totalTime,
      details: {
        matches: currentState.matches,
        totalPairs,
        attempts: currentState.attempts,
        mistakes: currentState.mistakes,
        accuracy: currentState.attempts > 0 ? (currentState.matches / currentState.attempts) : 0,
        efficiency: currentState.matches > 0 ? (currentState.matches / (currentState.matches + currentState.mistakes)) : 0
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    const totalCards = this.config.gridSize.width * this.config.gridSize.height;
    
    if (this.config.gridSize.width < 2 || this.config.gridSize.width > 8) {
      errors.push('Grid width must be between 2 and 8');
    }

    if (this.config.gridSize.height < 2 || this.config.gridSize.height > 8) {
      errors.push('Grid height must be between 2 and 8');
    }

    if (totalCards % 2 !== 0) {
      errors.push('Grid must have an even number of cards for pairing');
    }

    if (!this.config.symbols || this.config.symbols.length < totalCards / 2) {
      errors.push(`Must have at least ${totalCards / 2} symbols for the grid size`);
    }

    if (this.config.mismatchPenalty < 0 || this.config.mismatchPenalty > 10000) {
      errors.push('Mismatch penalty must be between 0ms and 10s');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) return 0;
    
    const details = result.details;
    const efficiency = details.efficiency || 0;
    const timeBonus = Math.max(0, (this.config.timeLimit || 120) * 1000 - result.timeElapsed) / 1000;
    
    return Math.round((efficiency * 100) + (timeBonus * 2));
  }

  private calculateScore(state: MemoryTileFlipState, totalTime: number, success: boolean): number {
    if (!success) return 0;

    const efficiency = state.matches > 0 ? (state.matches / (state.matches + state.mistakes)) : 0;
    const timeBonus = Math.max(0, (this.config.timeLimit || 120) * 1000 - totalTime) / 1000;
    const complexityMultiplier = state.cards.length / 16; // Bonus for larger grids

    return Math.round((efficiency * 100 * complexityMultiplier) + (timeBonus * 2));
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'gridSize',
        displayName: 'Grid Size',
        description: 'Width and height of the card grid',
        type: 'number',
        min: 2,
        max: 8,
        defaultValue: { width: 4, height: 4 },
        required: true
      },
      {
        key: 'mismatchPenalty',
        displayName: 'Mismatch Penalty',
        description: 'Time penalty in milliseconds for incorrect matches',
        type: 'number',
        min: 0,
        max: 10000,
        step: 100,
        defaultValue: 1000,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'memory-tile-flip',
      name: 'Memory Tile Flip',
      description: 'Classic memory matching game - flip cards to find pairs',
      icon: '🃏',
      category: 'Memory',
      parameters: this.getParameterMetadata()
    };
  }
}