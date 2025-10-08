import { create } from 'zustand';
import { db } from '../db/dexie';
import type { MiniGame, Storylet } from '../types';
import { nanoid } from 'nanoid';

type MGState = {
  templates: { id: string; name: string }[];
  createForClue: (opts: {
    arcId: string; 
    clueId: string; 
    baseTitle: string;
    template: string; 
    parentStoryletId?: string;
  }) => Promise<string>;
  // NEW:
  attachToStorylet: (storyletId: string, mgId: string) => Promise<void>;
  setOutcomeTargets: (mgId: string, successId: string|null, failureId: string|null) => Promise<void>;
  setParams: (mgId: string, params: Record<string,any>) => Promise<void>;
  addAssets: (mgId: string, assets: string[]) => Promise<void>;
  listByArc: (arcId: string) => Promise<MiniGame[]>;
  // Selectors for publishing
  getAllMiniGames: () => Promise<MiniGame[]>;
};

export const useMiniGames = create<MGState>(() => ({
  templates: [
    { id: 'sequence-recall', name: 'Sequence Recall' },
    { id: 'pattern-match', name: 'Pattern Match' },
    { id: 'sorting-challenge', name: 'Sorting Challenge' },
    { id: 'spot-difference', name: 'Spot the Difference' },
    { id: 'quick-reaction', name: 'Quick Reaction' },
    { id: 'logic-puzzle', name: 'Logic Puzzle' },
    { id: 'logic-cracker', name: 'Logic Cracker' },
    { id: 'memory-tile-flip', name: 'Memory Tile Flip' },
    { id: 'memory-tiles', name: 'Memory Tiles' },
    { id: 'trivia-quiz', name: 'Trivia Quiz' },
    { id: 'trivia', name: 'Trivia' },
    { id: 'spatial-cubed', name: 'Spatial Cubed' },
    { id: 'pattern-memory', name: 'Pattern Memory' },
    { id: 'stroop-test', name: 'Stroop Test' },
    { id: 'trail-making', name: 'Trail Making' },
    { id: 'n-back', name: 'N-Back Test' },
  ],

  createForClue: async ({ arcId, clueId, baseTitle, template, parentStoryletId }) => {
    // Position new nodes offset from parent if available
    let px = 120, py = 120;
    if (parentStoryletId) {
      const parent = await db.storylets.get(parentStoryletId);
      if (parent) { px = (parent.x ?? 120); py = (parent.y ?? 120); }
    }
    const successId = nanoid();
    const failureId = nanoid();

    const success: Storylet = {
      id: successId, arcId,
      title: `${baseTitle} — Success`,
      text: '',
      x: px + 280, y: py - 80,
      choices: [], clueIds: []
    };
    const failure: Storylet = {
      id: failureId, arcId,
      title: `${baseTitle} — Failure`,
      text: '',
      x: px + 280, y: py + 80,
      choices: [], clueIds: []
    };

    const mgId = nanoid();
    const mg: MiniGame = {
      id: mgId,
      name: `${baseTitle} Mini-Game`,
      template,
      params: {},
      successStoryletId: successId,
      failureStoryletId: failureId
    };

    // Transaction: add both storylets and the minigame
    await db.transaction('rw', db.storylets, db.minigames, async () => {
      await db.storylets.add(success);
      await db.storylets.add(failure);
      await db.minigames.add(mg);
    });

    return mgId;
  },

  attachToStorylet: async (storyletId, mgId) => {
    await db.storylets.update(storyletId, { miniGameRef: mgId, hasMiniGame: true });
  },

  setOutcomeTargets: async (mgId, successId, failureId) => {
    await db.minigames.update(mgId, { 
      successStoryletId: successId ?? undefined, 
      failureStoryletId: failureId ?? undefined 
    });
  },

  setParams: async (mgId, params) => { 
    await db.minigames.update(mgId, { params }); 
  },

  addAssets: async (mgId, assets) => {
    const mg = await db.minigames.get(mgId); 
    if (!mg) return;
    const set = new Set([...(mg.assetRefs ?? []), ...assets]);
    await db.minigames.update(mgId, { assetRefs: Array.from(set) });
  },

  listByArc: async (arcId) => {
    // naive: load all and filter by having outcomes in that arc (or free-floating)
    const list = await db.minigames.toArray();
    return list.filter(m => {
      // accept any; you can tighten by checking the target storylets' arc later
      return true;
    });
  },
  
  // Selectors for publishing
  getAllMiniGames: async () => {
    return await db.minigames.toArray();
  },
}));