import { SCHEMA_VERSION } from './versioning';

export type ChoiceKind = 'Effect' | 'Link' | 'Create' | 'Clue' | 'ArcJump';

export interface Choice {
  id: string;
  text: string;
  kind: ChoiceKind;
  
  // Link/Create - target storylet (same-arc)
  toId: string | null;
  
  // Effect - variable changes  
  effect?: { stress?: number; money?: number; [key: string]: number | undefined };
  
  // Clue - trigger clue
  clueId?: string | null;
  
  // ArcJump - jump to different arc
  targetArcId?: string | null;
}

export interface Storylet {
  id: string;
  arcId: string;
  title: string;
  text: string;
  x?: number;
  y?: number;
  start?: boolean;
  end?: boolean;
  conditions?: any;
  effects?: any;
  choices: Choice[];
  clueIds: string[];
  miniGameRef?: string | null;
}

export interface Arc {
  id: string;
  name: string;
  description?: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  entryStoryletId?: string;
  exitStoryletIds: string[];
}

export interface Clue {
  id: string;
  title: string;
  writeup?: string;
  keywords?: string[];
  introduction?: string;
  imagePath?: string;
  audioPath?: string;
  miniGameRef?: string | null;
}

export interface MiniGame {
  id: string;
  name: string;
  template: string;
  params: Record<string, any>;
  assetRefs?: string[];
  successStoryletId?: string;
  failureStoryletId?: string;
}

export interface BundleManifest {
  id: string;
  name: string;
  version: string;
  engineVersion: string;
  schemaVersion: string;
  createdAt: string;
  description?: string;
  author?: string;
  files: string[];
}

export interface BundlePayload {
  manifest: BundleManifest;
  arcs: Arc[];
  storylets: Storylet[];
  clues: Clue[];
  minigames: MiniGame[];
}

/**
 * Typed record mapping bundle file names to their JSON string content
 */
export interface BundleFiles {
  'manifest.json': string;
  'arcs.json': string;
  'storylets.json': string;
  'clues.json': string;
  'minigames.json': string;
  'checksums.json'?: string;
}

/**
 * Helper to create a default manifest
 */
export function createDefaultManifest(bundleId: string, bundleName: string): BundleManifest {
  return {
    id: bundleId,
    name: bundleName,
    version: '1.0.0',
    engineVersion: '1.0.0',
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
  };
}

/**
 * Helper to create an empty bundle payload
 */
export function createEmptyBundlePayload(manifest: BundleManifest): BundlePayload {
  return {
    manifest,
    arcs: [],
    storylets: [],
    clues: [],
    minigames: []
  };
}