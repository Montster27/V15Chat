export interface GameFlags {
  [key: string]: boolean | string | number;
}

export interface GameState {
  currentStorylet: string | null;
  currentArc: string | null;
  completedArcs: string[];
  discoveredClues: string[];
  flags: GameFlags;
  completedMinigames: string[];
  unlockedStorylets: string[];
  history: string[];
  saveTimestamp: string;
}

export interface ContentBundle {
  manifest: import('./content').StoryManifest;
  arcs: import('./content').Arc[];
  storylets: import('./content').Storylet[];
  clues: import('./content').Clue[];
  minigames: import('./content').Minigame[];
}

export interface GameEngineState extends GameState {
  contentBundle: ContentBundle | null;
  isLoading: boolean;
  error: string | null;
}