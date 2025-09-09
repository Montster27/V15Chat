import { create } from 'zustand';
import { db } from '../db/dexie';
import type { Clue } from '../types';
import { nanoid } from 'nanoid';

type ClueState = {
  clues: Clue[];
  load: ()=>Promise<void>;
  create: (title:string)=>Promise<string>;
  update: (patch: Partial<Clue> & {id:string})=>Promise<void>;
  // Selectors for publishing
  getAllClues: () => Promise<Clue[]>;
};

export const useClues = create<ClueState>((set,get)=>({
  clues: [],
  load: async ()=> set({ clues: await db.clues.toArray() }),
  create: async (title)=>{
    const id = nanoid(); const c: Clue = { id, title };
    await db.clues.add(c); set({ clues: [...get().clues, c] }); return id;
  },
  update: async (patch)=>{
    await db.clues.update(patch.id, patch);
    set({ clues: (get().clues).map(c=> c.id===patch.id ? {...c, ...patch} : c) });
  },
  // Selectors for publishing
  getAllClues: async () => {
    return await db.clues.toArray();
  },
}));