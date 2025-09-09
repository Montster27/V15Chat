import { create } from 'zustand';
import { db } from '../db/dexie';
import type { Storylet, Choice } from '../types';
import { nanoid } from 'nanoid';

type SLState = {
  storylets: Record<string, Storylet[]>; // by arcId
  selectedId?: string;
  loadForArc: (arcId: string)=>Promise<void>;
  add: (arcId: string, pos:{x:number,y:number})=>Promise<string>;
  update: (patch: Partial<Storylet> & {id:string})=>Promise<void>;
  move: (id: string, x:number, y:number)=>Promise<void>;
  setSelected: (id?:string)=>void;
  deleteStorylet: (id: string)=>Promise<void>;

  addChoice: (storyletId: string)=>Promise<string>;
  setChoiceKind: (storyletId:string, choiceId:string, kind: Choice['kind'])=>Promise<void>;
  setChoiceText: (storyletId:string, choiceId:string, text:string)=>Promise<void>;
  setChoiceTarget: (storyletId:string, choiceId:string, toId:string|null)=>Promise<void>;
  setChoiceEffect: (storyletId:string, choiceId:string, effect: NonNullable<Choice['effect']>)=>Promise<void>;
  setChoiceClue: (storyletId:string, choiceId:string, clueId:string|null)=>Promise<void>;
  setChoiceArc: (storyletId:string, choiceId:string, arcId:string|null)=>Promise<void>;

  createTargetForChoice: (storyletId:string, choiceId:string)=>Promise<string>;
  // Selectors for publishing
  getAllStorylets: () => Promise<Storylet[]>;
};

export const useStorylets = create<SLState>((set,get)=>({
  storylets: {}, selectedId: undefined,
  loadForArc: async (arcId)=>{
    const items = await db.storylets.where('arcId').equals(arcId).toArray();
    set({ storylets: { ...get().storylets, [arcId]: items }});
  },
  add: async (arcId, pos)=>{
    const id = nanoid();
    const s: Storylet = { id, arcId, title:'New Storylet', text:'', x:pos.x, y:pos.y, choices:[], clueIds:[] };
    await db.storylets.add(s);
    const list = get().storylets[arcId] ?? [];
    set({ storylets: { ...get().storylets, [arcId]: [...list, s] }, selectedId: id });
    return id;
  },
  update: async (patch)=>{
    const current = await db.storylets.get(patch.id);
    if(!current) return;
    await db.storylets.update(patch.id, patch);
    const arr = (get().storylets[current.arcId]??[]).map(s=> s.id===patch.id ? {...s, ...patch} : s);
    set({ storylets: { ...get().storylets, [current.arcId]: arr } });
  },
  move: async (id,x,y)=>{
    const s = await db.storylets.get(id); if(!s) return;
    await db.storylets.update(id, { x, y });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===id ? {...n, x, y} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },
  setSelected: (id)=> set({ selectedId: id }),
  
  deleteStorylet: async (id)=>{
    const storylet = await db.storylets.get(id);
    if (!storylet) return;
    
    // Remove from database
    await db.storylets.delete(id);
    
    // Clean up any choices that point to this deleted storylet
    const allStorylets = await db.storylets.where('arcId').equals(storylet.arcId).toArray();
    for (const s of allStorylets) {
      const hasReferencesToDeleted = s.choices.some(choice => choice.toId === id);
      if (hasReferencesToDeleted) {
        const updatedChoices = s.choices.map(choice => ({
          ...choice,
          toId: choice.toId === id ? null : choice.toId
        }));
        await db.storylets.update(s.id, { choices: updatedChoices });
      }
    }
    
    // Reload the arc to ensure UI is consistent with database
    await get().loadForArc(storylet.arcId);
    
    // Clear selection if we deleted the selected storylet
    if (get().selectedId === id) {
      set({ selectedId: undefined });
    }
  },

  addChoice: async (storyletId)=>{
    console.log('addChoice called with storyletId:', storyletId);
    const s = await db.storylets.get(storyletId); 
    if(!s) {
      console.error('Storylet not found:', storyletId);
      throw new Error('missing storylet');
    }
    
    console.log('Found storylet:', s.title, 'Current choices:', s.choices.length);
    
    const choice: Choice = { 
      id: nanoid(), 
      text: 'New choice', 
      kind: 'Link', 
      toId: null
    };
    
    console.log('Creating new choice:', choice);
    
    const next = { choices: [...s.choices, choice] };
    
    try {
      await db.storylets.update(storyletId, next);
      console.log('Database updated successfully');
    } catch (dbError) {
      console.error('Database update failed:', dbError);
      throw dbError;
    }
    
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, ...next} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
    
    console.log('State updated, new choice count:', next.choices.length);
    
    return choice.id;
  },

  setChoiceKind: async (storyletId, choiceId, kind)=>{
    const s = await db.storylets.get(storyletId); if(!s) return;
    const choices = s.choices.map(c=> c.id===choiceId ? {
      ...c,
      kind,
      // sanitize irrelevant fields when switching kind
      toId: kind==='Link' || kind==='Create' ? c.toId ?? null : null,
      effect: kind==='Effect' ? (c.effect ?? {}) : undefined,
      clueId: kind==='Clue' ? (c.clueId ?? null) : null,
      targetArcId: kind==='ArcJump' ? (c.targetArcId ?? null) : null,
    } : c);
    await db.storylets.update(storyletId, { choices });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, choices} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },
  setChoiceText: async (storyletId, choiceId, text)=>{
    const s = await db.storylets.get(storyletId); if(!s) return;
    const choices = s.choices.map(c=> c.id===choiceId ? {...c, text} : c);
    await db.storylets.update(storyletId, { choices });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, choices} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },
  setChoiceTarget: async (storyletId, choiceId, toId)=>{
    const s = await db.storylets.get(storyletId); if(!s) return;
    const choices = s.choices.map(c=> c.id===choiceId ? {...c, toId} : c);
    await db.storylets.update(storyletId, { choices });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, choices} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },

  setChoiceEffect: async (storyletId, choiceId, effect)=>{
    const s = await db.storylets.get(storyletId); if(!s) return;
    const choices = s.choices.map(c=> c.id===choiceId ? {...c, effect} : c);
    await db.storylets.update(storyletId, { choices });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, choices} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },

  setChoiceClue: async (storyletId, choiceId, clueId)=>{
    const s = await db.storylets.get(storyletId); if(!s) return;
    const choices = s.choices.map(c=> c.id===choiceId ? {...c, clueId} : c);
    await db.storylets.update(storyletId, { choices });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, choices} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },

  setChoiceArc: async (storyletId, choiceId, arcId)=>{
    const s = await db.storylets.get(storyletId); if(!s) return;
    const choices = s.choices.map(c=> c.id===choiceId ? {...c, targetArcId: arcId} : c);
    await db.storylets.update(storyletId, { choices });
    const arr = (get().storylets[s.arcId]??[]).map(n=> n.id===storyletId ? {...n, choices} : n);
    set({ storylets: { ...get().storylets, [s.arcId]: arr } });
  },

  // Create a new storylet next to the parent and connect to it
  createTargetForChoice: async (storyletId, choiceId)=>{
    const parent = await db.storylets.get(storyletId); if(!parent) throw new Error('missing parent');
    const id = nanoid();
    const s: Storylet = {
      id, arcId: parent.arcId,
      title:'New Storylet', text:'',
      x: (parent.x ?? 100) + 260, y: parent.y ?? 100,
      choices:[], clueIds:[]
    };
    await db.storylets.add(s);
    // link the choice
    const choices = (parent.choices).map(c=> c.id===choiceId ? {...c, toId: id } : c);
    await db.storylets.update(parent.id, { choices });

    // update state
    const map = get().storylets;
    const list = map[parent.arcId] ?? [];
    const updatedParent = { ...parent, choices };
    set({
      storylets: { ...map, [parent.arcId]: [...list.filter(n=>n.id!==parent.id), updatedParent, s] },
      selectedId: s.id
    });
    return id;
  },
  // Selectors for publishing
  getAllStorylets: async () => {
    return await db.storylets.toArray();
  },
}));