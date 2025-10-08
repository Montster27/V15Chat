import React, { useState, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface Card {
  id: number;
  symbol: string;
  isFlipped: boolean;
  isMatched: boolean;
}

interface MemoryState {
  gamePhase: 'instructions' | 'playing' | 'complete';
  cards: Card[];
  flippedCards: number[];
  matches: number;
  attempts: number;
  mistakes: number;
  startTime: number;
  score: number;
}

const MemoryTileFlipGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  onComplete
}) => {
  const config = minigame.config as any;
  const gridWidth = Number(config?.gridSize?.width ?? 4);
  const gridHeight = Number(config?.gridSize?.height ?? 4);
  const symbols = config?.symbols ?? ['🌟', '🎈', '🎨', '🎭', '🎪', '🎯', '🎲', '🎸'];

  const initializeCards = useCallback((): Card[] => {
    const totalCards = gridWidth * gridHeight;
    const pairs = totalCards / 2;
    const selectedSymbols = symbols.slice(0, pairs);
    const cardSymbols: string[] = [];

    selectedSymbols.forEach((symbol: string) => {
      cardSymbols.push(symbol, symbol);
    });

    for (let i = cardSymbols.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cardSymbols[i], cardSymbols[j]] = [cardSymbols[j], cardSymbols[i]];
    }

    return cardSymbols.map((symbol, index) => ({
      id: index,
      symbol,
      isFlipped: false,
      isMatched: false
    }));
  }, [gridWidth, gridHeight, symbols]);

  const [state, setState] = useState<MemoryState>({
    gamePhase: 'instructions',
    cards: [],
    flippedCards: [],
    matches: 0,
    attempts: 0,
    mistakes: 0,
    startTime: 0,
    score: 0
  });

  const handleCardClick = useCallback((cardId: number) => {
    setState(prev => {
      if (prev.gamePhase !== 'playing') return prev;

      const card = prev.cards.find(c => c.id === cardId);
      if (!card || card.isFlipped || card.isMatched || prev.flippedCards.length >= 2) return prev;

      const newCards = prev.cards.map(c =>
        c.id === cardId ? { ...c, isFlipped: true } : c
      );

      const newFlippedCards = [...prev.flippedCards, cardId];

      if (newFlippedCards.length === 2) {
        const [firstId, secondId] = newFlippedCards;
        const firstCard = newCards.find(c => c.id === firstId);
        const secondCard = newCards.find(c => c.id === secondId);

        if (firstCard && secondCard && firstCard.symbol === secondCard.symbol) {
          const matchedCards = newCards.map(c =>
            c.id === firstId || c.id === secondId ? { ...c, isMatched: true } : c
          );

          const newMatches = prev.matches + 1;
          const totalPairs = (gridWidth * gridHeight) / 2;

          if (newMatches >= totalPairs) {
            const completionTime = Date.now() - prev.startTime;
            const finalScore = Math.max(1000 - (prev.mistakes * 50) - Math.floor(completionTime / 1000), 100);

            const result: MiniGameResult = {
              success: true,
              score: finalScore,
              timeElapsed: completionTime,
              attempts: prev.attempts + 1,
              data: { matches: newMatches, mistakes: prev.mistakes }
            };

            setTimeout(() => onComplete(result), 500);

            return {
              ...prev,
              cards: matchedCards,
              flippedCards: [],
              matches: newMatches,
              attempts: prev.attempts + 1,
              gamePhase: 'complete',
              score: finalScore
            };
          }

          return {
            ...prev,
            cards: matchedCards,
            flippedCards: [],
            matches: newMatches,
            attempts: prev.attempts + 1
          };
        } else {
          setTimeout(() => {
            setState(prevState => ({
              ...prevState,
              cards: prevState.cards.map(c =>
                c.id === firstId || c.id === secondId ? { ...c, isFlipped: false } : c
              ),
              flippedCards: []
            }));
          }, 1000);

          return {
            ...prev,
            cards: newCards,
            flippedCards: newFlippedCards,
            attempts: prev.attempts + 1,
            mistakes: prev.mistakes + 1
          };
        }
      }

      return {
        ...prev,
        cards: newCards,
        flippedCards: newFlippedCards
      };
    });
  }, [gridWidth, gridHeight, onComplete]);

  const startGame = useCallback(() => {
    setState({
      gamePhase: 'playing',
      cards: initializeCards(),
      flippedCards: [],
      matches: 0,
      attempts: 0,
      mistakes: 0,
      startTime: Date.now(),
      score: 0
    });
  }, [initializeCards]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Memory Tile Flip</h3>
        <div className="instructions-content">
          <p>Match all pairs of cards!</p>
          <ul>
            <li>Click cards to flip them over</li>
            <li>Find matching pairs</li>
            <li>Match all pairs to win</li>
          </ul>
        </div>
        <div className="instructions-buttons">
          <button className="btn btn-primary" onClick={startGame} autoFocus>
            Start Game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="memory-tile-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Matches:</span>
          <span className="status-value">{state.matches}/{(gridWidth * gridHeight) / 2}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Attempts:</span>
          <span className="status-value">{state.attempts}</span>
        </div>
      </div>

      <div
        className="memory-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridWidth}, 1fr)`,
          gap: '0.5rem',
          maxWidth: '500px',
          margin: '2rem auto'
        }}
      >
        {state.cards.map(card => (
          <button
            key={card.id}
            className={`memory-card ${card.isFlipped || card.isMatched ? 'flipped' : ''}`}
            onClick={() => handleCardClick(card.id)}
            disabled={card.isFlipped || card.isMatched}
            style={{
              width: '100px',
              height: '100px',
              fontSize: '2rem',
              border: '2px solid #333',
              borderRadius: '8px',
              backgroundColor: card.isMatched ? '#22c55e' : card.isFlipped ? '#fff' : '#3b82f6',
              cursor: card.isFlipped || card.isMatched ? 'default' : 'pointer'
            }}
          >
            {(card.isFlipped || card.isMatched) ? card.symbol : '?'}
          </button>
        ))}
      </div>
    </div>
  );
};

export default MemoryTileFlipGame;
