export interface Arc {
  id: string; name: string; description?: string;
  version: number; createdAt: number; updatedAt: number;
  entryStoryletId?: string; exitStoryletIds: string[];
}

export type ChoiceKind = 'Effect' | 'Link' | 'Create' | 'Clue' | 'ArcJump';

export interface Choice {
  id: string;
  text: string;
  kind: ChoiceKind;

  // Link/Create - target storylet (same-arc)
  toId: string | null;
  // Variable effects - can be applied to ANY choice regardless of kind
  effect?: {
    stress?: number;
    energy?: number;
    money?: number;
    socialNet?: number;
    knowledge?: number;
    [k: string]: number | undefined
  };
  // Clue - trigger clue
  clueId?: string | null;
  // ArcJump - jump to different arc
  targetArcId?: string | null;
}

export interface Storylet {
  id: string; arcId: string;
  title: string; text: string;
  x?: number; y?: number; start?: boolean; end?: boolean;
  conditions?: any; effects?: any;
  choices: Choice[];
  clueIds: string[];
  hasMiniGame?: boolean;
  miniGameRef?: string | null;     // run this minigame on entering this storylet
}

export interface Clue {
  id: string; title: string; writeup?: string;
  keywords?: string[]; introduction?: string;
  imagePath?: string; audioPath?: string;
  miniGameRef?: string | null;
}

export interface MiniGame {
  id: string; name: string; template: string;
  params: Record<string, any>;
  assetRefs?: string[];
  successStoryletId?: string; failureStoryletId?: string;
}