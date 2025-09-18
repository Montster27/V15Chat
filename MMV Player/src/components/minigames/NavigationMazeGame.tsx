import React, { useState, useEffect, useCallback } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../../types/minigame';

interface Position {
  x: number;
  y: number;
}

interface MazeCell {
  isWall: boolean;
  isGoal: boolean;
  isStart: boolean;
  isVisited: boolean;
  hasObstacle: boolean;
}

interface NavigationState {
  maze: MazeCell[][];
  playerPosition: Position;
  goalPosition: Position;
  moves: number;
  gamePhase: 'instructions' | 'playing' | 'completed';
  score: number;
  visibilityRadius: number;
  movingObstacles: Position[];
}

const NavigationMazeGame: React.FC<MiniGameComponentProps> = ({
  minigame,
  isPaused,
  onComplete,
  onPause
}) => {
  const mazeSize = parseInt(minigame.config.mapSize || '10');
  const startPos = minigame.config.startPosition || [0, 0];
  const goalPos = minigame.config.goalPosition || [mazeSize - 1, mazeSize - 1];
  const hasMovingObstacles = minigame.config.movingObstacles || false;
  const visibilityRadius = minigame.config.visibilityRadius || mazeSize; // Full visibility by default

  const [state, setState] = useState<NavigationState>({
    maze: [],
    playerPosition: { x: startPos[0], y: startPos[1] },
    goalPosition: { x: goalPos[0], y: goalPos[1] },
    moves: 0,
    gamePhase: 'instructions',
    score: 0,
    visibilityRadius,
    movingObstacles: []
  });

  const [timeLeft, setTimeLeft] = useState<number>(minigame.timeLimit);
  const [feedback, setFeedback] = useState<string>('');

  // Generate maze using simple algorithm
  const generateMaze = useCallback((): MazeCell[][] => {
    const maze: MazeCell[][] = [];
    
    // Initialize maze with walls
    for (let y = 0; y < mazeSize; y++) {
      maze[y] = [];
      for (let x = 0; x < mazeSize; x++) {
        maze[y][x] = {
          isWall: Math.random() < 0.3, // 30% walls
          isGoal: x === goalPos[0] && y === goalPos[1],
          isStart: x === startPos[0] && y === startPos[1],
          isVisited: false,
          hasObstacle: false
        };
      }
    }

    // Ensure start and goal are not walls
    maze[startPos[1]][startPos[0]].isWall = false;
    maze[goalPos[1]][goalPos[0]].isWall = false;

    // Create a guaranteed path from start to goal using A* pathfinding
    const path = findPath(maze, startPos, goalPos);
    if (path) {
      path.forEach(([x, y]) => {
        if (maze[y] && maze[y][x]) {
          maze[y][x].isWall = false;
        }
      });
    }

    return maze;
  }, [mazeSize, startPos, goalPos]);

  // Simple A* pathfinding to ensure solvable maze
  const findPath = useCallback((maze: MazeCell[][], start: number[], goal: number[]): number[][] | null => {
    const openList: Array<{pos: number[], f: number, g: number, parent: number[] | null}> = [];
    const closedList: Set<string> = new Set();
    
    openList.push({
      pos: start,
      f: 0,
      g: 0,
      parent: null as number[] | null
    });

    while (openList.length > 0) {
      openList.sort((a, b) => a.f - b.f);
      const current = openList.shift()!;
      const [x, y] = current.pos;
      const key = `${x},${y}`;

      if (closedList.has(key)) continue;
      closedList.add(key);

      if (x === goal[0] && y === goal[1]) {
        // Reconstruct path
        const path: number[][] = [];
        let node: {pos: number[], f: number, g: number, parent: number[] | null} | null = current;
        while (node) {
          path.unshift(node.pos);
          if (node.parent) {
            node = openList.find(n => n.pos[0] === node!.parent![0] && n.pos[1] === node!.parent![1]) || null;
          } else {
            node = null;
          }
        }
        return path;
      }

      // Check neighbors
      const neighbors = [
        [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]
      ];

      for (const [nx, ny] of neighbors) {
        if (nx < 0 || nx >= mazeSize || ny < 0 || ny >= mazeSize) continue;
        if (maze[ny][nx].isWall || closedList.has(`${nx},${ny}`)) continue;

        const g = current.g + 1;
        const h = Math.abs(nx - goal[0]) + Math.abs(ny - goal[1]);
        const f = g + h;

        openList.push({
          pos: [nx, ny],
          f,
          g,
          parent: current.pos
        });
      }
    }

    return null; // No path found
  }, [mazeSize]);

  // Initialize maze
  useEffect(() => {
    if (state.gamePhase === 'instructions') {
      const maze = generateMaze();
      setState(prev => ({ ...prev, maze }));
    }
  }, [state.gamePhase, generateMaze]);

  // Timer countdown
  useEffect(() => {
    if (isPaused || state.gamePhase !== 'playing') return;
    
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

  // Moving obstacles
  useEffect(() => {
    if (!hasMovingObstacles || isPaused || state.gamePhase !== 'playing') return;

    const interval = setInterval(() => {
      setState(prev => {
        const newObstacles = prev.movingObstacles.map(obs => {
          const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          const direction = directions[Math.floor(Math.random() * directions.length)];
          const newX = Math.max(0, Math.min(mazeSize - 1, obs.x + direction[0]));
          const newY = Math.max(0, Math.min(mazeSize - 1, obs.y + direction[1]));
          
          return { x: newX, y: newY };
        });

        return { ...prev, movingObstacles: newObstacles };
      });
    }, 2000); // Move every 2 seconds

    return () => clearInterval(interval);
  }, [hasMovingObstacles, isPaused, state.gamePhase, mazeSize]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isPaused || state.gamePhase !== 'playing') return;

      let newPos = { ...state.playerPosition };
      let moved = false;

      switch (event.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          newPos.y = Math.max(0, newPos.y - 1);
          moved = true;
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          newPos.y = Math.min(mazeSize - 1, newPos.y + 1);
          moved = true;
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          newPos.x = Math.max(0, newPos.x - 1);
          moved = true;
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          newPos.x = Math.min(mazeSize - 1, newPos.x + 1);
          moved = true;
          break;
      }

      if (moved) {
        event.preventDefault();
        handleMove(newPos);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isPaused, state, mazeSize]);

  // Handle movement
  const handleMove = useCallback((newPos: Position) => {
    const cell = state.maze[newPos.y]?.[newPos.x];
    if (!cell || cell.isWall) {
      setFeedback("Can't move there - it's blocked!");
      return;
    }

    // Check for moving obstacles
    const hitObstacle = state.movingObstacles.some(obs => obs.x === newPos.x && obs.y === newPos.y);
    if (hitObstacle) {
      setFeedback("Ouch! You hit a moving obstacle!");
      return;
    }

    const newMoves = state.moves + 1;
    
    // Mark cell as visited
    const newMaze = state.maze.map(row => [...row]);
    newMaze[newPos.y][newPos.x].isVisited = true;

    setState(prev => ({
      ...prev,
      playerPosition: newPos,
      moves: newMoves,
      maze: newMaze
    }));

    // Check if goal reached
    if (newPos.x === state.goalPosition.x && newPos.y === state.goalPosition.y) {
      const score = Math.max(1000 - (newMoves * 10) + (timeLeft * 5), 100);
      setState(prev => ({ ...prev, score, gamePhase: 'completed' }));
      setFeedback('Congratulations! You reached the goal!');
      setTimeout(() => handleGameEnd(true, score), 2000);
    } else {
      setFeedback(`Moves: ${newMoves}`);
    }
  }, [state.maze, state.moves, state.movingObstacles, state.goalPosition, timeLeft]);

  // Handle cell click (for touch/mouse)
  const handleCellClick = useCallback((x: number, y: number) => {
    // Only allow movement to adjacent cells
    const dx = Math.abs(x - state.playerPosition.x);
    const dy = Math.abs(y - state.playerPosition.y);
    
    if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
      handleMove({ x, y });
    }
  }, [state.playerPosition, handleMove]);

  const handleGameEnd = useCallback((success: boolean, finalScore?: number) => {
    const result: MiniGameResult = {
      success,
      score: finalScore || state.score,
      timeElapsed: 0, // Will be calculated by overlay
      attempts: 1, // Navigation games typically have one attempt
      data: {
        moves: state.moves,
        mazeSize,
        goalReached: success
      }
    };
    
    onComplete(result);
  }, [state.score, state.moves, mazeSize, onComplete]);

  const startGame = useCallback(() => {
    setState(prev => ({ ...prev, gamePhase: 'playing' }));
    setFeedback('Navigate to the goal! Use arrow keys or WASD to move.');
  }, []);

  // Check if cell is visible
  const isCellVisible = useCallback((x: number, y: number) => {
    if (visibilityRadius >= mazeSize) return true;
    
    const dx = Math.abs(x - state.playerPosition.x);
    const dy = Math.abs(y - state.playerPosition.y);
    return Math.sqrt(dx * dx + dy * dy) <= visibilityRadius;
  }, [visibilityRadius, mazeSize, state.playerPosition]);

  if (state.gamePhase === 'instructions') {
    return (
      <div className="minigame-instructions">
        <h3>Navigation Maze</h3>
        <div className="instructions-content">
          <p>Navigate through the maze to reach the goal!</p>
          <ul>
            <li>Use arrow keys or WASD to move</li>
            <li>Avoid walls (dark squares)</li>
            <li>Reach the goal (star) as quickly as possible</li>
            {hasMovingObstacles && <li>Watch out for moving obstacles!</li>}
            {visibilityRadius < mazeSize && <li>Limited visibility - explore carefully</li>}
          </ul>
          
          <div className="game-info">
            <p><strong>Difficulty:</strong> {minigame.difficulty}</p>
            <p><strong>Time Limit:</strong> {minigame.timeLimit}s</p>
            <p><strong>Maze Size:</strong> {mazeSize}×{mazeSize}</p>
            {visibilityRadius < mazeSize && <p><strong>Visibility:</strong> {visibilityRadius} cells</p>}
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
          Begin the maze navigation challenge
        </div>
      </div>
    );
  }

  return (
    <div className="navigation-maze-game">
      <div className="game-status">
        <div className="status-item">
          <span className="status-label">Moves:</span>
          <span className="status-value">{state.moves}</span>
        </div>
        <div className="status-item">
          <span className="status-label">Score:</span>
          <span className="status-value">{state.score}</span>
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

      <div className="maze-container">
        <div 
          className="maze-grid"
          style={{ 
            gridTemplateColumns: `repeat(${mazeSize}, 1fr)`,
            gridTemplateRows: `repeat(${mazeSize}, 1fr)`
          }}
          role="grid"
          aria-label="Navigation maze"
        >
          {state.maze.map((row, y) =>
            row.map((cell, x) => {
              const isPlayer = state.playerPosition.x === x && state.playerPosition.y === y;
              const isObstacle = state.movingObstacles.some(obs => obs.x === x && obs.y === y);
              const isVisible = isCellVisible(x, y);
              
              return (
                <div
                  key={`${x}-${y}`}
                  className={`maze-cell ${cell.isWall ? 'wall' : 'path'} ${
                    cell.isGoal ? 'goal' : ''
                  } ${cell.isStart ? 'start' : ''} ${
                    cell.isVisited ? 'visited' : ''
                  } ${isPlayer ? 'player' : ''} ${
                    isObstacle ? 'obstacle' : ''
                  } ${!isVisible ? 'hidden' : ''}`}
                  onClick={() => handleCellClick(x, y)}
                  role="gridcell"
                  aria-label={`Cell ${x}, ${y} ${
                    isPlayer ? '(your position)' : 
                    cell.isGoal ? '(goal)' : 
                    cell.isStart ? '(start)' : 
                    cell.isWall ? '(wall)' : 
                    '(path)'
                  }`}
                  tabIndex={0}
                >
                  {isPlayer && <span className="player-icon">👤</span>}
                  {cell.isGoal && <span className="goal-icon">⭐</span>}
                  {cell.isStart && !isPlayer && <span className="start-icon">🏁</span>}
                  {isObstacle && <span className="obstacle-icon">⚡</span>}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="movement-hint">
        Use arrow keys or WASD to move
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

export default NavigationMazeGame;