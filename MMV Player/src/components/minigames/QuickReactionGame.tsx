import React, { useState, useEffect, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface ReactionState {
  gamePhase: 'instructions' | 'waiting' | 'ready' | 'reacting' | 'result';
  currentRound: number;
  totalRounds: number;
  reactionTimes: number[];
  currentChallenge: string;
  challengeStartTime: number;
  score: number;
  averageTime: number;
}

interface Challenge {
  type: 'color' | 'symbol' | 'direction' | 'word';
  instruction: string;
  target: string;
  options: string[];
}

const QuickReactionGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const totalRounds = 10;
  const challenges: Challenge[] = [
    {
      type: 'color',
      instruction: 'Click when you see RED',
      target: 'red',
      options: ['red', 'blue', 'green', 'yellow']
    },
    {
      type: 'symbol',
      instruction: 'Click when you see ★',
      target: '★',
      options: ['★', '●', '▲', '■']
    },
    {
      type: 'direction',
      instruction: 'Click when arrow points UP',
      target: '↑',
      options: ['↑', '↓', '←', '→']
    },
    {
      type: 'word',
      instruction: 'Click when you see GO',
      target: 'GO',
      options: ['GO', 'STOP', 'WAIT', 'MOVE']
    }
  ];

  const [state, setState] = useState<ReactionState>({
    gamePhase: 'instructions',
    currentRound: 0,
    totalRounds,
    reactionTimes: [],
    currentChallenge: '',
    challengeStartTime: 0,
    score: 0,
    averageTime: 0
  });

  const [timeLeft, setTimeLeft] = useState<number>(minigame.timeLimit);
  const [feedback, setFeedback] = useState<string>('');
  const [currentChallengeData, setCurrentChallengeData] = useState<Challenge | null>(null);
  const [displayedItem, setDisplayedItem] = useState<string>('');
  const [isTargetShown, setIsTargetShown] = useState<boolean>(false);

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

  // Start a new round
  const startNewRound = useCallback(() => {
    if (state.currentRound >= totalRounds) {
      // Game complete
      const averageTime = state.reactionTimes.reduce((sum, time) => sum + time, 0) / state.reactionTimes.length;
      const finalScore = Math.max(1000 - Math.floor(averageTime * 2), 100);
      
      setState(prev => ({
        ...prev,
        averageTime,
        score: finalScore,
        gamePhase: 'result'
      }));
      
      setTimeout(() => handleGameEnd(true, finalScore), 2000);
      return;
    }

    // Select random challenge
    const challenge = challenges[Math.floor(Math.random() * challenges.length)];
    setCurrentChallengeData(challenge);
    setFeedback(challenge.instruction);
    
    setState(prev => ({
      ...prev,
      gamePhase: 'waiting',
      currentRound: prev.currentRound + 1
    }));

    // Start the challenge sequence after a random delay
    const waitTime = 1000 + Math.random() * 3000; // 1-4 seconds
    setTimeout(() => {
      startChallengeSequence(challenge);
    }, waitTime);
  }, [state.currentRound, state.reactionTimes, totalRounds]);

  // Start the visual challenge sequence
  const startChallengeSequence = useCallback((challenge: Challenge) => {
    if (isPaused) return;

    const sequence: string[] = [];
    const numItems = 3 + Math.floor(Math.random() * 5); // 3-7 items
    const targetPosition = 1 + Math.floor(Math.random() * (numItems - 2)); // Not first or last

    // Build sequence with target at random position
    for (let i = 0; i < numItems; i++) {
      if (i === targetPosition) {
        sequence.push(challenge.target);
      } else {
        const nonTargets = challenge.options.filter(opt => opt !== challenge.target);
        sequence.push(nonTargets[Math.floor(Math.random() * nonTargets.length)]);
      }
    }

    let itemIndex = 0;
    const showNextItem = () => {
      if (itemIndex >= sequence.length || isPaused) return;

      const item = sequence[itemIndex];
      const isTarget = item === challenge.target;
      
      setDisplayedItem(item);
      setIsTargetShown(isTarget);
      
      if (isTarget) {
        setState(prev => ({ ...prev, gamePhase: 'ready', challengeStartTime: Date.now() }));
      } else {
        setState(prev => ({ ...prev, gamePhase: 'waiting' }));
      }

      itemIndex++;
      
      // Show each item for 800ms
      setTimeout(() => {
        setDisplayedItem('');
        setIsTargetShown(false);
        
        // Pause between items
        setTimeout(() => {
          if (isTarget) {
            // Wait for reaction
            setTimeout(() => {
              if (state.gamePhase === 'ready') {
                handleMissedTarget();
              }
            }, 2000); // 2 second timeout for reaction
          } else {
            showNextItem();
          }
        }, 200);
      }, 800);
    };

    showNextItem();
  }, [isPaused, state.gamePhase]);

  // Handle click/reaction
  const handleReaction = useCallback(() => {
    if (isPaused) return;

    const now = Date.now();
    
    if (state.gamePhase === 'ready' && isTargetShown) {
      // Correct reaction
      const reactionTime = now - state.challengeStartTime;
      const newReactionTimes = [...state.reactionTimes, reactionTime];
      
      setState(prev => ({
        ...prev,
        reactionTimes: newReactionTimes,
        gamePhase: 'reacting'
      }));
      
      setFeedback(`Great! ${reactionTime}ms reaction time`);
      
      setTimeout(() => {
        startNewRound();
      }, 1500);
    } else if (state.gamePhase === 'waiting' && !isTargetShown) {
      // False start
      setFeedback('Too early! Wait for the target.');
      
      setTimeout(() => {
        startNewRound();
      }, 1500);
    } else if (state.gamePhase === 'waiting' && isTargetShown) {
      // This shouldn't happen but handle it
      handleReaction();
    }
  }, [isPaused, state.gamePhase, state.challengeStartTime, state.reactionTimes, isTargetShown]);

  // Handle missed target
  const handleMissedTarget = useCallback(() => {
    setState(prev => ({ ...prev, gamePhase: 'reacting' }));
    setFeedback('Too slow! You missed the target.');
    
    setTimeout(() => {
      startNewRound();
    }, 1500);
  }, []);

  // Handle keyboard reactions
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.key === 'Enter') {
        event.preventDefault();
        handleReaction();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleReaction]);

  const handleGameEnd = useCallback((success: boolean, finalScore?: number) => {
    const result: MiniGameResult = {
      success,
      score: finalScore || state.score,
      timeElapsed: 0, // Will be calculated by overlay
      attempts: state.currentRound,
      data: {
        reactionTimes: state.reactionTimes,
        averageReactionTime: state.averageTime,
        roundsCompleted: state.currentRound
      }
    };
    
    onComplete(result);
  }, [state.score, state.currentRound, state.reactionTimes, state.averageTime, onComplete]);

  const startGame = useCallback(() => {
    setState(prev => ({ ...prev, gamePhase: 'waiting' }));
    setFeedback('Get ready...');
    startNewRound();
  }, [startNewRound]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Quick Reaction</h3>
        <div className="instructions-content">
          <p>Test your reaction speed!</p>
          <ul>
            <li>Watch for the target item to appear</li>
            <li>Click or press SPACE/ENTER as quickly as possible</li>
            <li>Don't react to non-target items</li>
            <li>Complete {totalRounds} rounds for best score</li>
          </ul>
          
          <div className="game-info">
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
            <p><strong>Time Limit:</strong> {minigame.timeLimit}s</p>
            <p><strong>Rounds:</strong> {totalRounds}</p>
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
          Begin the quick reaction challenge
        </div>
      </div>
    );
  }

  if (state.gamePhase === 'result') {
    return (
      <div className="reaction-results">
        <h3>Results</h3>
        <div className="results-summary">
          <p><strong>Average Reaction Time:</strong> {Math.round(state.averageTime)}ms</p>
          <p><strong>Best Time:</strong> {Math.min(...state.reactionTimes)}ms</p>
          <p><strong>Rounds Completed:</strong> {state.reactionTimes.length}/{totalRounds}</p>
          <p><strong>Final Score:</strong> {state.score}</p>
        </div>
        
        <div className="reaction-times">
          <h4>Reaction Times:</h4>
          <div className="times-list">
            {state.reactionTimes.map((time, index) => (
              <span key={index} className="reaction-time">
                Round {index + 1}: {time}ms
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="quick-reaction-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Round:</span>
          <span className="status-value">{state.currentRound}/{totalRounds}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Completed:</span>
          <span className="status-value">{state.reactionTimes.length}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Avg Time:</span>
          <span className="status-value">
            {state.reactionTimes.length > 0 
              ? Math.round(state.reactionTimes.reduce((sum, time) => sum + time, 0) / state.reactionTimes.length)
              : 0}ms
          </span>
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

      <div className="reaction-area">
        <div 
          className={`reaction-target ${state.gamePhase} ${isTargetShown ? 'is-target' : 'not-target'}`}
          onClick={handleReaction}
        >
          {displayedItem && (
            <div className={`displayed-item ${currentChallengeData?.type || ''}`}>
              {displayedItem}
            </div>
          )}
          
          {!displayedItem && state.gamePhase === 'waiting' && (
            <div className="waiting-indicator">
              <div className="pulse-dot"></div>
              <p>Get ready...</p>
            </div>
          )}
        </div>
        
        {currentChallengeData && (
          <div className="challenge-info">
            <p className="instruction">{currentChallengeData.instruction}</p>
            <p className="reaction-hint">Click here or press SPACE/ENTER when ready</p>
          </div>
        )}
      </div>

      <div className="reaction-progress">
        <div className="progress-bar">
          <div 
            className="progress-fill"
            style={{ width: `${(state.reactionTimes.length / totalRounds) * 100}%` }}
          ></div>
        </div>
        <div className="progress-text">
          {state.reactionTimes.length} / {totalRounds} reactions recorded
        </div>
      </div>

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

export default QuickReactionGame;