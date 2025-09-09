import React, { useState, useEffect } from 'react';
import { Minigame, MinigameReward } from '../types/content';

interface MinigameModalProps {
  minigame: Minigame | null;
  isOpen: boolean;
  onClose: () => void;
  onComplete: (success: boolean, rewards: MinigameReward[]) => void;
}

export const MinigameModal: React.FC<MinigameModalProps> = ({
  minigame,
  isOpen,
  onClose,
  onComplete,
}) => {
  const [gameState, setGameState] = useState<'waiting' | 'playing' | 'completed'>('waiting');
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [attempts, setAttempts] = useState<number>(0);
  const [playerInput, setPlayerInput] = useState<string[]>([]);

  useEffect(() => {
    if (minigame && isOpen) {
      setGameState('waiting');
      setTimeLeft(minigame.timeLimit);
      setAttempts(0);
      setPlayerInput([]);
    }
  }, [minigame, isOpen]);

  useEffect(() => {
    let timer: number;
    if (gameState === 'playing' && timeLeft > 0) {
      timer = setTimeout(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (gameState === 'playing' && timeLeft === 0) {
      handleGameEnd(false);
    }
    return () => clearTimeout(timer);
  }, [gameState, timeLeft]);

  const startGame = () => {
    setGameState('playing');
    setTimeLeft(minigame!.timeLimit);
  };

  const handleGameEnd = (success: boolean) => {
    setGameState('completed');
    const rewards = success ? minigame!.rewards.success : minigame!.rewards.failure;
    setTimeout(() => {
      onComplete(success, rewards);
    }, 1500);
  };

  const handlePuzzleSubmit = () => {
    if (!minigame || gameState !== 'playing') return;

    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    // Check if puzzle is correct (for pattern-match type)
    if (minigame.config.puzzleType === 'pattern-match') {
      const correctPattern = minigame.config.correctPattern || [];
      const isCorrect = playerInput.length === correctPattern.length &&
        playerInput.every((symbol, index) => symbol === correctPattern[index]);

      if (isCorrect) {
        handleGameEnd(true);
        return;
      }
    }

    // Check if max attempts reached
    if (minigame.maxAttempts && newAttempts >= minigame.maxAttempts) {
      handleGameEnd(false);
      return;
    }

    // Reset for next attempt
    setPlayerInput([]);
  };

  const renderPuzzleGame = () => {
    if (!minigame || minigame.config.puzzleType !== 'pattern-match') return null;

    const symbols = minigame.config.symbols || [];
    const correctPattern = minigame.config.correctPattern || [];

    return (
      <div className="puzzle-game">
        <div className="puzzle-instructions">
          <p>Arrange the symbols in the correct order:</p>
        </div>

        <div className="symbol-selection">
          {symbols.map(symbol => (
            <button
              key={symbol}
              className="symbol-button"
              onClick={() => {
                if (playerInput.length < correctPattern.length) {
                  setPlayerInput([...playerInput, symbol]);
                }
              }}
              disabled={gameState !== 'playing'}
            >
              {symbol}
            </button>
          ))}
        </div>

        <div className="pattern-display">
          {Array.from({ length: correctPattern.length }, (_, index) => (
            <div key={index} className="pattern-slot">
              {playerInput[index] || '?'}
            </div>
          ))}
        </div>

        <div className="puzzle-actions">
          <button
            onClick={() => setPlayerInput([])}
            disabled={gameState !== 'playing' || playerInput.length === 0}
            className="clear-button"
          >
            Clear
          </button>
          <button
            onClick={handlePuzzleSubmit}
            disabled={gameState !== 'playing' || playerInput.length !== correctPattern.length}
            className="submit-button"
          >
            Submit
          </button>
        </div>

        {minigame.config.hints && (
          <div className="puzzle-hints">
            <h4>Hints:</h4>
            <ul>
              {minigame.config.hints.map((hint, index) => (
                <li key={index}>{hint}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const renderNavigationGame = () => {
    // Simplified navigation game - could be expanded
    return (
      <div className="navigation-game">
        <p>Navigation minigame would be implemented here...</p>
        <button onClick={() => handleGameEnd(true)}>Complete Navigation</button>
      </div>
    );
  };

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  if (!isOpen || !minigame) return null;

  return (
    <div className="minigame-overlay">
      <div className="minigame-modal">
        <div className="minigame-header">
          <h2>{minigame.name}</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <div className="minigame-info">
          <p className="minigame-description">{minigame.description}</p>
          <div className="minigame-stats">
            <span className="difficulty">Difficulty: {minigame.difficulty}</span>
            <span className="time-limit">Time: {formatTime(timeLeft)}</span>
            {minigame.maxAttempts && (
              <span className="attempts">
                Attempts: {attempts}/{minigame.maxAttempts}
              </span>
            )}
          </div>
        </div>

        <div className="minigame-content">
          {gameState === 'waiting' && (
            <div className="minigame-start">
              <button className="start-game-button" onClick={startGame}>
                Start Minigame
              </button>
            </div>
          )}

          {gameState === 'playing' && (
            <div className="minigame-active">
              {minigame.type === 'puzzle' && renderPuzzleGame()}
              {minigame.type === 'navigation' && renderNavigationGame()}
            </div>
          )}

          {gameState === 'completed' && (
            <div className="minigame-result">
              <h3>Minigame Complete!</h3>
              <p>Check your rewards in the story...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};