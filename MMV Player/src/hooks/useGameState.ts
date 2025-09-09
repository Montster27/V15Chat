import { useState, useEffect, useCallback } from 'react';
import { GameEngineState, ContentBundle, GameState } from '../types/gameState';
import { Effect, Requirement } from '../types/content';
import { SaveService } from '../services/SaveService';
import type { SaveStateBlob } from '../services/database';

export const useGameState = () => {
  const [state, setState] = useState<GameEngineState>({
    currentStorylet: null,
    currentArc: null,
    completedArcs: [],
    discoveredClues: [],
    flags: {},
    completedMinigames: [],
    unlockedStorylets: [],
    history: [],
    saveTimestamp: new Date().toISOString(),
    contentBundle: null,
    isLoading: false,
    error: null,
  });

  // These should be provided by app context in production
  const activeProfileId = 1; // Placeholder - should come from app context
  const activeSlot = 1; // Placeholder - should come from app context

  // Load saved game state from SaveService
  const loadSavedGame = useCallback(async () => {
    try {
      const latestSave = await SaveService.getInstance().latestAuto(activeProfileId);
      if (latestSave && latestSave.state.gameState) {
        setState(prev => ({
          ...prev,
          ...latestSave.state.gameState,
          saveTimestamp: latestSave.save.updated_at,
        }));
      }
    } catch (error) {
      console.error('Failed to load saved game:', error);
    }
  }, [activeProfileId]);

  // Save game state to SaveService
  const saveGame = useCallback(async () => {
    try {
      const gameStateToSave: GameState = {
        currentStorylet: state.currentStorylet,
        currentArc: state.currentArc,
        completedArcs: state.completedArcs,
        discoveredClues: state.discoveredClues,
        flags: state.flags,
        completedMinigames: state.completedMinigames,
        unlockedStorylets: state.unlockedStorylets,
        history: state.history,
        saveTimestamp: new Date().toISOString(),
      };

      const stateBlob: SaveStateBlob = {
        gameState: gameStateToSave,
        metadata: {
          version: '1.0.0',
          timestamp: new Date().toISOString(),
          contentBundleId: state.contentBundle?.manifest?.id || 'unknown',
        }
      };

      await SaveService.getInstance().saveSlot(
        activeProfileId,
        activeSlot,
        'Autosave',
        true,
        stateBlob,
        `${state.currentStorylet || 'Story Progress'}`
      );
    } catch (error) {
      console.error('Failed to save game:', error);
    }
  }, [state, activeProfileId, activeSlot]);

  // Load content bundle
  const loadContent = useCallback(async (contentPath: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Load all content files
      const [manifestRes, arcsRes, storyletsRes, cluesRes, minigamesRes] = await Promise.all([
        fetch(`${contentPath}/manifest.json`),
        fetch(`${contentPath}/arcs.json`),
        fetch(`${contentPath}/storylets.json`),
        fetch(`${contentPath}/clues.json`),
        fetch(`${contentPath}/minigames.json`),
      ]);

      const [manifest, arcs, storylets, clues, minigames] = await Promise.all([
        manifestRes.json(),
        arcsRes.json(),
        storyletsRes.json(),
        cluesRes.json(),
        minigamesRes.json(),
      ]);

      const contentBundle: ContentBundle = {
        manifest,
        arcs,
        storylets,
        clues,
        minigames,
      };

      setState(prev => {
        const newState = {
          ...prev,
          contentBundle,
          isLoading: false,
          error: null,
        };

        // If no current storylet, start with entry arc
        if (!prev.currentStorylet && contentBundle.arcs.length > 0) {
          const entryArc = contentBundle.arcs.find(arc => arc.id === manifest.entryArc);
          if (entryArc) {
            newState.currentArc = entryArc.id;
            newState.currentStorylet = entryArc.initialStorylet;
          }
        }

        return newState;
      });
    } catch (error) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: `Failed to load content: ${error}`,
      }));
    }
  }, []);

  // Check if requirements are met
  const checkRequirements = useCallback((requirements: Requirement[]): boolean => {
    return requirements.every(req => {
      switch (req.type) {
        case 'arc_completed':
          return state.completedArcs.includes(req.arc!);
        case 'flag_set':
          return state.flags[req.flag!] === req.value;
        case 'clue_discovered':
          return state.discoveredClues.includes(req.clue!);
        case 'minigame_completed':
          return state.completedMinigames.includes(req.minigame!);
        default:
          return true;
      }
    });
  }, [state.completedArcs, state.flags, state.discoveredClues, state.completedMinigames]);

  // Apply effects
  const applyEffects = useCallback((effects: Effect[]) => {
    setState(prev => {
      let newState = { ...prev };

      effects.forEach(effect => {
        switch (effect.type) {
          case 'add_clue':
            if (effect.clue && !newState.discoveredClues.includes(effect.clue)) {
              newState.discoveredClues = [...newState.discoveredClues, effect.clue];
            }
            break;
          case 'set_flag':
            if (effect.flag !== undefined && effect.value !== undefined) {
              newState.flags = {
                ...newState.flags,
                [effect.flag]: effect.value,
              };
            }
            break;
          case 'complete_arc':
            if (effect.arc && !newState.completedArcs.includes(effect.arc)) {
              newState.completedArcs = [...newState.completedArcs, effect.arc];
            }
            break;
          case 'unlock_storylet':
            if (effect.storylet && !newState.unlockedStorylets.includes(effect.storylet)) {
              newState.unlockedStorylets = [...newState.unlockedStorylets, effect.storylet];
            }
            break;
        }
      });

      return newState;
    });
  }, []);

  // Complete minigame
  const completeMinigame = useCallback(async (minigameId: string) => {
    setState(prev => ({
      ...prev,
      completedMinigames: [...prev.completedMinigames, minigameId],
    }));

    // Autosave after minigame completion
    try {
      await saveGame();
    } catch (error) {
      console.error('Failed to autosave after minigame completion:', error);
    }
  }, [saveGame]);

  // Navigate to storylet
  const navigateToStorylet = useCallback(async (storyletId: string) => {
    if (!state.contentBundle) return;

    const storylet = state.contentBundle.storylets.find(s => s.id === storyletId);
    if (!storylet) return;

    setState(prev => ({
      ...prev,
      currentStorylet: storyletId,
      currentArc: storylet.arc,
      history: [...prev.history, storyletId],
    }));

    // Apply storylet effects
    applyEffects(storylet.effects);

    // Autosave after navigation
    try {
      await saveGame();
    } catch (error) {
      console.error('Failed to autosave after navigation:', error);
    }
  }, [state.contentBundle, applyEffects, saveGame]);

  // Get current storylet
  const getCurrentStorylet = useCallback(() => {
    if (!state.contentBundle || !state.currentStorylet) return null;
    return state.contentBundle.storylets.find(s => s.id === state.currentStorylet) || null;
  }, [state.contentBundle, state.currentStorylet]);

  // Get available choices for current storylet
  const getAvailableChoices = useCallback(() => {
    const currentStorylet = getCurrentStorylet();
    if (!currentStorylet) return [];

    return currentStorylet.choices.filter(choice => checkRequirements(choice.requirements));
  }, [getCurrentStorylet, checkRequirements]);

  // Reset game
  const resetGame = useCallback(async () => {
    setState(prev => ({
      ...prev,
      currentStorylet: null,
      currentArc: null,
      completedArcs: [],
      discoveredClues: [],
      flags: {},
      completedMinigames: [],
      unlockedStorylets: [],
      history: [],
      saveTimestamp: new Date().toISOString(),
    }));

    // Restart with entry arc if content is loaded
    if (state.contentBundle) {
      const entryArc = state.contentBundle.arcs.find(arc => 
        arc.id === state.contentBundle!.manifest.entryArc
      );
      if (entryArc) {
        setState(prev => ({
          ...prev,
          currentArc: entryArc.id,
          currentStorylet: entryArc.initialStorylet,
        }));
      }
    }

    // Save the reset state
    try {
      await saveGame();
    } catch (error) {
      console.error('Failed to save reset state:', error);
    }
  }, [state.contentBundle, saveGame]);

  // Load saved game on mount
  useEffect(() => {
    loadSavedGame();
  }, [loadSavedGame]);

  // Load specific save state
  const loadSaveState = useCallback((saveStateBlob: SaveStateBlob) => {
    if (saveStateBlob.gameState) {
      setState(prev => ({
        ...prev,
        ...saveStateBlob.gameState,
        saveTimestamp: saveStateBlob.metadata?.timestamp || new Date().toISOString(),
      }));
    }
  }, []);

  return {
    state,
    loadContent,
    navigateToStorylet,
    getCurrentStorylet,
    getAvailableChoices,
    checkRequirements,
    applyEffects,
    completeMinigame,
    resetGame,
    saveGame,
    loadSavedGame,
    loadSaveState,
  };
};