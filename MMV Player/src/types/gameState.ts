export interface GameFlags {
  [key: string]: boolean | string | number;
}

export interface GameVariables {
  stress: number;
  energy: number;
  money: number;
  socialNet: number;
  knowledge: number;
}

export interface GameState {
  currentStorylet: string | null;
  currentArc: string | null;
  completedArcs: string[];
  discoveredClues: string[];
  flags: GameFlags;
  variables: GameVariables;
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