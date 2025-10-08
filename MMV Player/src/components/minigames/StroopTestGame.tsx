import React, { useState, useEffect, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface StroopState {
  gamePhase: 'instructions' | 'playing' | 'complete';
  currentWordIndex: number;
  currentColorIndex: number;
  correctResponses: number;
  incorrectResponses: number;
  stimuliShown: number;
  startTime: number;
  score: number;
}

const StroopTestGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const config = minigame.config as any;
  const duration = Number(config?.duration ?? minigame.timeLimit ?? 30);
  const delayBetweenStimuli = Number(config?.delayBetweenStimuli ?? 500);

  const colorWords = config?.colorWords ?? ['RED', 'BLUE', 'GREEN', 'YELLOW'];
  const colors = config?.colors ?? ['#ef4444', '#3b82f6', '#22c55e', '#eab308'];
  const colorNames = ['red', 'blue', 'green', 'yellow'];

  const [state, setState] = useState<StroopState>({
    gamePhase: 'instructions',
    currentWordIndex: 0,
    currentColorIndex: 0,
    correctResponses: 0,
    incorrectResponses: 0,
    stimuliShown: 0,
    startTime: 0,
    score: 0
  });

  const [timeLeft, setTimeLeft] = useState<number>(duration);
  const [feedback, setFeedback] = useState<string>('');
  const [canRespond, setCanRespond] = useState<boolean>(true);

  // Timer countdown
  useEffect(() => {
    if (isPaused || state.gamePhase !== 'playing') return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          handleGameEnd();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPaused, state.gamePhase]);

  const getRandomIndex = (max: number) => Math.floor(Math.random() * max);

  const generateNewStimulus = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentWordIndex: getRandomIndex(colorWords.length),
      currentColorIndex: getRandomIndex(colors.length)
    }));
    setCanRespond(true);
    setFeedback('');
  }, [colorWords.length, colors.length]);

  const handleGameEnd = useCallback(() => {
    setState(prev => {
      const totalResponses = prev.correctResponses + prev.incorrectResponses;
      const accuracy = totalResponses > 0 ? prev.correctResponses / totalResponses : 0;
      const success = accuracy >= 0.7 && prev.correctResponses >= 5;
      const finalScore = Math.round((prev.correctResponses * 10) + (accuracy * 100));

      const result: MiniGameResult = {
        success,
        score: finalScore,
        timeElapsed: duration * 1000,
        attempts: totalResponses,
        data: {
          correctResponses: prev.correctResponses,
          incorrectResponses: prev.incorrectResponses,
          accuracy: Math.round(accuracy * 100)
        }
      };

      setTimeout(() => onComplete(result), 100);

      return {
        ...prev,
        gamePhase: 'complete',
        score: finalScore
      };
    });
  }, [duration, onComplete]);

  const handleColorClick = useCallback((colorIndex: number) => {
    if (!canRespond || state.gamePhase !== 'playing') return;

    setCanRespond(false);

    setState(prev => {
      const isCorrect = colorIndex === prev.currentColorIndex;
      const newState = {
        ...prev,
        correctResponses: prev.correctResponses + (isCorrect ? 1 : 0),
        incorrectResponses: prev.incorrectResponses + (isCorrect ? 0 : 1),
        stimuliShown: prev.stimuliShown + 1
      };

      setFeedback(isCorrect ? '✓ Correct!' : '✗ Wrong');

      setTimeout(() => {
        generateNewStimulus();
      }, delayBetweenStimuli);

      return newState;
    });
  }, [canRespond, state.gamePhase, delayBetweenStimuli, generateNewStimulus]);

  const startGame = useCallback(() => {
    setState({
      gamePhase: 'playing',
      currentWordIndex: getRandomIndex(colorWords.length),
      currentColorIndex: getRandomIndex(colors.length),
      correctResponses: 0,
      incorrectResponses: 0,
      stimuliShown: 0,
      startTime: Date.now(),
      score: 0
    });
    setTimeLeft(duration);
    setCanRespond(true);
  }, [colorWords.length, colors.length, duration]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Stroop Test</h3>
        <div className="instructions-content">
          <p>Click the button that matches the <strong>ink color</strong>, not the word!</p>
          <ul>
            <li>Focus on the color of the text, ignore what it says</li>
            <li>Respond as quickly and accurately as possible</li>
            <li>You need 70% accuracy and at least 5 correct to pass</li>
          </ul>

          <div className="game-info">
            <p><strong>Duration:</strong> {duration}s</p>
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
    const totalResponses = state.correctResponses + state.incorrectResponses;
    const accuracy = totalResponses > 0 ? Math.round((state.correctResponses / totalResponses) * 100) : 0;

    return (
      <div className="minigame-result">
        <h3>Test Complete!</h3>
        <div className="result-details">
          <p className="result-score">Score: {state.score}</p>
          <p>Correct: {state.correctResponses}</p>
          <p>Incorrect: {state.incorrectResponses}</p>
          <p>Accuracy: {accuracy}%</p>
        </div>
      </div>
    );
  }

  return (
    <div className="stroop-test-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Time:</span>
          <span className="status-value">{timeLeft}s</span>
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

      <div className="stroop-stimulus">
        <div
          className="stroop-word"
          style={{ color: colors[state.currentColorIndex], fontSize: '3rem', fontWeight: 'bold', margin: '2rem 0' }}
        >
          {colorWords[state.currentWordIndex]}
        </div>
      </div>

      <div className="stroop-buttons">
        <p className="stroop-instruction">Click the ink color:</p>
        <div className="color-button-grid">
          {colors.map((color, index) => (
            <button
              key={index}
              className="color-button"
              onClick={() => handleColorClick(index)}
              disabled={!canRespond}
              style={{
                backgroundColor: color,
                width: '100px',
                height: '100px',
                border: '3px solid #333',
                borderRadius: '8px',
                cursor: canRespond ? 'pointer' : 'not-allowed',
                opacity: canRespond ? 1 : 0.5,
                margin: '0.5rem'
              }}
              aria-label={`${colorNames[index]} button`}
            />
          ))}
        </div>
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

export default StroopTestGame;
