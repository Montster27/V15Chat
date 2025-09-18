// studio/src/export/exportBundle.ts
import { toPlayerStorylet, toPlayerClue, toPlayerMinigame } from './transformers';

export function exportPlayerBundle(draft: {
  manifest: any;
  arcs: any[];
  storylets: any[];
  clues: any[];
  minigames: any[];
}) {
  const manifest = {
    ...draft.manifest,
    schemaVersion: 3,
    playerSchema: 'v1',
    exportedAt: new Date().toISOString(),
  };

  const storylets = draft.storylets.map(toPlayerStorylet);
  const clues     = draft.clues.map(toPlayerClue);
  const minigames = draft.minigames.map(toPlayerMinigame);

  return { manifest, arcs: draft.arcs, storylets, clues, minigames };
}