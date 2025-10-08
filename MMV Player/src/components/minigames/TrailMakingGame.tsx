import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface Target {
  id: string;
  label: string;
  x: number;
  y: number;
  order: number;
}

interface TrailState {
  gamePhase: 'instructions' | 'playing' | 'complete';
  targets: Target[];
  currentTargetIndex: number;
  connectedTargets: string[];
  errors: number;
  startTime: number;
  completionTime: number;
  score: number;
}

const TrailMakingGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const config = minigame.config as any;
  const mode = config?.mode ?? 'A';
  const targetCount = Number(config?.targetCount ?? 10);
  const targetSize = Number(config?.targetSize ?? 40);
  const penaltyPerError = Number(config?.penaltyPerError ?? 2000);
  const gridWidth = 600;
  const gridHeight = 400;

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [state, setState] = useState<TrailState>({
    gamePhase: 'instructions',
    targets: [],
    currentTargetIndex: 0,
    connectedTargets: [],
    errors: 0,
    startTime: 0,
    completionTime: 0,
    score: 0
  });

  const [feedback, setFeedback] = useState<string>('');

  const generateTargets = useCallback((): Target[] => {
    const targets: Target[] = [];
    const sequence: string[] = [];

    if (mode === 'A') {
      for (let i = 1; i <= targetCount; i++) {
        sequence.push(String(i));
      }
    } else {
      for (let i = 0; i < targetCount; i++) {
        if (i % 2 === 0) {
          sequence.push(String((i / 2) + 1));
        } else {
          const letterIndex = Math.floor(i / 2);
          sequence.push(String.fromCharCode(65 + letterIndex));
        }
      }
    }

    const positions: Array<{ x: number; y: number }> = [];
    const margin = targetSize * 2;
    const minDistance = targetSize * 2.5;

    for (let i = 0; i < targetCount; i++) {
      let x: number, y: number;
      let attempts = 0;

      do {
        x = margin + Math.random() * (gridWidth - margin * 2);
        y = margin + Math.random() * (gridHeight - margin * 2);
        attempts++;

        if (attempts > 100) {
          const cols = Math.ceil(Math.sqrt(targetCount));
          const row = Math.floor(i / cols);
          const col = i % cols;
          x = (gridWidth / (cols + 1)) * (col + 1);
          y = (gridHeight / (Math.ceil(targetCount / cols) + 1)) * (row + 1);
          break;
        }
      } while (positions.some(pos => {
        const dx = x - pos.x;
        const dy = y - pos.y;
        return Math.sqrt(dx * dx + dy * dy) < minDistance;
      }));

      positions.push({ x, y });
      targets.push({ id: `target-${i}`, label: sequence[i], x, y, order: i });
    }

    return targets;
  }, [mode, targetCount, targetSize]);

  useEffect(() => {
    if (state.gamePhase !== 'playing') return;
    drawCanvas();
  }, [state.targets, state.connectedTargets, state.currentTargetIndex]);

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, gridWidth, gridHeight);

    // Draw connections
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    for (let i = 0; i < state.connectedTargets.length - 1; i++) {
      const current = state.targets.find(t => t.id === state.connectedTargets[i]);
      const next = state.targets.find(t => t.id === state.connectedTargets[i + 1]);
      if (current && next) {
        ctx.beginPath();
        ctx.moveTo(current.x, current.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
      }
    }

    // Draw targets
    state.targets.forEach((target, index) => {
      const isCompleted = state.connectedTargets.includes(target.id);
      const isCurrent = index === state.currentTargetIndex;

      ctx.beginPath();
      ctx.arc(target.x, target.y, targetSize / 2, 0, Math.PI * 2);

      if (isCompleted) {
        ctx.fillStyle = '#22c55e';
      } else if (isCurrent) {
        ctx.fillStyle = '#eab308';
      } else {
        ctx.fillStyle = '#e5e7eb';
      }

      ctx.fill();
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#1f2937';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(target.label, target.x, target.y);
    });
  };

  const handleCanvasClick = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    if (state.gamePhase !== 'playing') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const clickedTarget = state.targets.find(target => {
      const dx = x - target.x;
      const dy = y - target.y;
      return Math.sqrt(dx * dx + dy * dy) <= targetSize / 2;
    });

    if (!clickedTarget) return;

    const expectedTarget = state.targets[state.currentTargetIndex];

    if (clickedTarget.id === expectedTarget.id) {
      setState(prev => {
        const newConnected = [...prev.connectedTargets, clickedTarget.id];
        const newIndex = prev.currentTargetIndex + 1;

        if (newIndex >= prev.targets.length) {
          const completionTime = Date.now() - prev.startTime;
          const totalTime = completionTime + (prev.errors * penaltyPerError);
          const maxAllowedErrors = Math.ceil(targetCount * 0.2);
          const success = prev.errors <= maxAllowedErrors;
          const maxTime = 120000;
          const timeScore = Math.max(0, (maxTime - totalTime) / 1000);
          const errorPenalty = prev.errors * 5;
          const finalScore = Math.max(0, Math.round(timeScore - errorPenalty));

          const result: MiniGameResult = {
            success,
            score: finalScore,
            timeElapsed: totalTime,
            attempts: targetCount,
            data: {
              errors: prev.errors,
              baseTime: completionTime,
              penaltyTime: prev.errors * penaltyPerError
            }
          };

          setTimeout(() => onComplete(result), 100);

          return {
            ...prev,
            connectedTargets: newConnected,
            currentTargetIndex: newIndex,
            gamePhase: 'complete',
            completionTime,
            score: finalScore
          };
        }

        setFeedback('✓ Correct!');
        setTimeout(() => setFeedback(''), 500);

        return {
          ...prev,
          connectedTargets: newConnected,
          currentTargetIndex: newIndex
        };
      });
    } else {
      setState(prev => ({ ...prev, errors: prev.errors + 1 }));
      setFeedback('✗ Wrong target!');
      setTimeout(() => setFeedback(''), 1000);
    }
  }, [state.gamePhase, state.targets, state.currentTargetIndex, targetCount, penaltyPerError, targetSize, onComplete]);

  const startGame = useCallback(() => {
    const targets = generateTargets();
    setState({
      gamePhase: 'playing',
      targets,
      currentTargetIndex: 0,
      connectedTargets: [],
      errors: 0,
      startTime: Date.now(),
      completionTime: 0,
      score: 0
    });
    setFeedback('');
  }, [generateTargets]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Trail Making Test</h3>
        <div className="instructions-content">
          <p>Connect the targets in order by clicking them!</p>
          <ul>
            <li><strong>Mode {mode}:</strong> {mode === 'A' ? 'Connect numbers 1→2→3...' : 'Alternate numbers and letters 1→A→2→B...'}</li>
            <li>Click the targets in the correct sequence</li>
            <li>Work as quickly and accurately as possible</li>
            <li>Wrong clicks add a {penaltyPerError / 1000}s time penalty</li>
          </ul>

          <div className="game-info">
            <p><strong>Targets:</strong> {targetCount}</p>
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
    return (
      <div className="minigame-result">
        <h3>Test Complete!</h3>
        <div className="result-details">
          <p className="result-score">Score: {state.score}</p>
          <p>Time: {Math.round(state.completionTime / 1000)}s</p>
          <p>Errors: {state.errors}</p>
          <p>Penalty: +{Math.round((state.errors * penaltyPerError) / 1000)}s</p>
        </div>
      </div>
    );
  }

  return (
    <div className="trail-making-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Progress:</span>
          <span className="status-value">{state.currentTargetIndex}/{targetCount}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Errors:</span>
          <span className="status-value">{state.errors}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Next:</span>
          <span className="status-value" style={{ fontWeight: 'bold', fontSize: '1.2rem' }}>
            {state.targets[state.currentTargetIndex]?.label || ''}
          </span>
        </div>
      </div>

      {feedback && (
        <div className="game-feedback" role="status" aria-live="polite">
          {feedback}
        </div>
      )}

      <div className="trail-canvas-container" style={{ margin: '1rem 0', display: 'flex', justifyContent: 'center' }}>
        <canvas
          ref={canvasRef}
          width={gridWidth}
          height={gridHeight}
          onClick={handleCanvasClick}
          style={{
            border: '2px solid #333',
            borderRadius: '8px',
            cursor: 'pointer',
            backgroundColor: '#f9fafb'
          }}
        />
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

export default TrailMakingGame;
