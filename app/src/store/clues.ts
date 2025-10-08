import { create } from 'zustand';
import { db } from '../db/dexie';
import type { Clue, Storylet } from '../types';
import { nanoid } from 'nanoid';
import { getTemplateById, getParamsForDifficulty, type DifficultyLevel } from '../config/clueTemplates';
import { useMiniGames } from './minigames';

type ClueState = {
  clues: Clue[];
  load: ()=>Promise<void>;
  create: (title:string)=>Promise<string>;
  createWithStorylets: (title:string, arcId:string, parentX?: number, parentY?: number)=>Promise<{clueId: string; successId: string; failureId: string}>;
  createInteractiveFlow: (params: {
    title: string;
    arcId: string;
    parentX?: number;
    parentY?: number;
    parentStoryletId?: string;
    interactionType: 'basic' | 'minigame';
    templateId?: string;
    difficulty?: DifficultyLevel;
    customParams?: Record<string, any>;
    existingMinigameId?: string;
    assets?: string[];
  }) => Promise<{
    clueId: string;
    successId: string;
    failureId: string;
    minigameId?: string;
    intermediateStoryletId?: string;
  }>;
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
  createWithStorylets: async (title, arcId, parentX = 120, parentY = 120) => {
    const clueId = nanoid();
    const successId = nanoid();
    const failureId = nanoid();
    
    const clue: Clue = { id: clueId, title };
    
    // Create success storylet positioned to the right and up
    const success: Storylet = {
      id: successId,
      arcId,
      title: `${title} — Success`,
      text: 'The clue was successfully discovered!',
      x: parentX + 280,
      y: parentY - 80,
      choices: [],
      clueIds: []
    };
    
    // Create failure storylet positioned to the right and down
    const failure: Storylet = {
      id: failureId,
      arcId,
      title: `${title} — Failure`,
      text: 'The clue discovery failed.',
      x: parentX + 280,
      y: parentY + 80,
      choices: [],
      clueIds: []
    };
    
    // Use a transaction to ensure all items are created together
    await db.transaction('rw', db.clues, db.storylets, async () => {
      await db.clues.add(clue);
      await db.storylets.add(success);
      await db.storylets.add(failure);
    });
    
    // Update local state
    set({ clues: [...get().clues, clue] });
    
    return { clueId, successId, failureId };
  },
  update: async (patch)=>{
    await db.clues.update(patch.id, patch);
    set({ clues: (get().clues).map(c=> c.id===patch.id ? {...c, ...patch} : c) });
  },
  
  createInteractiveFlow: async ({ title, arcId, parentX = 120, parentY = 120, interactionType, templateId, difficulty, customParams, parentStoryletId, existingMinigameId, assets }) => {
    const clueId = nanoid();
    const successId = nanoid();
    const failureId = nanoid();
    const clueChoiceId = nanoid();
    
    const clue: Clue = { id: clueId, title };
    
    // Create success storylet positioned to the right and up
    const success: Storylet = {
      id: successId,
      arcId,
      title: `${title} — Success`,
      text: interactionType === 'minigame' 
        ? 'You successfully completed the challenge!' 
        : 'The clue was successfully discovered!',
      x: parentX + 280,
      y: parentY - 80,
      choices: [],
      clueIds: []
    };
    
    // Create failure storylet positioned to the right and down
    const failure: Storylet = {
      id: failureId,
      arcId,
      title: `${title} — Failure`,
      text: interactionType === 'minigame'
        ? 'The challenge proved too difficult.'
        : 'The clue discovery failed.',
      x: parentX + 280,
      y: parentY + 80,
      choices: [],
      clueIds: []
    };
    
    let minigameId: string | undefined;
    let intermediateStoryletId: string | undefined;
    
    // Use a transaction to ensure all items are created together
    await db.transaction('rw', db.clues, db.storylets, db.minigames, async () => {
      await db.clues.add(clue);
      await db.storylets.add(success);
      await db.storylets.add(failure);
      
      // Create or reuse minigame if needed
      if (interactionType === 'minigame') {
        if (existingMinigameId) {
          // Reuse existing minigame
          minigameId = existingMinigameId;

          // Update the existing minigame's outcome targets
          await db.minigames.update(existingMinigameId, {
            successStoryletId: successId,
            failureStoryletId: failureId,
            // Add assets if provided
            assetRefs: assets && assets.length > 0 ? assets : undefined
          });

          // Create intermediate storylet that will host the minigame
          intermediateStoryletId = nanoid();
          const intermediateStorylet: Storylet = {
            id: intermediateStoryletId,
            arcId,
            title: `${title} — Challenge`,
            text: `You must complete the challenge to proceed.`,
            x: parentX + 140,
            y: parentY,
            choices: [],
            clueIds: [],
            miniGameRef: minigameId,
            hasMiniGame: true
          };

          await db.storylets.add(intermediateStorylet);

          // Update clue to reference the minigame
          await db.clues.update(clueId, { miniGameRef: minigameId });
        } else if (templateId && difficulty) {
          // Create new minigame
          const template = getTemplateById(templateId);

          console.log('🎮 Creating minigame:', {
            clueTemplateId: templateId,
            clueTemplateName: template?.name,
            minigameTemplate: template?.minigameTemplate,
            difficulty,
            hasTemplate: !!template
          });

          if (template) {
            minigameId = nanoid();
            // Use custom params if provided, otherwise use difficulty presets
            const params = customParams || getParamsForDifficulty(templateId, difficulty);

            // Create intermediate storylet that will host the minigame
            intermediateStoryletId = nanoid();
            const intermediateStorylet: Storylet = {
              id: intermediateStoryletId,
              arcId,
              title: `${title} — Challenge`,
              text: `You must complete the ${template.name} to proceed.`,
              x: parentX + 140,
              y: parentY,
              choices: [],
              clueIds: [],
              miniGameRef: minigameId,
              hasMiniGame: true
            };

            await db.storylets.add(intermediateStorylet);

            await db.minigames.add({
              id: minigameId,
              name: `${title} Challenge`,
              template: template.minigameTemplate,
              params,
              successStoryletId: successId,
              failureStoryletId: failureId,
              assetRefs: assets && assets.length > 0 ? assets : undefined
            });

            console.log('✅ Minigame created in DB:', {
              id: minigameId,
              template: template.minigameTemplate,
              params
            });

            // Update clue to reference the minigame
            await db.clues.update(clueId, { miniGameRef: minigameId });
          }
        }
      }
      
      // If parent storylet provided, add a choice that triggers this clue
      if (parentStoryletId) {
        const parentStorylet = await db.storylets.get(parentStoryletId);
        if (parentStorylet) {
          const newChoice = {
            id: clueChoiceId,
            text: `Investigate: ${title}`,
            kind: 'Clue' as const,
            toId: intermediateStoryletId || successId, // Link to minigame storylet or directly to success
            clueId: clueId
          };
          
          const updatedChoices = [...parentStorylet.choices, newChoice];
          await db.storylets.update(parentStoryletId, { choices: updatedChoices });
        }
      }
    });
    
    // Update local state
    const updatedClue = minigameId ? { ...clue, miniGameRef: minigameId } : clue;
    set({ clues: [...get().clues, updatedClue] });
    
    return { clueId, successId, failureId, minigameId, intermediateStoryletId };
  },
  
  // Selectors for publishing
  getAllClues: async () => {
    return await db.clues.toArray();
  },
}));
