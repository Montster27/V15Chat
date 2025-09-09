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
  isPaused,
  onComplete,
  onPause
}) => {
  const gridSize = Math.sqrt(minigame.config.symbols?.length || 9); // Default 3x3 grid
  const maxLevel = 8;
  const baseSequenceLength = 3;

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

  const [timeLeft, setTimeLeft] = useState<number>(minigame.timeLimit);
  const [feedback, setFeedback] = useState<string>('');

  // Generate a random sequence for the current level
  const generateSequence = useCallback((level: number): number[] => {
    const sequenceLength = baseSequenceLength + Math.floor(level / 2);
    const maxCells = gridSize * gridSize;
    const sequence: number[] = [];
    
    for (let i = 0; i < sequenceLength; i++) {
      sequence.push(Math.floor(Math.random() * maxCells));
    }
    
    return sequence;
  }, [gridSize, baseSequenceLength]);

  // Initialize game
  useEffect(() => {
    if (!isPaused && state.gamePhase === 'instructions') {
      const sequence = generateSequence(state.level);
      setState(prev => ({
        ...prev,
        sequence,
        playerSequence: [],
        currentStep: 0
      }));
    }
  }, [isPaused, generateSequence, state.level, state.gamePhase]);

  // Timer countdown
  useEffect(() => {
    if (isPaused || state.gamePhase === 'instructions') return;
    
    let timer: number;
    if (timeLeft > 0) {
      timer = setTimeout(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else {
      // Time's up
      handleGameEnd(false);
    }

    return () => clearTimeout(timer);
  }, [timeLeft, isPaused, state.gamePhase]);

  // Show pattern sequence
  const showPattern = useCallback(async () => {
    setState(prev => ({ ...prev, gamePhase: 'showing', showingPattern: true }));
    setFeedback('Watch the pattern...');

    for (let i = 0; i < state.sequence.length; i++) {
      if (isPaused) return;
      
      setState(prev => ({ ...prev, currentStep: i }));
      await new Promise(resolve => setTimeout(resolve, 800));
      
      setState(prev => ({ ...prev, currentStep: -1 }));
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    setState(prev => ({
      ...prev,
      gamePhase: 'input',
      showingPattern: false,
      currentStep: 0
    }));
    setFeedback('Now repeat the pattern!');
  }, [state.sequence, isPaused]);

  // Handle cell click
  const handleCellClick = useCallback((cellIndex: number) => {
    if (isPaused || state.gamePhase !== 'input') return;

    const newPlayerSequence = [...state.playerSequence, cellIndex];
    const isCorrect = newPlayerSequence[newPlayerSequence.length - 1] === state.sequence[newPlayerSequence.length - 1];

    setState(prev => ({
      ...prev,
      playerSequence: newPlayerSequence
    }));

    if (!isCorrect) {
      // Wrong cell clicked
      handleWrongInput();
      return;
    }

    // Check if sequence is complete
    if (newPlayerSequence.length === state.sequence.length) {
      // Level complete!
      const newScore = state.score + (state.level * 100) + (timeLeft * 10);
      const newLevel = state.level + 1;

      if (newLevel > maxLevel) {
        // Game won!
        handleGameEnd(true, newScore);
      } else {
        // Next level
        setState(prev => ({
          ...prev,
          score: newScore,
          level: newLevel,
          sequence: generateSequence(newLevel),
          playerSequence: [],
          gamePhase: 'feedback'
        }));
        
        setFeedback(`Level ${state.level} complete! Get ready for level ${newLevel}...`);
        
        setTimeout(() => {
          showPattern();
        }, 2000);
      }
    }
  }, [isPaused, state, timeLeft, maxLevel, generateSequence, showPattern]);

  const handleWrongInput = useCallback(() => {
    const newAttempts = state.attempts + 1;
    setState(prev => ({
      ...prev,
      attempts: newAttempts,
      playerSequence: [],
      gamePhase: 'feedback'
    }));

    if (newAttempts >= (minigame.maxAttempts || 3)) {
      handleGameEnd(false);
    } else {
      setFeedback(`Wrong! Try again. ${(minigame.maxAttempts || 3) - newAttempts} attempts left.`);
      setTimeout(() => {
        showPattern();
      }, 2000);
    }
  }, [state.attempts, minigame.maxAttempts, showPattern]);

  const handleGameEnd = useCallback((success: boolean, finalScore?: number) => {
    const result: MiniGameResult = {
      success,
      score: finalScore || state.score,
      timeElapsed: 0, // Will be calculated by overlay
      attempts: state.attempts,
      data: {
        level: state.level,
        maxLevel: maxLevel
      }
    };
    
    onComplete(result);
  }, [state.score, state.attempts, state.level, maxLevel, onComplete]);

  const startGame = useCallback(() => {
    setState(prev => ({ ...prev, gamePhase: 'showing' }));
    showPattern();
  }, [showPattern]);

  const renderGrid = () => {
    const cells = [];
    
    for (let i = 0; i < gridSize * gridSize; i++) {
      const isActive = state.showingPattern && state.currentStep >= 0 && state.sequence[state.currentStep] === i;
      const wasClicked = state.playerSequence.includes(i);
      
      cells.push(
        <button
          key={i}
          className={`pattern-cell ${isActive ? 'active' : ''} ${wasClicked ? 'clicked' : ''}`}
          onClick={() => handleCellClick(i)}
          disabled={state.gamePhase !== 'input'}
          aria-label={`Cell ${i + 1}`}
          aria-pressed={wasClicked}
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
        
        <button 
          className="btn btn-primary start-game"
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