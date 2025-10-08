import React, { useState, useCallback, useEffect } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface SortingItem {
  id: string;
  label: string;
  category: string;
  currentBin?: string;
  isCorrect: boolean;
}

interface Category {
  id: string;
  label: string;
  color?: string;
}

interface SortingState {
  gamePhase: 'instructions' | 'playing' | 'complete';
  items: SortingItem[];
  categories: Category[];
  sortedItems: number;
  wrongPlacements: number;
  startTime: number;
  timeRemaining: number;
  score: number;
  draggedItem: string | null;
}

const SortingChallengeGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const config = minigame.config as any;
  const items = config?.items ?? [];
  const categories = config?.categories ?? [];
  const timePerItem = Number(config?.timePerItem ?? 5000);
  const shufflePenalty = Number(config?.shufflePenalty ?? 1000);
  const timeLimit = timePerItem * items.length;

  const initializeItems = useCallback((): SortingItem[] => {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.map((item: any) => ({
      ...item,
      isCorrect: false
    }));
  }, [items]);

  const [state, setState] = useState<SortingState>({
    gamePhase: 'instructions',
    items: [],
    categories: [],
    sortedItems: 0,
    wrongPlacements: 0,
    startTime: 0,
    timeRemaining: timeLimit,
    score: 0,
    draggedItem: null
  });

  useEffect(() => {
    if (isPaused || state.gamePhase !== 'playing') return;

    const timer = setInterval(() => {
      setState(prev => {
        const elapsed = Date.now() - prev.startTime;
        const remaining = Math.max(0, timeLimit - elapsed);

        if (remaining <= 0) {
          handleGameEnd();
          return { ...prev, timeRemaining: 0 };
        }

        return { ...prev, timeRemaining: remaining };
      });
    }, 100);

    return () => clearInterval(timer);
  }, [isPaused, state.gamePhase, timeLimit]);

  const handleGameEnd = useCallback(() => {
    setState(prev => {
      const success = prev.sortedItems === items.length;
      const accuracy = prev.sortedItems / items.length;
      const totalTime = Date.now() - prev.startTime;
      const timeBonus = Math.max(0, timeLimit - totalTime) / 1000;
      const errorPenalty = prev.wrongPlacements * 5;
      const complexityMultiplier = categories.length / 3;

      let baseScore = accuracy * 100 * complexityMultiplier;
      if (success) {
        baseScore += timeBonus * 2;
      } else {
        baseScore *= 0.5;
      }
      const finalScore = Math.max(0, Math.round(baseScore - errorPenalty));

      const result: MiniGameResult = {
        success,
        score: finalScore,
        timeElapsed: totalTime,
        attempts: items.length,
        data: {
          sortedItems: prev.sortedItems,
          totalItems: items.length,
          accuracy,
          wrongPlacements: prev.wrongPlacements
        }
      };

      setTimeout(() => onComplete(result), 100);

      return {
        ...prev,
        gamePhase: 'complete',
        score: finalScore
      };
    });
  }, [items.length, categories.length, timeLimit, onComplete]);

  const handleDragStart = useCallback((itemId: string) => {
    setState(prev => ({ ...prev, draggedItem: itemId }));
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleDrop = useCallback((categoryId: string) => {
    setState(prev => {
      if (!prev.draggedItem) return prev;

      const itemIndex = prev.items.findIndex(item => item.id === prev.draggedItem);
      if (itemIndex === -1) return prev;

      const item = prev.items[itemIndex];
      const wasCorrectBefore = item.isCorrect;
      const isCorrectNow = item.category === categoryId;

      const newItems = prev.items.map((item, index) =>
        index === itemIndex
          ? { ...item, currentBin: categoryId, isCorrect: isCorrectNow }
          : item
      );

      let newSortedItems = prev.sortedItems;
      let newWrongPlacements = prev.wrongPlacements;

      if (!wasCorrectBefore && isCorrectNow) {
        newSortedItems++;
      } else if (wasCorrectBefore && !isCorrectNow) {
        newSortedItems--;
      }

      if (!isCorrectNow) {
        newWrongPlacements++;
      }

      const allSorted = newSortedItems === items.length;

      return {
        ...prev,
        items: newItems,
        sortedItems: newSortedItems,
        wrongPlacements: newWrongPlacements,
        draggedItem: null,
        gamePhase: allSorted ? 'complete' : 'playing'
      };
    });
  }, [items.length]);

  useEffect(() => {
    if (state.gamePhase === 'complete') {
      handleGameEnd();
    }
  }, [state.gamePhase, handleGameEnd]);

  const startGame = useCallback(() => {
    setState({
      gamePhase: 'playing',
      items: initializeItems(),
      categories: categories,
      sortedItems: 0,
      wrongPlacements: 0,
      startTime: Date.now(),
      timeRemaining: timeLimit,
      score: 0,
      draggedItem: null
    });
  }, [initializeItems, categories, timeLimit]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Sorting Challenge</h3>
        <div className="instructions-content">
          <p>Drag items into the correct categories!</p>
          <ul>
            <li>Drag each item to its matching category</li>
            <li>All items must be sorted correctly to win</li>
            <li>Wrong placements reduce your score</li>
          </ul>

          <div className="game-info">
            <p><strong>Items:</strong> {items.length}</p>
            <p><strong>Categories:</strong> {categories.length}</p>
            <p><strong>Time Limit:</strong> {Math.round(timeLimit / 1000)}s</p>
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
          </div>
        </div>

        <div className="instructions-buttons">
          <button
            className="btn btn-primary"
            onClick={startGame}
            autoFocus
          >
            Start Challenge
          </button>
        </div>
      </div>
    );
  }

  if (state.gamePhase === 'complete') {
    const accuracy = state.sortedItems / items.length;

    return (
      <div className="minigame-result">
        <h3>Challenge Complete!</h3>
        <div className="result-details">
          <p className="result-score">Score: {state.score}</p>
          <p>Sorted: {state.sortedItems}/{items.length}</p>
          <p>Accuracy: {Math.round(accuracy * 100)}%</p>
          <p>Wrong: {state.wrongPlacements}</p>
        </div>
      </div>
    );
  }

  const unsortedItems = state.items.filter(item => !item.currentBin);

  return (
    <div className="sorting-challenge-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Time:</span>
          <span className="status-value">{Math.ceil(state.timeRemaining / 1000)}s</span>
        </div>
        <div className="status-item">
          <span className="status-label">Sorted:</span>
          <span className="status-value">{state.sortedItems}/{items.length}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Wrong:</span>
          <span className="status-value">{state.wrongPlacements}</span>
        </div>
      </div>

      <div className="sorting-items-pool" style={{ margin: '1rem 0', minHeight: '100px', padding: '1rem', border: '2px dashed #9ca3af', borderRadius: '8px', backgroundColor: '#f9fafb' }}>
        <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#6b7280' }}>Items to Sort:</h4>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {unsortedItems.map(item => (
            <div
              key={item.id}
              draggable
              onDragStart={() => handleDragStart(item.id)}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#fff',
                border: '2px solid #3b82f6',
                borderRadius: '6px',
                cursor: 'grab',
                userSelect: 'none'
              }}
            >
              {item.label}
            </div>
          ))}
        </div>
      </div>

      <div className="sorting-categories" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(categories.length, 3)}, 1fr)`, gap: '1rem', margin: '1rem 0' }}>
        {state.categories.map(category => {
          const categoryItems = state.items.filter(item => item.currentBin === category.id);

          return (
            <div
              key={category.id}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(category.id)}
              style={{
                minHeight: '150px',
                padding: '1rem',
                border: '3px solid',
                borderColor: category.color ?? '#6b7280',
                borderRadius: '8px',
                backgroundColor: '#fff'
              }}
            >
              <h4 style={{ margin: '0 0 1rem 0', fontSize: '1rem', fontWeight: 'bold', color: category.color ?? '#1f2937' }}>
                {category.label}
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {categoryItems.map(item => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => handleDragStart(item.id)}
                    style={{
                      padding: '0.5rem',
                      backgroundColor: item.isCorrect ? '#dcfce7' : '#fee2e2',
                      border: '1px solid',
                      borderColor: item.isCorrect ? '#22c55e' : '#ef4444',
                      borderRadius: '4px',
                      cursor: 'grab',
                      fontSize: '0.9rem'
                    }}
                  >
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="game-controls">
        <button
          className="btn btn-secondary"
          onClick={onPause}
        >
          Pause
        </button>
      </div>
    </div>
  );
};

export default SortingChallengeGame;
