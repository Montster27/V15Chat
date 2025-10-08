import React, { useState, useEffect, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface PatternMemoryState {
  sequence: number[];
  playerSequence: number[];
  currentStep: number;
  showingPattern: boolean;
  gamePhase: 'instructions' | 'showing' | 'input' | 'feedback';
  attempts: number;
  score: number;
  level: number;
}

const PatternMemoryGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  onComplete,
  onPause
}) => {
  const config = minigame.config as any;
  const timeLimit = Number(config?.timeLimit ?? minigame.timeLimit ?? 60);
  const gridSize = Number(config?.gridSize ?? 4);
  const sequenceLength = Number(config?.sequenceLength ?? Math.min(8, gridSize * gridSize));
  const maxLevel = 8;

  const [state, setState] = useState<PatternMemoryState>({
    sequence: [],
    playerSequence: [],
    currentStep: 0,
    showingPattern: false,
    gamePhase: 'instructions',
    attempts: 0,
    score: 0,
    level: 1
  });

  const [timeLeft, setTimeLeft] = useState<number>(timeLimit);
  const [feedback, setFeedback] = useState<string>('');
  const [isGamePaused, setIsGamePaused] = useState(false);
  const timersRef = React.useRef<number[]>([]);
  const clearTimers = useCallback(() => {
    timersRef.current.forEach(id => clearTimeout(id));
    timersRef.current = [];
  }, []);

  // Generate a random sequence for the current level
  const generateSequence = useCallback((seqLength: number, grid: number): number[] => {
    const maxCells = grid * grid;
    const sequence: number[] = [];

    for (let i = 0; i < seqLength; i++) {
      sequence.push(Math.floor(Math.random() * maxCells));
    }

    return sequence;
  }, []);

  // MUST be declared before any effect that references it:
  const handleGameEnd = useCallback((success: boolean, finalScore?: number) => {
    const result: MiniGameResult = {
      success,
      score: finalScore ?? state.score,
      timeElapsed: 0,
      attempts: state.attempts,
      data: { level: state.level, maxLevel }
    };
    onComplete(result);
  }, [state.score, state.attempts, state.level, maxLevel, onComplete]);

  // Timer countdown — references handleGameEnd (declared above)
  useEffect(() => {
    if (isGamePaused || state.gamePhase === 'instructions') return;

    let timer: number | undefined;
    if (timeLeft > 0) {
      timer = window.setTimeout(() => setTimeLeft(prev => prev - 1), 1000);
      timersRef.current.push(timer);
    } else {
      // Time's up
      handleGameEnd(false);
    }

    return () => {
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [timeLeft, isGamePaused, state.gamePhase, handleGameEnd]);

  // Handle wrong input
  const handleWrongInput = useCallback(() => {
    setState(prev => {
      const newAttempts = prev.attempts + 1;

      if (newAttempts >= (minigame.maxAttempts || 3)) {
        handleGameEnd(false);
        return {
          ...prev,
          attempts: newAttempts,
          playerSequence: [],
          gamePhase: 'feedback'
        };
      } else {
        setFeedback(`Wrong! Try again. ${(minigame.maxAttempts || 3) - newAttempts} attempts left.`);
        const id = window.setTimeout(() => {
          setState(prev => ({ ...prev, gamePhase: 'showing' }));
        }, 2000);
        timersRef.current.push(id);

        return {
          ...prev,
          attempts: newAttempts,
          playerSequence: [],
          gamePhase: 'feedback'
        };
      }
    });
  }, [minigame.maxAttempts, handleGameEnd]);

  // Handle cell click
  const handleCellClick = useCallback((cellIndex: number) => {
    console.log('[PatternMemory] Cell clicked:', cellIndex, 'paused:', isGamePaused);
    if (isGamePaused) return;

    setState(prev => {
      console.log('[PatternMemory] Current phase:', prev.gamePhase);
      if (prev.gamePhase !== 'input') {
        console.log('[PatternMemory] Not in input phase, ignoring click');
        return prev;
      }

      const newPlayerSequence = [...prev.playerSequence, cellIndex];
      const isCorrect = newPlayerSequence[newPlayerSequence.length - 1] === prev.sequence[newPlayerSequence.length - 1];

      if (!isCorrect) {
        // Wrong cell clicked - trigger wrong input handling
        setTimeout(() => handleWrongInput(), 0);
        return { ...prev, playerSequence: newPlayerSequence };
      }

      // Check if sequence is complete
      if (newPlayerSequence.length === prev.sequence.length) {
        // Level complete!
        const newScore = prev.score + (prev.level * 100) + (timeLeft * 10);
        const newLevel = prev.level + 1;

        if (newLevel > maxLevel) {
          // Game won!
          handleGameEnd(true, newScore);
          return { ...prev, playerSequence: newPlayerSequence };
        } else {
          // Next level
          setFeedback(`Level ${prev.level} complete! Get ready for level ${newLevel}...`);

          const id = window.setTimeout(() => {
            setState(prev => ({ ...prev, gamePhase: 'showing' }));
          }, 2000);
          timersRef.current.push(id);

          return {
            ...prev,
            score: newScore,
            level: newLevel,
            sequence: generateSequence(sequenceLength + Math.floor((newLevel - 1) / 2), gridSize),
            playerSequence: [],
            gamePhase: 'feedback'
          };
        }
      }

      return { ...prev, playerSequence: newPlayerSequence };
    });
  }, [isGamePaused, timeLeft, maxLevel, handleGameEnd, sequenceLength, gridSize, handleWrongInput, generateSequence]);

  const startGame = useCallback(() => {
    // 1) hard reset timers and pause
    clearTimers();
    setIsGamePaused(false);

    // 2) seed countdown
    setTimeLeft(timeLimit);

    // 3) create a fresh sequence
    const seq = generateSequence(sequenceLength, gridSize);

    // 4) advance state to "showing"
    setState(prev => ({
      ...prev,
      gamePhase: 'showing',
      level: 1,
      attempts: 0,
      score: 0,
      sequence: seq,
      playerSequence: [],
    }));
  }, [clearTimers, timeLimit, sequenceLength, gridSize]);

  const handleBackToStory = useCallback(() => {
    // Create a cancelled result
    const cancelledResult: MiniGameResult = {
      success: false,
      score: 0,
      timeElapsed: 0,
      attempts: 0,
      data: { cancelled: true }
    };
    onComplete(cancelledResult);
  }, [onComplete]);

  // Playback effect: when phase becomes "showing", animate the sequence then switch to "input"
  useEffect(() => {
    if (state.gamePhase !== 'showing') return;

    // Guard: if sequence is missing, create one (shouldn't happen but keeps it safe)
    if (!state.sequence || state.sequence.length === 0) {
      const regen = generateSequence(sequenceLength, gridSize);
      setState(prev => ({ ...prev, sequence: regen }));
      return;
    }

    setFeedback('Watch the pattern...');
    setState(prev => ({ ...prev, showingPattern: true, currentStep: -1 }));

    // Capture sequence length for closure
    const sequenceToShow = [...state.sequence];
    const seqLength = sequenceToShow.length;

    // Animate cells in order; record timers so we can clear on unmount/phase change
    const timers: number[] = [];
    let i = 0;

    const playNext = () => {
      if (i >= seqLength) {
        // Done showing → go to input
        console.log('[PatternMemory] Animation complete, switching to input phase');
        setState(prev => ({
          ...prev,
          gamePhase: 'input',
          showingPattern: false,
          currentStep: 0
        }));
        setFeedback('Now repeat the pattern!');
        return;
      }

      setState(prev => ({ ...prev, currentStep: i }));

      // Flash cell, then move to next after gap
      const hideTimer = window.setTimeout(() => {
        setState(prev => ({ ...prev, currentStep: -1 }));
        const nextTimer = window.setTimeout(() => {
          i++;
          playNext();
        }, 200);
        timers.push(nextTimer);
      }, 600);
      timers.push(hideTimer);
    };

    const startTimer = window.setTimeout(playNext, 500);
    timers.push(startTimer);

    return () => {
      timers.forEach(t => clearTimeout(t));
    };
  }, [state.gamePhase, state.sequence, gridSize, sequenceLength, generateSequence]);

  const renderGrid = () => {
    const cells = [];
    
    for (let i = 0; i < gridSize * gridSize; i++) {
      const isActive = state.showingPattern && state.currentStep >= 0 && state.sequence[state.currentStep] === i;
      const wasClicked = state.playerSequence.includes(i);
      
      cells.push(
        <button
          key={i}
          className={`pattern-cell ${isActive ? 'active' : ''} ${wasClicked ? 'clicked' : ''}`}
          onClick={() => {
            console.log('[PatternMemory] Button onClick fired for cell', i);
            handleCellClick(i);
          }}
          tabIndex={state.gamePhase === 'input' ? 0 : -1}
          aria-label={`Cell ${i + 1}`}
          aria-pressed={wasClicked}
          aria-disabled={state.gamePhase !== 'input'}
        >
          <span className="cell-number">{i + 1}</span>
        </button>
      );
    }
    
    return (
      <div 
        className="pattern-grid"
        style={{ 
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gridTemplateRows: `repeat(${gridSize}, 1fr)`
        }}
        role="grid"
        aria-label="Pattern memory grid"
      >
        {cells}
      </div>
    );
  };

  // Keyboard accessibility: allow numeric keys 1..N to select cells during input
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (state.gamePhase !== 'input' || isGamePaused) return;
      const key = e.key;
      const num = parseInt(key, 10);
      if (!isNaN(num)) {
        const index = num - 1;
        if (index >= 0 && index < gridSize * gridSize) {
          e.preventDefault();
          handleCellClick(index);
        }
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [state.gamePhase, isGamePaused, gridSize, handleCellClick]);

  // Cleanup timers on unmount
  useEffect(() => clearTimers, [clearTimers]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Pattern Memory</h3>
        <div className="instructions-content">
          <p>Remember and repeat the pattern shown on the grid.</p>
          <ul>
            <li>Watch the sequence of highlighted cells</li>
            <li>Click the cells in the same order</li>
            <li>Complete {maxLevel} levels to win</li>
            <li>You have {minigame.maxAttempts || 3} attempts per level</li>
          </ul>
          
          <div className="game-info">
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
            <p><strong>Time Limit:</strong> {minigame.timeLimit}s</p>
            <p><strong>Grid Size:</strong> {gridSize}×{gridSize}</p>
          </div>
        </div>

        <div className="instructions-buttons" style={{position: 'relative', zIndex: 1000}}>
          <button
            type="button"
            className="btn btn-secondary back-button"
            style={{pointerEvents: 'auto', position: 'relative', zIndex: 1001}}
            onClick={handleBackToStory}
            aria-describedby="back-desc"
          >
            ← Back to Story
          </button>
          <div id="back-desc" className="sr-only">
            Return to the story without playing the mini-game
          </div>

          <button
            type="button"
            className="btn btn-primary start-game"
            style={{pointerEvents: 'auto', position: 'relative', zIndex: 1001}}
            onClick={startGame}
            autoFocus
            aria-describedby="start-desc"
          >
            Start Game
          </button>
          <div id="start-desc" className="sr-only">
            Begin the pattern memory challenge
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pattern-memory-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Level:</span>
          <span className="status-value">{state.level}/{maxLevel}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Score:</span>
          <span className="status-value">{state.score}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Attempts:</span>
          <span className="status-value">{state.attempts}/{minigame.maxAttempts || 3}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Time:</span>
          <span className="status-value time-critical">{timeLeft}s</span>
        </div>
      </div>

      {feedback && (
        <div className="game-feedback" role="status" aria-live="polite">
          {feedback}
        </div>
      )}

      <div className="sequence-info">
        <span className="sequence-label">Sequence length:</span>
        <span className="sequence-value">{state.sequence.length}</span>
        <div className="sequence-progress">
          <div 
            className="sequence-progress-bar"
            style={{ width: `${(state.playerSequence.length / state.sequence.length) * 100}%` }}
          ></div>
        </div>
      </div>

      {renderGrid()}

      <div className="game-controls">
        <button 
          className="btn btn-secondary"
          onClick={onPause}
          aria-describedby="pause-desc"
        >
          Pause
        </button>
        <div id="pause-desc" className="sr-only">
          Pause the game
        </div>
      </div>
    </div>
  );
};

export default PatternMemoryGame;