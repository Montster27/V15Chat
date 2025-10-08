export interface StoryManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  entryArc: string;
  engineVersion?: string;
  files: {
    arcs: string;
    storylets: string;
    clues: string;
    minigames: string;
  };
  assets: {
    images: string[];
    sounds: string[];
    music: string[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface Choice {
  id: string;
  text: string;
  targetStorylet: string | null;
  requirements: Requirement[];
  hint?: string;
  minigameRef?: string;
  effect?: {
    stress?: number;
    energy?: number;
    money?: number;
    socialNet?: number;
    knowledge?: number;
  };
}

export interface Effect {
  type: 'add_clue' | 'set_flag' | 'complete_arc' | 'unlock_storylet';
  clue?: string;
  flag?: string;
  value?: boolean;
  arc?: string;
  storylet?: string;
}

export interface Requirement {
  type: 'arc_completed' | 'flag_set' | 'clue_discovered' | 'minigame_completed';
  arc?: string;
  flag?: string;
  value?: boolean;
  clue?: string;
  minigame?: string;
}

export interface Storylet {
  id: string;
  title: string;
  subtitle?: string;
  content: string;
  arc: string;
  choices: Choice[];
  effects: Effect[];
  requirements: Requirement[];
  tags: string[];
  media?: {
    type: 'image' | 'audio' | 'video';
    url: string;
    alt?: string;
    autoplay?: boolean;
  };
  clueIds?: string[];
  miniGameRef?: string;
}

export interface Arc {
  id: string;
  name: string;
  description: string;
  initialStorylet: string;
  storylets: string[];
  order: number;
  requirements: Requirement[];
}

export interface Clue {
  id: string;
  name: string;
  description: string;
  category: string;
  discoveredAt: string | null;
  relatedStorylets: string[];
  relatedClues: string[];
  hints: string[];
  miniGameRef?: string; // Reference to associated minigame
}

export interface MinigameConfig {
  puzzleType?: string;
  symbols?: string[];
  correctPattern?: string[];
  hints?: string[];
  mapSize?: string;
  startPosition?: number[];
  goalPosition?: number[];
  movingObstacles?: boolean;
  visibilityRadius?: number;
}

export interface MinigameReward {
  type: 'unlock_storylet' | 'add_clue' | 'set_flag';
  storylet?: string;
  clue?: string;
  flag?: string;
  value?: boolean;
}

export interface Minigame {
  id: string;
  name: string;
  description: string;
  type: 'puzzle' | 'navigation' | 'action';
  difficulty: 'easy' | 'medium' | 'hard';
  timeLimit: number;
  maxAttempts: number | null;
  relatedStorylets: string[];
  relatedClues: string[];
  config: MinigameConfig;
  rewards: {
    success: MinigameReward[];
    failure: MinigameReward[];
  };
}