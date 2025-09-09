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
    
    // First delete all storylets associated with this arc
    await db.storylets.where('arcId').equals(id).delete();
    
    // Delete the arc itself
    await db.arcs.delete(id);
    
    // Update state
    const newArcs = currentArcs.filter(a => a.id !== id);
    const newCurrentId = get().currentArcId === id 
      ? newArcs[0]?.id 
      : get().currentArcId;
      
    set({ 
      arcs: newArcs, 
      currentArcId: newCurrentId 
    });
  },
  // Selectors for publishing
  getAllArcs: async () => {
    return await db.arcs.toArray();
  },
}));