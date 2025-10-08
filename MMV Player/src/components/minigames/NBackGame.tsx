import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface Trial {
  symbol: string;
  isTarget: boolean;
  playerResponse?: boolean;
  correct?: boolean;
}

interface NBackState {
  gamePhase: 'instructions' | 'playing' | 'complete';
  nValue: number;
  trials: Trial[];
  currentTrialIndex: number;
  correctResponses: number;
  incorrectResponses: number;
  missedTargets: number;
  falsePositives: number;
  startTime: number;
  score: number;
  currentSymbol: string;
}

const NBackGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const config = minigame.config as any;
  const nValue = Number(config?.nValue ?? 2);
  const totalTrials = Number(config?.totalTrials ?? 30);
  const stimulusDuration = Number(config?.stimulusDuration ?? 500);
  const interStimulusInterval = Number(config?.interStimulusInterval ?? 1500);
  const symbols = config?.symbols ?? ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const targetPercentage = Number(config?.targetPercentage ?? 30);

  const [state, setState] = useState<NBackState>({
    gamePhase: 'instructions',
    nValue,
    trials: [],
    currentTrialIndex: 0,
    correctResponses: 0,
    incorrectResponses: 0,
    missedTargets: 0,
    falsePositives: 0,
    startTime: 0,
    score: 0,
    currentSymbol: ''
  });

  const [feedback, setFeedback] = useState<string>('');
  const [showStimulus, setShowStimulus] = useState<boolean>(false);
  const stimulusTimerRef = useRef<number>();
  const trialTimerRef = useRef<number>();

  const generateSequence = useCallback((): string[] => {
    const sequence: string[] = [];
    const targetCount = Math.floor(totalTrials * (targetPercentage / 100));
    const targetPositions = new Set<number>();

    while (targetPositions.size < targetCount) {
      const pos = nValue + Math.floor(Math.random() * (totalTrials - nValue));
      targetPositions.add(pos);
    }

    for (let i = 0; i < totalTrials; i++) {
      if (targetPositions.has(i) && i >= nValue) {
        sequence.push(sequence[i - nValue]);
      } else {
        let symbol: string;
        do {
          symbol = symbols[Math.floor(Math.random() * symbols.length)];
        } while (i >= nValue && symbol === sequence[i - nValue]);
        sequence.push(symbol);
      }
    }

    return sequence;
  }, [totalTrials, targetPercentage, nValue, symbols]);

  const createTrials = useCallback((sequence: string[]): Trial[] => {
    return sequence.map((symbol, index) => {
      const isTarget = index >= nValue && sequence[index] === sequence[index - nValue];
      return { symbol, isTarget };
    });
  }, [nValue]);

  const advanceTrial = useCallback(() => {
    setState(prev => {
      if (prev.currentTrialIndex >= prev.trials.length) {
        return prev;
      }

      const currentTrial = prev.trials[prev.currentTrialIndex];

      if (currentTrial.playerResponse === undefined) {
        currentTrial.playerResponse = false;

        if (currentTrial.isTarget) {
          currentTrial.correct = false;
          prev.missedTargets++;
          prev.incorrectResponses++;
        } else {
          currentTrial.correct = true;
          prev.correctResponses++;
        }
      }

      const newIndex = prev.currentTrialIndex + 1;

      if (newIndex >= prev.trials.length) {
        const totalTrials = prev.trials.length;
        const accuracy = totalTrials > 0 ? prev.correctResponses / totalTrials : 0;
        const success = accuracy >= 0.7;
        const baseScore = accuracy * 100 * prev.nValue;
        const accuracyBonus = accuracy >= 0.9 ? 50 : accuracy >= 0.8 ? 25 : 0;
        const finalScore = Math.round(baseScore + accuracyBonus);

        const result: MiniGameResult = {
          success,
          score: finalScore,
          timeElapsed: Date.now() - prev.startTime,
          attempts: totalTrials,
          data: {
            nValue: prev.nValue,
            correctResponses: prev.correctResponses,
            incorrectResponses: prev.incorrectResponses,
            missedTargets: prev.missedTargets,
            falsePositives: prev.falsePositives,
            accuracy: Math.round(accuracy * 100)
          }
        };

        setTimeout(() => onComplete(result), 100);

        return {
          ...prev,
          currentTrialIndex: newIndex,
          gamePhase: 'complete',
          score: finalScore
        };
      }

      return {
        ...prev,
        currentTrialIndex: newIndex
      };
    });

    setShowStimulus(false);
    setFeedback('');
  }, [onComplete]);

  const showNextStimulus = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentSymbol: prev.trials[prev.currentTrialIndex]?.symbol || ''
    }));

    setShowStimulus(true);

    stimulusTimerRef.current = window.setTimeout(() => {
      setShowStimulus(false);
    }, stimulusDuration);

    trialTimerRef.current = window.setTimeout(() => {
      advanceTrial();
      if (state.currentTrialIndex + 1 < state.trials.length) {
        showNextStimulus();
      }
    }, stimulusDuration + interStimulusInterval);
  }, [stimulusDuration, interStimulusInterval, advanceTrial, state.currentTrialIndex, state.trials.length]);

  useEffect(() => {
    if (state.gamePhase === 'playing' && state.currentTrialIndex === 0 && state.trials.length > 0) {
      showNextStimulus();
    }

    return () => {
      if (stimulusTimerRef.current) clearTimeout(stimulusTimerRef.current);
      if (trialTimerRef.current) clearTimeout(trialTimerRef.current);
    };
  }, [state.gamePhase]);

  const handleMatchPress = useCallback(() => {
    if (state.gamePhase !== 'playing' || state.currentTrialIndex >= state.trials.length) return;

    setState(prev => {
      const currentTrial = prev.trials[prev.currentTrialIndex];
      if (currentTrial.playerResponse !== undefined) return prev;

      currentTrial.playerResponse = true;

      if (currentTrial.isTarget) {
        currentTrial.correct = true;
        prev.correctResponses++;
        setFeedback('✓ Match!');
      } else {
        currentTrial.correct = false;
        prev.falsePositives++;
        prev.incorrectResponses++;
        setFeedback('✗ No match');
      }

      return { ...prev };
    });

    setTimeout(() => setFeedback(''), 300);
  }, [state.gamePhase, state.currentTrialIndex, state.trials.length]);

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleMatchPress();
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [handleMatchPress]);

  const startGame = useCallback(() => {
    const sequence = generateSequence();
    const trials = createTrials(sequence);

    setState({
      gamePhase: 'playing',
      nValue,
      trials,
      currentTrialIndex: 0,
      correctResponses: 0,
      incorrectResponses: 0,
      missedTargets: 0,
      falsePositives: 0,
      startTime: Date.now(),
      score: 0,
      currentSymbol: ''
    });
  }, [generateSequence, createTrials, nValue]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>N-Back Test</h3>
        <div className="instructions-content">
          <p>Press SPACE or click MATCH when the current symbol matches the one {nValue} step{nValue > 1 ? 's' : ''} back!</p>
          <ul>
            <li>Watch symbols appear one at a time</li>
            <li>Remember the symbol from {nValue} step{nValue > 1 ? 's' : ''} ago</li>
            <li>Press when current matches {nValue}-back</li>
            <li>You need 70% accuracy to pass</li>
          </ul>

          <div className="game-info">
            <p><strong>N-Back Level:</strong> {nValue}</p>
            <p><strong>Trials:</strong> {totalTrials}</p>
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
          </div>
        </div>

        <div className="instructions-buttons">
          <button
            className="btn btn-primary"
            onClick={startGame}
            autoFocus
          >
            Start Test
          </button>
        </div>
      </div>
    );
  }

  if (state.gamePhase === 'complete') {
    const accuracy = state.trials.length > 0 ? Math.round((state.correctResponses / state.trials.length) * 100) : 0;

    return (
      <div className="minigame-result">
        <h3>Test Complete!</h3>
        <div className="result-details">
          <p className="result-score">Score: {state.score}</p>
          <p>Correct: {state.correctResponses}</p>
          <p>Missed: {state.missedTargets}</p>
          <p>False: {state.falsePositives}</p>
          <p>Accuracy: {accuracy}%</p>
        </div>
      </div>
    );
  }

  return (
    <div className="nback-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Trial:</span>
          <span className="status-value">{state.currentTrialIndex + 1}/{totalTrials}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Correct:</span>
          <span className="status-value">{state.correctResponses}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Wrong:</span>
          <span className="status-value">{state.incorrectResponses}</span>
        </div>
      </div>

      {feedback && (
        <div className="game-feedback" role="status" aria-live="polite">
          {feedback}
        </div>
      )}

      <div className="nback-stimulus" style={{ margin: '3rem auto', textAlign: 'center' }}>
        {showStimulus ? (
          <div
            className="stimulus-symbol"
            style={{
              fontSize: '6rem',
              fontWeight: 'bold',
              color: '#3b82f6',
              height: '8rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {state.currentSymbol}
          </div>
        ) : (
          <div style={{ height: '8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af' }}>
            +
          </div>
        )}
      </div>

      <div className="nback-controls" style={{ textAlign: 'center', margin: '2rem 0' }}>
        <button
          className="btn btn-primary"
          onClick={handleMatchPress}
          style={{ fontSize: '1.5rem', padding: '1rem 3rem' }}
        >
          MATCH (Space)
        </button>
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

export default NBackGame;
