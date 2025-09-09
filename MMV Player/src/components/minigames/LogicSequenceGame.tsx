import React, { useState, useEffect, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface SequenceState {
  currentSequence: (string | number)[];
  userSequence: (string | number)[];
  sequenceType: 'numbers' | 'letters' | 'shapes' | 'colors';
  pattern: 'arithmetic' | 'fibonacci' | 'doubling' | 'alternating' | 'custom';
  level: number;
  gamePhase: 'instructions' | 'showing' | 'input' | 'feedback';
  score: number;
  attempts: number;
  hintsUsed: number;
  availableHints: string[];
}

interface SequencePattern {
  type: string;
  generate: (length: number, difficulty: number) => (string | number)[];
  hint: (sequence: (string | number)[]) => string;
  getNext: (sequence: (string | number)[]) => string | number;
}

const LogicSequenceGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const maxLevel = 8;
  const sequencesPerLevel = 3;

  const sequencePatterns: Record<string, SequencePattern> = {
    arithmetic: {
      type: 'arithmetic',
      generate: (length: number, difficulty: number) => {
        const start = Math.floor(Math.random() * 10) + 1;
        const step = Math.floor(Math.random() * (difficulty + 2)) + 1;
        const sequence: number[] = [];
        for (let i = 0; i < length; i++) {
          sequence.push(start + i * step);
        }
        return sequence;
      },
      hint: (sequence: (string | number)[]) => {
        if (sequence.length < 2) return 'Look for a pattern';
        const diff = (sequence[1] as number) - (sequence[0] as number);
        return `Each number increases by ${diff}`;
      },
      getNext: (sequence: (string | number)[]) => {
        if (sequence.length < 2) return 0;
        const diff = (sequence[1] as number) - (sequence[0] as number);
        return (sequence[sequence.length - 1] as number) + diff;
      }
    },
    fibonacci: {
      type: 'fibonacci',
      generate: (length: number) => {
        const sequence: number[] = [1, 1];
        for (let i = 2; i < length; i++) {
          sequence.push(sequence[i - 1] + sequence[i - 2]);
        }
        return sequence;
      },
      hint: () => 'Each number is the sum of the two previous numbers',
      getNext: (sequence: (string | number)[]) => {
        if (sequence.length < 2) return 0;
        return (sequence[sequence.length - 1] as number) + (sequence[sequence.length - 2] as number);
      }
    },
    doubling: {
      type: 'doubling',
      generate: (length: number) => {
        const start = Math.floor(Math.random() * 5) + 1;
        const sequence: number[] = [start];
        for (let i = 1; i < length; i++) {
          sequence.push(sequence[i - 1] * 2);
        }
        return sequence;
      },
      hint: () => 'Each number is double the previous number',
      getNext: (sequence: (string | number)[]) => {
        return (sequence[sequence.length - 1] as number) * 2;
      }
    },
    alternating: {
      type: 'alternating',
      generate: (length: number, difficulty: number) => {
        const base1 = Math.floor(Math.random() * 10) + 1;
        const base2 = Math.floor(Math.random() * 10) + 10;
        const step1 = difficulty + 1;
        const step2 = difficulty + 2;
        const sequence: number[] = [];
        
        for (let i = 0; i < length; i++) {
          if (i % 2 === 0) {
            sequence.push(base1 + Math.floor(i / 2) * step1);
          } else {
            sequence.push(base2 + Math.floor(i / 2) * step2);
          }
        }
        return sequence;
      },
      hint: () => 'The pattern alternates between two different progressions',
      getNext: (sequence: (string | number)[]) => {
        const isEven = sequence.length % 2 === 0;
        if (isEven) {
          const evenNumbers = sequence.filter((_, i) => i % 2 === 0) as number[];
          const diff = evenNumbers.length > 1 ? evenNumbers[1] - evenNumbers[0] : 1;
          return evenNumbers[evenNumbers.length - 1] + diff;
        } else {
          const oddNumbers = sequence.filter((_, i) => i % 2 === 1) as number[];
          const diff = oddNumbers.length > 1 ? oddNumbers[1] - oddNumbers[0] : 1;
          return oddNumbers[oddNumbers.length - 1] + diff;
        }
      }
    }
  };

  const [state, setState] = useState<SequenceState>({
    currentSequence: [],
    userSequence: [],
    sequenceType: 'numbers',
    pattern: 'arithmetic',
    level: 1,
    gamePhase: 'instructions',
    score: 0,
    attempts: 0,
    hintsUsed: 0,
    availableHints: []
  });

  const [timeLeft, setTimeLeft] = useState<number>(minigame.timeLimit);
  const [feedback, setFeedback] = useState<string>('');
  const [userInput, setUserInput] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);

  // Generate a new sequence
  const generateSequence = useCallback(() => {
    const patterns = Object.keys(sequencePatterns);
    const patternName = patterns[Math.floor(Math.random() * patterns.length)];
    const pattern = sequencePatterns[patternName];
    
    const baseLength = 4 + Math.floor(state.level / 2);
    const showLength = Math.max(3, baseLength - 1); // Show all but last element
    const fullSequence = pattern.generate(baseLength, state.level);
    const shownSequence = fullSequence.slice(0, showLength);
    
    const hints = [pattern.hint(shownSequence)];
    
    setState(prev => ({
      ...prev,
      currentSequence: shownSequence,
      userSequence: [],
      pattern: patternName as any,
      availableHints: hints,
      hintsUsed: 0,
      gamePhase: 'showing'
    }));
    
    setFeedback(`Level ${state.level}: Find the pattern and complete the sequence`);
    setUserInput('');
    setShowHint(false);
  }, [state.level, sequencePatterns]);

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

  // Initialize sequence when starting or advancing level
  useEffect(() => {
    if (state.gamePhase === 'showing' && state.currentSequence.length === 0) {
      generateSequence();
    }
  }, [state.gamePhase, state.currentSequence.length, generateSequence]);

  // Handle input submission
  const handleSubmit = useCallback((event: React.FormEvent) => {
    event.preventDefault();
    
    if (isPaused || state.gamePhase !== 'input') return;
    
    const input = userInput.trim();
    if (!input) return;
    
    const expectedNext = sequencePatterns[state.pattern].getNext(state.currentSequence);
    const userValue = isNaN(Number(input)) ? input.toUpperCase() : Number(input);
    const newAttempts = state.attempts + 1;
    
    if (userValue === expectedNext) {
      // Correct!
      const levelScore = (state.level * 50) + (timeLeft * 2) - (state.hintsUsed * 10);
      const newScore = state.score + Math.max(levelScore, 10);
      const newLevel = state.level + 1;
      
      setState(prev => ({
        ...prev,
        score: newScore,
        level: newLevel,
        attempts: newAttempts,
        gamePhase: 'feedback'
      }));
      
      if (newLevel > maxLevel) {
        // Game complete!
        setFeedback('Excellent! All sequences completed!');
        setTimeout(() => handleGameEnd(true, newScore), 2000);
      } else {
        setFeedback(`Correct! Moving to level ${newLevel}...`);
        setTimeout(() => {
          setState(prev => ({ ...prev, currentSequence: [], gamePhase: 'showing' }));
        }, 2000);
      }
    } else {
      // Wrong answer
      setState(prev => ({ ...prev, attempts: newAttempts }));
      
      if (newAttempts >= (minigame.maxAttempts || 3)) {
        handleGameEnd(false);
      } else {
        setFeedback(`Incorrect. Expected: ${expectedNext}. ${(minigame.maxAttempts || 3) - newAttempts} attempts left.`);
        setUserInput('');
      }
    }
  }, [isPaused, state, userInput, timeLeft, minigame.maxAttempts, sequencePatterns]);

  // Use hint
  const useHint = useCallback(() => {
    if (state.hintsUsed >= state.availableHints.length || state.gamePhase !== 'input') return;
    
    setState(prev => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
    setFeedback(`Hint: ${state.availableHints[state.hintsUsed]}`);
    setShowHint(true);
  }, [state.hintsUsed, state.availableHints, state.gamePhase]);

  // Start input phase
  const startInput = useCallback(() => {
    setState(prev => ({ ...prev, gamePhase: 'input' }));
    setFeedback('What comes next in the sequence?');
  }, []);

  const handleGameEnd = useCallback((success: boolean, finalScore?: number) => {
    const result: MiniGameResult = {
      success,
      score: finalScore || state.score,
      timeElapsed: 0, // Will be calculated by overlay
      attempts: state.attempts,
      data: {
        level: state.level,
        maxLevel: maxLevel,
        hintsUsed: state.hintsUsed
      }
    };
    
    onComplete(result);
  }, [state.score, state.attempts, state.level, state.hintsUsed, maxLevel, onComplete]);

  const startGame = useCallback(() => {
    setState(prev => ({ ...prev, gamePhase: 'showing' }));
  }, []);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Logic Sequence</h3>
        <div className="instructions-content">
          <p>Find the pattern and complete the sequence!</p>
          <ul>
            <li>Study the sequence of numbers or letters</li>
            <li>Identify the logical pattern</li>
            <li>Enter what comes next</li>
            <li>Use hints if you get stuck</li>
            <li>Complete {maxLevel} levels to win</li>
          </ul>
          
          <div className="game-info">
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
            <p><strong>Time Limit:</strong> {minigame.timeLimit}s</p>
            <p><strong>Levels:</strong> {maxLevel}</p>
            <p><strong>Max Attempts per Level:</strong> {minigame.maxAttempts || 3}</p>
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
          Begin the logic sequence challenge
        </div>
      </div>
    );
  }

  return (
    <div className="logic-sequence-game">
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

      <div className="sequence-area">
        <div className="sequence-display">
          <span className="sequence-label">Sequence:</span>
          <div className="sequence-items">
            {state.currentSequence.map((item, index) => (
              <div key={index} className="sequence-item">
                {item}
              </div>
            ))}
            <div className="sequence-item next-item">
              ?
            </div>
          </div>
        </div>

        {state.gamePhase === 'showing' && (
          <div className="sequence-study">
            <p>Study the pattern in this sequence...</p>
            <button 
              className="btn btn-primary ready-btn"
              onClick={startInput}
              aria-describedby="ready-desc"
            >
              I'm Ready
            </button>
            <div id="ready-desc" className="sr-only">
              Start entering your answer for the sequence
            </div>
          </div>
        )}

        {state.gamePhase === 'input' && (
          <form onSubmit={handleSubmit} className="sequence-input-form">
            <label htmlFor="sequence-input" className="input-label">
              What comes next?
            </label>
            <input
              id="sequence-input"
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Enter the next value..."
              className="sequence-input"
              autoFocus
              autoComplete="off"
            />
            <button type="submit" className="btn btn-primary submit-answer">
              Submit
            </button>
          </form>
        )}

        {showHint && (
          <div className="pattern-hint">
            <strong>Pattern Hint:</strong> {state.availableHints[state.hintsUsed - 1]}
          </div>
        )}
      </div>

      <div className="pattern-info">
        <div className="pattern-type">
          Pattern Type: {state.pattern.charAt(0).toUpperCase() + state.pattern.slice(1)}
        </div>
        <div className="sequence-length">
          Sequence Length: {state.currentSequence.length + 1}
        </div>
      </div>

      <div className="game-controls">
        <button 
          className="btn btn-secondary"
          onClick={useHint}
          disabled={state.hintsUsed >= state.availableHints.length || state.gamePhase !== 'input'}
          aria-describedby="hint-desc"
        >
          💡 Hint ({state.hintsUsed}/{state.availableHints.length})
        </button>
        <div id="hint-desc" className="sr-only">
          Get a hint about the sequence pattern
        </div>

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

export default LogicSequenceGame;