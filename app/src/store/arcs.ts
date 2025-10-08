import { create } from 'zustand';
import { db } from '../db/dexie';
import type { Arc } from '../types';
import { nanoid } from 'nanoid';

type ArcState = {
  arcs: Arc[];
  currentArcId?: string;
  load: () => Promise<void>;
  createArc: (name: string) => Promise<string>;
  setCurrent: (id: string)=>void;
  renameArc: (id: string, name: string)=>Promise<void>;
  deleteArc: (id: string)=>Promise<void>;
  // Selectors for publishing
  getAllArcs: () => Promise<Arc[]>;
};

export const useArcs = create<ArcState>((set,get)=>({
  arcs: [],
  currentArcId: undefined,
  load: async ()=>{
    const arcs = await db.arcs.toArray();
    set({ arcs, currentArcId: arcs[0]?.id });
  },
  createArc: async (name)=>{
    const id = nanoid();
    const now = Date.now();
    const arc: Arc = { id, name, version: 1, createdAt: now, updatedAt: now, exitStoryletIds: [] };
    await db.arcs.add(arc);
    set({ arcs: [...get().arcs, arc], currentArcId: id });
    return id;
  },
  setCurrent: (id)=> set({ currentArcId: id }),
  renameArc: async (id, name)=>{
    const now = Date.now();
    await db.arcs.update(id, { name, updatedAt: now });
    set({ arcs: get().arcs.map(a => a.id===id ? { ...a, name, updatedAt: now } : a) });
  },
  deleteArc: async (id)=>{
    const currentArcs = get().arcs;

    // Prevent deleting the last arc
    if (currentArcs.length <= 1) {
      throw new Error('Cannot delete the last arc. At least one arc must remain.');
    }

    try {
      // Step 1: Get all storylets in this arc
      const storyletsInArc = await db.storylets.where('arcId').equals(id).toArray();
      const storyletIdsInArc = new Set(storyletsInArc.map(s => s.id));

      // Step 2: Collect referenced clue and minigame IDs
      const clueIdsToCheck = new Set<string>();
      const minigameIdsToCheck = new Set<string>();

      storyletsInArc.forEach(s => {
        s.clueIds?.forEach(cId => clueIdsToCheck.add(cId));
        if (s.miniGameRef) minigameIdsToCheck.add(s.miniGameRef);
      });

      // Add minigames referenced by clues
      if (clueIdsToCheck.size > 0) {
        const clues = await db.clues.bulkGet(Array.from(clueIdsToCheck));
        clues.forEach(c => {
          if (c?.miniGameRef) minigameIdsToCheck.add(c.miniGameRef);
        });
      }

      // Step 3: Check which clues/minigames are ONLY used by this arc
      // Get all OTHER storylets not in this arc
      const otherStorylets = await db.storylets
        .where('arcId')
        .notEqual(id)
        .toArray();

      const clueIdsUsedElsewhere = new Set<string>();
      const minigameIdsUsedElsewhere = new Set<string>();

      otherStorylets.forEach(s => {
        s.clueIds?.forEach(cId => clueIdsUsedElsewhere.add(cId));
        if (s.miniGameRef) minigameIdsUsedElsewhere.add(s.miniGameRef);
      });

      // Clues to actually delete (only in this arc)
      const clueIdsToDelete = Array.from(clueIdsToCheck).filter(
        cId => !clueIdsUsedElsewhere.has(cId)
      );

      // Minigames to actually delete (only in this arc)
      const minigameIdsToDelete = Array.from(minigameIdsToCheck).filter(
        mgId => !minigameIdsUsedElsewhere.has(mgId)
      );

      // Step 4: Perform deletions in smaller batches to avoid timeout
      // Delete in batches of 50
      const batchSize = 50;

      // Delete storylets in batches
      const storyletIds = Array.from(storyletIdsInArc);
      for (let i = 0; i < storyletIds.length; i += batchSize) {
        const batch = storyletIds.slice(i, i + batchSize);
        await db.storylets.bulkDelete(batch);
      }

      // Delete clues in batches
      for (let i = 0; i < clueIdsToDelete.length; i += batchSize) {
        const batch = clueIdsToDelete.slice(i, i + batchSize);
        await db.clues.bulkDelete(batch);
      }

      // Delete minigames in batches
      for (let i = 0; i < minigameIdsToDelete.length; i += batchSize) {
        const batch = minigameIdsToDelete.slice(i, i + batchSize);
        await db.minigames.bulkDelete(batch);
      }

      // Finally delete the arc
      await db.arcs.delete(id);

      // Update state after successful deletion
      const newArcs = currentArcs.filter(a => a.id !== id);
      const newCurrentId = get().currentArcId === id
        ? newArcs[0]?.id
        : get().currentArcId;

      set({
        arcs: newArcs,
        currentArcId: newCurrentId
      });
    } catch (error) {
      console.error('Failed to delete arc:', error);
      throw error;
    }
  },
  // Selectors for publishing
  getAllArcs: async () => {
    return await db.arcs.toArray();
  },
}));