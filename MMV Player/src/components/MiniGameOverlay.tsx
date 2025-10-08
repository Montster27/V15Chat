import React, { useState, useEffect, useCallback } from 'react';
import type { Minigame } from '../types/content';

// Game phase discriminated union
type GamePhase = 'idle' | 'ready' | 'waiting' | 'reacting' | 'loading' | 'playing' | 'paused' | 'completed' | 'failed' | 'finished';

// Mini-game templates
import PatternMemoryGame from './minigames/PatternMemoryGame';
import WordPuzzleGame from './minigames/WordPuzzleGame';
import NavigationMazeGame from './minigames/NavigationMazeGame';
import QuickReactionGame from './minigames/QuickReactionGame';
import LogicSequenceGame from './minigames/LogicSequenceGame';
import StroopTestGame from './minigames/StroopTestGame';
import TrailMakingGame from './minigames/TrailMakingGame';
import NBackGame from './minigames/NBackGame';
import MemoryTileFlipGame from './minigames/MemoryTileFlipGame';
import SortingChallengeGame from './minigames/SortingChallengeGame';

export interface MiniGameResult {
  success: boolean;
  score: number;
  timeElapsed: number;
  attempts: number;
  data?: Record<string, any>;
}

interface MiniGameOverlayProps {
  isOpen: boolean;
  minigame: Minigame | null;
  onClose: (result: MiniGameResult | null) => void;
}

const MiniGameOverlay: React.FC<MiniGameOverlayProps> = ({
  isOpen,
  minigame,
  onClose
}) => {
  const [gameState, setGameState] = useState<GamePhase>('loading');
  const [result, setResult] = useState<MiniGameResult | null>(null);
  const [startTime, setStartTime] = useState<number>(0);

  // Lock background interactions when overlay is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.setAttribute('data-minigame-active', 'true');
    } else {
      document.body.style.overflow = '';
      document.body.removeAttribute('data-minigame-active');
    }

    return () => {
      document.body.style.overflow = '';
      document.body.removeAttribute('data-minigame-active');
    };
  }, [isOpen]);

  // ESC key handling for desktop
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        handlePause();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, gameState]);

  // Initialize game when opened
  useEffect(() => {
    if (isOpen && minigame) {
      setGameState('loading');
      setResult(null);
      setStartTime(Date.now());
      
      // Small delay to show loading state
      setTimeout(() => {
        setGameState('playing');
      }, 500);
    }
  }, [isOpen, minigame]);

  const handlePause = useCallback(() => {
    if (gameState === 'playing') {
      setGameState('paused');
    } else if (gameState === 'paused') {
      setGameState('playing');
    }
  }, [gameState]);

  const handleGameComplete = useCallback((gameResult: MiniGameResult) => {
    const finalResult = {
      ...gameResult,
      timeElapsed: Date.now() - startTime
    };
    
    setResult(finalResult);
    setGameState(finalResult.success ? 'completed' : 'failed');
    
    // Note: Autosave is now handled by useGameState.completeMinigame()
    // when the parent component calls that function
  }, [startTime]);

  const handleClose = useCallback(() => {
    onClose(result);
  }, [result, onClose]);

  const handleForceClose = useCallback(() => {
    onClose(null); // null indicates abandoned/cancelled
  }, [onClose]);

  if (!isOpen || !minigame) {
    return null;
  }

  const renderMiniGame = () => {
    if (gameState === 'loading') {
      return (
        <div className="minigame-loading" role="status" aria-live="polite">
          <div className="loading-spinner" aria-hidden="true"></div>
          <p className="loading-text">Loading {minigame.name}...</p>
        </div>
      );
    }

    if (gameState === 'paused') {
      return (
        <div className="minigame-paused">
          <div className="pause-overlay">
            <h3>Game Paused</h3>
            <p>The game is paused. Click Resume to continue.</p>
            <div className="pause-actions">
              <button 
                className="btn btn-primary"
                onClick={handlePause}
                aria-describedby="resume-desc"
              >
                Resume
              </button>
              <div id="resume-desc" className="sr-only">
                Resume the mini-game where you left off
              </div>
              
              <button 
                className="btn btn-secondary"
                onClick={handleForceClose}
                aria-describedby="quit-desc"
              >
                Quit Game
              </button>
              <div id="quit-desc" className="sr-only">
                Exit the mini-game without saving progress
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (gameState === 'completed' || gameState === 'failed') {
      return (
        <div className="minigame-result">
          <div className="result-overlay">
            <h3 className={`result-title ${gameState}`}>
              {gameState === 'completed' ? 'Success!' : 'Game Over'}
            </h3>
            
            {result && (
              <div className="result-details">
                <p className="result-score">Score: {result.score}</p>
                <p className="result-time">Time: {Math.round(result.timeElapsed / 1000)}s</p>
                <p className="result-attempts">Attempts: {result.attempts}</p>
              </div>
            )}
            
            <button 
              className="btn btn-primary result-continue"
              onClick={handleClose}
              aria-describedby="continue-desc"
              autoFocus
            >
              Continue Story
            </button>
            <div id="continue-desc" className="sr-only">
              Return to the story with your mini-game result
            </div>
          </div>
        </div>
      );
    }

    // Render the appropriate mini-game based on type
    const gameProps = {
      minigame,
      isPaused: false, // Already handled above, so always false here
      onComplete: handleGameComplete,
      onPause: handlePause
    };

    switch (minigame.type) {
      case 'puzzle':
        if (minigame.config.puzzleType === 'pattern-memory') {
          return <PatternMemoryGame {...gameProps} />;
        } else if (minigame.config.puzzleType === 'word-puzzle') {
          return <WordPuzzleGame {...gameProps} />;
        } else if (minigame.config.puzzleType === 'logic-sequence') {
          return <LogicSequenceGame {...gameProps} />;
        } else if (minigame.config.puzzleType === 'memory-tile-flip') {
          return <MemoryTileFlipGame {...gameProps} />;
        } else if (minigame.config.puzzleType === 'sorting-challenge') {
          return <SortingChallengeGame {...gameProps} />;
        }
        break;

      case 'navigation':
        return <NavigationMazeGame {...gameProps} />;

      case 'action':
        return <QuickReactionGame {...gameProps} />;

      case 'cognitive':
        if (minigame.config.cognitiveType === 'stroop-test') {
          return <StroopTestGame {...gameProps} />;
        } else if (minigame.config.cognitiveType === 'trail-making') {
          return <TrailMakingGame {...gameProps} />;
        } else if (minigame.config.cognitiveType === 'n-back') {
          return <NBackGame {...gameProps} />;
        }
        break;

      default:
        return (
          <div className="minigame-error">
            <h3>Unknown Game Type</h3>
            <p>This mini-game type is not supported: {minigame.type}</p>
            <button className="btn btn-primary" onClick={handleForceClose}>
              Continue Story
            </button>
          </div>
        );
    }

    return (
      <div className="minigame-error">
        <h3>Game Not Found</h3>
        <p>The requested mini-game could not be loaded.</p>
        <button className="btn btn-primary" onClick={handleForceClose}>
          Continue Story
        </button>
      </div>
    );
  };

  return (
    <div 
      className="minigame-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigame-title"
      aria-describedby="minigame-description"
    >
      <div className="minigame-backdrop" onClick={handlePause}></div>
      
      <div className="minigame-container">
        <header className="minigame-header">
          <h2 id="minigame-title" className="minigame-title">
            {minigame.name}
          </h2>
          <p id="minigame-description" className="minigame-description">
            {minigame.description}
          </p>
          
          <div className="minigame-meta">
            <span className="minigame-difficulty difficulty-{minigame.difficulty}">
              {minigame.difficulty.charAt(0).toUpperCase() + minigame.difficulty.slice(1)}
            </span>
            {minigame.timeLimit > 0 && (
              <span className="minigame-time-limit">
                Time Limit: {minigame.timeLimit}s
              </span>
            )}
          </div>
          
          <button 
            className="minigame-close"
            onClick={handlePause}
            aria-label="Pause game"
            title="Pause game (ESC)"
          >
            ⏸️
          </button>
        </header>
        
        <main className="minigame-content">
          {renderMiniGame()}
        </main>
      </div>
    </div>
  );
};

export default MiniGameOverlay;