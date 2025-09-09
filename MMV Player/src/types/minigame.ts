import type { Minigame } from './content';

export interface MiniGameResult {
  success: boolean;
  score: number;
  timeElapsed: number;
  attempts: number;
  data?: Record<string, any>;
}

export interface MiniGameComponentProps {
  minigame: Minigame;
  isPaused: boolean;
  onComplete: (result: MiniGameResult) => void;
  onPause: () => void;
}