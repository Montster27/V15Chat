import { create } from 'zustand';
import { db } from '../db/dexie';
import type { Choice } from '../types';
import { GameEngine } from '../runtime/GameEngine';
import { NavigationEngine } from '../runtime/NavigationEngine';

type Vars = Record<string, number>;

type RuntimeState = {
  currentArcId?: string;
  currentStoryletId?: string;
  vars: Vars;
  journalClueIds: string[];
  pendingMiniGameId?: string;
  
  // Enhanced with GameEngine and NavigationEngine
  gameEngine?: GameEngine;
  navigationEngine?: NavigationEngine;
  useGameEngine: boolean;

  start: (arcId?: string) => Promise<void>;
  choose: (choice: Choice) => Promise<void>;
  launchMiniGame: (mgId: string) => Promise<void>;
  resolveMiniGame: (success: boolean) => Promise<void>;
  
  // Playtest enhancements
  setCustomVars: (newVars: Vars) => void;
  resetToDefaults: () => void;
  addClue: (clueId: string) => void;
  removeClue: (clueId: string) => void;
  
  // Enhanced navigation methods
  makeChoice: (choice: Choice, fromStoryletId: string) => Promise<boolean>;
  navigateToStorylet: (storyletId: string) => Promise<boolean>;
  navigateBack: (steps?: number) => Promise<boolean>;
  getPossibleDestinations: () => Promise<Array<{
    storylet: any;
    choice: Choice;
    accessible: boolean;
    blockedBy?: string;
  }>>;
  
  // GameEngine methods
  initializeGameEngine: () => void;
  getGameEngineState: () => any;
  syncToGameEngine: () => Promise<void>;
  syncFromGameEngine: () => void;
};

export const useRuntime = create<RuntimeState>((set, get) => ({
  currentArcId: undefined,
  currentStoryletId: undefined,
  vars: { stress: 0, energy: 100, money: 100, socialNet: 50, knowledge: 0 },
  journalClueIds: [],
  pendingMiniGameId: undefined,
  
  // GameEngine and NavigationEngine integration
  gameEngine: undefined,
  navigationEngine: undefined,
  useGameEngine: false,

  start: async (arcId) => {
    let targetArcId = arcId;
    if (!targetArcId) {
      const arcs = await db.arcs.orderBy('updatedAt').reverse().toArray();

      // Priority 1: Find arc named "Start" (case-insensitive)
      const startArc = arcs.find(a => a.name?.toLowerCase() === 'start');
      targetArcId = startArc?.id || arcs[0]?.id;

      if (startArc) {
        console.log('🎬 Starting with arc named "Start"');
      }
    }
    if (!targetArcId) return;

    const storylets = await db.storylets.where('arcId').equals(targetArcId).toArray();
    const startNode = storylets.find(s => s.start) || storylets[0];

    set({
      currentArcId: targetArcId,
      currentStoryletId: startNode?.id,
      vars: { stress: 0, energy: 100, money: 100, socialNet: 50, knowledge: 0 },
      journalClueIds: []
    });
  },

  choose: async (choice) => {
    const { vars, journalClueIds } = get();
    let newVars = { ...vars };
    let newJournal = [...journalClueIds];

    // Apply variable effects - works on ALL choices regardless of kind
    if (choice.effect) {
      Object.entries(choice.effect).forEach(([key, value]) => {
        if (typeof value === 'number') {
          newVars[key] = (newVars[key] || 0) + value;
        }
      });
    }

    // Handle clue acquisition
    if (choice.kind === 'Clue' && choice.clueId) {
      if (!newJournal.includes(choice.clueId)) {
        newJournal.push(choice.clueId);
      }
    }

    // Handle navigation
    let nextStoryletId: string | undefined = undefined;
    
    if (choice.kind === 'Link' && choice.toId) {
      nextStoryletId = choice.toId;
    } else if (choice.kind === 'Create' && choice.toId) {
      nextStoryletId = choice.toId;
    } else if (choice.kind === 'ArcJump' && choice.targetArcId) {
      const targetStorylets = await db.storylets.where('arcId').equals(choice.targetArcId).toArray();
      const startNode = targetStorylets.find(s => s.start) || targetStorylets[0];
      set({ 
        currentArcId: choice.targetArcId,
        currentStoryletId: startNode?.id,
        vars: newVars,
        journalClueIds: newJournal
      });
      return;
    }

    set({ 
      currentStoryletId: nextStoryletId,
      vars: newVars,
      journalClueIds: newJournal
    });
  },

  launchMiniGame: async (mgId) => { 
    set({ pendingMiniGameId: mgId }); 
  },

  resolveMiniGame: async (success) => {
    const { pendingMiniGameId, gameEngine, useGameEngine } = get();
    if (!pendingMiniGameId) return;

    if (useGameEngine && gameEngine) {
      // Use GameEngine for mini-game resolution
      const result = await gameEngine.completeMiniGame(pendingMiniGameId, success);
      if (result.success) {
        get().syncFromGameEngine();
      }
      set({ pendingMiniGameId: undefined });
      return;
    }

    // Legacy implementation
    const mg = await db.minigames.get(pendingMiniGameId);

    console.log('🎮 [PLAYER] Loaded minigame from DB:', {
      id: pendingMiniGameId,
      name: mg?.name,
      template: mg?.template,
      params: mg?.params
    });

    set({ pendingMiniGameId: undefined });

    const target = success ? mg?.successStoryletId : mg?.failureStoryletId;
    if (target) {
      set({ currentStoryletId: target });
    } else {
      set({ currentStoryletId: undefined });
    }
  },

  // Enhanced navigation methods
  makeChoice: async (choice, fromStoryletId) => {
    const { navigationEngine, gameEngine } = get();
    
    if (navigationEngine) {
      const result = await navigationEngine.makeChoice(choice, fromStoryletId);
      if (result.success) {
        get().syncFromGameEngine();
        return true;
      }
      console.error('NavigationEngine choice failed:', result.error);
      return false;
    }
    
    // Fallback to legacy behavior
    await get().choose(choice);
    return true;
  },

  navigateToStorylet: async (storyletId) => {
    const { navigationEngine } = get();
    
    if (navigationEngine) {
      const result = await navigationEngine.navigateToStorylet(storyletId);
      if (result.success) {
        get().syncFromGameEngine();
        return true;
      }
      console.error('NavigationEngine navigation failed:', result.error);
      return false;
    }
    
    // Fallback - direct database navigation
    try {
      const storylet = await db.storylets.get(storyletId);
      if (storylet) {
        set({ currentStoryletId: storyletId, currentArcId: storylet.arcId });
        return true;
      }
    } catch (error) {
      console.error('Direct navigation failed:', error);
    }
    return false;
  },

  navigateBack: async (steps = 1) => {
    const { navigationEngine } = get();
    
    if (navigationEngine) {
      const result = await navigationEngine.navigateBack(steps);
      if (result.success) {
        get().syncFromGameEngine();
        return true;
      }
      console.error('Navigate back failed:', result.error);
    }
    return false;
  },

  getPossibleDestinations: async () => {
    const { navigationEngine, currentStoryletId } = get();
    
    if (navigationEngine && currentStoryletId) {
      return await navigationEngine.getPossibleDestinations(currentStoryletId);
    }
    return [];
  },

  // GameEngine integration methods
  initializeGameEngine: () => {
    const engine = new GameEngine();
    const navEngine = new NavigationEngine(engine);
    
    set({ 
      gameEngine: engine, 
      navigationEngine: navEngine,
      useGameEngine: true 
    });
    
    // Sync current state to GameEngine
    get().syncToGameEngine();
    
    console.log('🎮 GameEngine and NavigationEngine initialized');
  },

  getGameEngineState: () => {
    const { gameEngine } = get();
    if (!gameEngine) return null;
    
    const session = gameEngine.getCurrentSession();
    const playerState = gameEngine.getPlayerState().getState();
    const history = gameEngine.getActionHistory();
    
    return {
      session: session ? {
        id: session.id,
        arcId: session.arcId,
        currentStoryletId: session.currentStoryletId,
        startTime: session.startTime
      } : null,
      playerState: {
        stress: playerState.stress,
        money: playerState.money,
        visitedStorylets: Array.from(playerState.visitedStoryletIds),
        acquiredClues: Array.from(playerState.acquiredClueIds),
        flags: playerState.flags,
        counters: playerState.counters
      },
      historyLength: history.length
    };
  },

  syncToGameEngine: async () => {
    const { gameEngine, vars, journalClueIds, currentArcId, currentStoryletId } = get();
    if (!gameEngine) return;
    
    // Update GameEngine with current state
    gameEngine.updateFromRuntimeStore(vars, journalClueIds, currentArcId, currentStoryletId);
    
    // If we have a current arc, start a session
    if (currentArcId && currentStoryletId) {
      try {
        await gameEngine.startSession(currentArcId, currentStoryletId);
      } catch (error) {
        console.warn('Failed to sync session to GameEngine:', error);
      }
    }
  },

  syncFromGameEngine: () => {
    const { gameEngine } = get();
    if (!gameEngine) return;
    
    const syncData = gameEngine.syncWithRuntimeStore();
    set({
      vars: syncData.vars,
      journalClueIds: syncData.journalClueIds,
      currentArcId: syncData.currentArcId,
      currentStoryletId: syncData.currentStoryletId
    });
  },

  // Playtest enhancement implementations
  setCustomVars: (newVars) => {
    set({ vars: { ...get().vars, ...newVars } });
    
    // Sync with GameEngine if active
    const { gameEngine, useGameEngine } = get();
    if (useGameEngine && gameEngine) {
      const playerState = gameEngine.getPlayerState();
      Object.entries(newVars).forEach(([key, value]) => {
        playerState.setVariable(key, value);
      });
    }
  },

  resetToDefaults: () => {
    set({
      vars: { stress: 0, energy: 100, money: 100, socialNet: 50, knowledge: 0 },
      journalClueIds: [],
      currentStoryletId: undefined,
      pendingMiniGameId: undefined
    });
  },

  addClue: (clueId) => {
    const { journalClueIds } = get();
    if (!journalClueIds.includes(clueId)) {
      set({ journalClueIds: [...journalClueIds, clueId] });
    }
  },

  removeClue: (clueId) => {
    const { journalClueIds } = get();
    set({ journalClueIds: journalClueIds.filter(id => id !== clueId) });
  }
}));