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

  // Create arc lookup map for resolving arc jumps
  const arcMap = new Map(draft.arcs.map(arc => [arc.id, arc]));

  // Create storylet lookup for finding arc entry points
  const storyletMap = new Map(draft.storylets.map(s => [s.id, s]));

  const storylets = draft.storylets.map(s => toPlayerStorylet(s, arcMap, storyletMap));
  const clues     = draft.clues.map(toPlayerClue);
  const minigames = draft.minigames.map(toPlayerMinigame);

  return { manifest, arcs: draft.arcs, storylets, clues, minigames };
}