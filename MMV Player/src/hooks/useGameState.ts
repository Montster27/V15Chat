import { useState, useEffect, useCallback } from 'react';
import { GameEngineState, ContentBundle, GameState } from '../types/gameState';
import { Effect, Requirement } from '../types/content';
import SaveService from '../services/SaveService';
import type { SaveStateBlob } from '../services/database';

export const useGameState = () => {
  const [state, setState] = useState<GameEngineState>({
    currentStorylet: null,
    currentArc: null,
    completedArcs: [],
    discoveredClues: [],
    flags: {},
    variables: { stress: 0, energy: 100, money: 100, socialNet: 50, knowledge: 0 },
    completedMinigames: [],
    unlockedStorylets: [],
    history: [],
    saveTimestamp: new Date().toISOString(),
    contentBundle: null,
    isLoading: false,
    error: null,
  });

  // Active profile and slot
  const [activeProfileId, setActiveProfileId] = useState<number | null>(null);
  const activeSlot = 1; // default autosave slot

  // Load saved game state from SaveService
  const loadSavedGame = useCallback(async () => {
    if (activeProfileId == null) return;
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

  // Save game state to SaveService (autosave in slot 1)
  const saveGame = useCallback(async () => {
    try {
      // Ensure we have a profile
      let profileId = activeProfileId;
      if (profileId == null) {
        const profile = await SaveService.getInstance().getOrCreateDefaultProfile();
        profileId = profile.id;
        setActiveProfileId(profileId);
      }

      const gameStateToSave: GameState = {
        currentStorylet: state.currentStorylet,
        currentArc: state.currentArc,
        completedArcs: state.completedArcs,
        discoveredClues: state.discoveredClues,
        flags: state.flags,
        variables: state.variables,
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
        profileId!,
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

  // Manual save to a new slot (>= 2)
  const saveManual = useCallback(async (label?: string) => {
    try {
      // Ensure we have a profile
      let profileId = activeProfileId;
      if (profileId == null) {
        const profile = await SaveService.getInstance().getOrCreateDefaultProfile();
        profileId = profile.id;
        setActiveProfileId(profileId);
      }

      const gameStateToSave: GameState = {
        currentStorylet: state.currentStorylet,
        currentArc: state.currentArc,
        completedArcs: state.completedArcs,
        discoveredClues: state.discoveredClues,
        flags: state.flags,
        variables: state.variables,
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

      const slot = await SaveService.getInstance().getNextManualSlot(profileId!);
      const defaultLabel = label || `Manual Save ${new Date().toLocaleString()}`;
      await SaveService.getInstance().saveSlot(
        profileId!,
        slot,
        defaultLabel,
        false,
        stateBlob,
        `${state.currentStorylet || 'Story Progress'}`
      );
    } catch (error) {
      console.error('Failed to create manual save:', error);
    }
  }, [state, activeProfileId]);

  // Load content bundle
  const loadContent = useCallback(async (contentPath: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Helper to detect Tauri runtime
      const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

      let manifest: any, arcs: any[], storylets: any[], clues: any[], minigames: any[];

      const tauriMode = isTauri() && !contentPath.startsWith('/data/');
      if (tauriMode) {
        // Read from filesystem using Tauri fs plugin
        const { readTextFile } = await import('@tauri-apps/plugin-fs');
        const readJson = async (file: string) => JSON.parse(await readTextFile(`${contentPath}/${file}`));
        [manifest, arcs, storylets, clues, minigames] = await Promise.all([
          readJson('manifest.json'),
          readJson('arcs.json'),
          readJson('storylets.json'),
          readJson('clues.json'),
          readJson('minigames.json'),
        ]);
      } else {
        // Load via HTTP (used in web preview/dev server)
        const [manifestRes, arcsRes, storyletsRes, cluesRes, minigamesRes] = await Promise.all([
          fetch(`${contentPath}/manifest.json`),
          fetch(`${contentPath}/arcs.json`),
          fetch(`${contentPath}/storylets.json`),
          fetch(`${contentPath}/clues.json`),
          fetch(`${contentPath}/minigames.json`),
        ]);

        if (!manifestRes.ok) throw new Error(`manifest.json HTTP ${manifestRes.status}`);
        if (!arcsRes.ok) throw new Error(`arcs.json HTTP ${arcsRes.status}`);
        if (!storyletsRes.ok) throw new Error(`storylets.json HTTP ${storyletsRes.status}`);
        if (!cluesRes.ok) throw new Error(`clues.json HTTP ${cluesRes.status}`);
        if (!minigamesRes.ok) throw new Error(`minigames.json HTTP ${minigamesRes.status}`);

        [manifest, arcs, storylets, clues, minigames] = await Promise.all([
          manifestRes.json(),
          arcsRes.json(),
          storyletsRes.json(),
          cluesRes.json(),
          minigamesRes.json(),
        ]);
      }

      // Normalize content in case it comes from the Content Studio schema
      const normalize = () => {
        const rawManifest: any = manifest as any;
        const rawArcs: any[] = arcs as any[];
        const rawStorylets: any[] = storylets as any[];
        const rawClues: any[] = clues as any[];

        // Track explicit start flags (from content that marks a start node)
        const startIds = new Set<string>();

        // Map storylets to expected shape
        const normalizedStorylets = rawStorylets.map((s: any) => {
          const arc = s.arc ?? s.arcId ?? null;
          const normalizedChoices = Array.isArray(s.choices)
            ? s.choices.map((c: any, idx: number) => ({
                id: c.id ?? `${s.id}-choice-${idx}`,
                text: c.text ?? c.title ?? 'Choose',
                targetStorylet: c.targetStorylet ?? c.toId ?? null,
                requirements: Array.isArray(c.requirements) ? c.requirements : [],
                minigameRef: c.minigameRef,
                ...(c.effect ? { effect: c.effect } : {}),
              }))
            : [];

          // Record explicit start flag if present in source
          if (s.start === true) {
            startIds.add(s.id);
          }

          return {
            id: s.id,
            title: s.title ?? s.name ?? 'Untitled',
            subtitle: s.subtitle ?? undefined,
            content: s.content ?? s.text ?? '',
            arc,
            choices: normalizedChoices,
            effects: Array.isArray(s.effects) ? s.effects : [],
            requirements: Array.isArray(s.requirements) ? s.requirements : [],
            tags: Array.isArray(s.tags) ? s.tags : [],
            media: s.media,
            clueIds: Array.isArray(s.clueIds) ? s.clueIds : [],
            miniGameRef: s.miniGameRef ?? s.minigameRef ?? undefined,
          } as import('../types/content').Storylet;
        });

        // Build quick lookup of incoming edges to infer initial storylets
        const incomingByStorylet: Record<string, number> = {};
        for (const s of normalizedStorylets) {
          for (const c of s.choices) {
            if (c.targetStorylet) {
              incomingByStorylet[c.targetStorylet] = (incomingByStorylet[c.targetStorylet] ?? 0) + 1;
            }
          }
        }

        // Group storylets by arc
        const byArc = new Map<string, import('../types/content').Storylet[]>();
        for (const s of normalizedStorylets) {
          if (!s.arc) continue;
          if (!byArc.has(s.arc)) byArc.set(s.arc, []);
          byArc.get(s.arc)!.push(s);
        }

        // Normalize arcs to expected shape
        const normalizedArcs = rawArcs.map((a: any, i: number) => {
          const arcId = a.id;
          const storyletsInArc = byArc.get(arcId) ?? [];
          // Prefer declared initialStorylet, explicit start flag, 'Start' title, otherwise no-incoming, then first
          let initialStorylet: string | undefined = a.initialStorylet;
          if (!initialStorylet && storyletsInArc.length > 0) {
            const startFlagCandidate = storyletsInArc.find(sl => startIds.has(sl.id));
            const startTitleCandidate = storyletsInArc.find(sl => (sl.title?.trim().toLowerCase() === 'start'));
            const noIncomingCandidate = storyletsInArc.find(sl => (incomingByStorylet[sl.id] ?? 0) === 0);
            initialStorylet = startFlagCandidate?.id 
              ?? startTitleCandidate?.id 
              ?? noIncomingCandidate?.id 
              ?? storyletsInArc[0].id;
          }
          return {
            id: arcId,
            name: a.name ?? 'Arc',
            description: a.description ?? '',
            initialStorylet: initialStorylet ?? null,
            storylets: storyletsInArc.map(s => s.id),
            order: typeof a.order === 'number' ? a.order : i,
            requirements: Array.isArray(a.requirements) ? a.requirements : [],
          } as import('../types/content').Arc;
        });

        // Determine entry arc
        let entryArcId: string | undefined = rawManifest.entryArc;
        if (!entryArcId && normalizedArcs.length > 0) {
          // Priority 1: Arc named "Start" (case-insensitive)
          const arcNamedStart = normalizedArcs.find(arc =>
            arc.name?.trim().toLowerCase() === 'start'
          );

          // Priority 2: Arc that contains an explicit start-flag storylet
          const arcWithStartFlag = normalizedArcs.find(arc => {
            const sls = byArc.get(arc.id) ?? [];
            return sls.some(sl => startIds.has(sl.id));
          });

          // Priority 3: Arc with a 'Start' titled storylet
          const arcWithStartTitle = normalizedArcs.find(arc => {
            const sls = byArc.get(arc.id) ?? [];
            return sls.some(sl => (sl.title?.trim().toLowerCase() === 'start'));
          });

          // Priority 4: Arc that contains a storylet with no incoming links
          const arcWithClearStart = normalizedArcs.find(arc =>
            arc.initialStorylet && (incomingByStorylet[arc.initialStorylet] ?? 0) === 0
          );

          entryArcId = arcNamedStart?.id
            ?? arcWithStartFlag?.id
            ?? arcWithStartTitle?.id
            ?? arcWithClearStart?.id
            ?? normalizedArcs[0].id;

          console.log(`🎬 Entry arc selected: "${normalizedArcs.find(a => a.id === entryArcId)?.name}" (${entryArcId})`);
        }

        // ——— Normalize Clues (Studio sometimes uses `title`) ———
        const normalizedClues = rawClues.map((c: any) => ({
          id: c.id,
          name: c.name ?? c.title ?? 'Unnamed Clue',
          description: c.description ?? c.writeup ?? '',
          category: c.category ?? (Array.isArray(c.keywords) ? c.keywords[0] : 'General'),
          discoveredAt: c.discoveredAt ?? null,
          relatedStorylets: Array.isArray(c.relatedStorylets) ? c.relatedStorylets : [],
          relatedClues: Array.isArray(c.relatedClues) ? c.relatedClues : [],
          hints: Array.isArray(c.hints) ? c.hints : (c.introduction ? [c.introduction] : []),
          // keep pass-through for Journal/Studio linkage
          miniGameRef: c.miniGameRef ?? null,
        }));

        // ——— Normalize Mini-games (map Studio `template/params` → Player `type/config/rewards`) ———
        const mapTemplateToType = (tpl?: string) => {
          switch ((tpl || '').toLowerCase()) {
            case 'memory-tiles': return { type: 'puzzle', puzzleType: 'pattern-memory' };
            case 'word-puzzle':  return { type: 'puzzle', puzzleType: 'word-puzzle' };
            case 'logic-sequence': return { type: 'puzzle', puzzleType: 'logic-sequence' };
            case 'navigation-maze': return { type: 'navigation' };
            case 'quick-reaction':  return { type: 'action' };
            default: return { type: 'puzzle', puzzleType: 'pattern-memory' };
          }
        };

        const normalizedMinigames = (minigames as any[]).map((m: any) => {
          // If it already conforms, keep it
          if (m && m.type && m.config && m.rewards) return m as any;

          const { type, puzzleType } = mapTemplateToType(m.template);
          const params = m.params ?? {};
          const timeLimit = Number(params.timeLimit ?? m.timeLimit ?? 60) || 60;
          const maxAttempts = params.maxAttempts ?? m.maxAttempts ?? null;

          const config: any = { ...params };
          if (puzzleType) {
            config.puzzleType = puzzleType;
            // Popular fields for PatternMemoryGame
            if (params.gridSize != null) config.gridSize = params.gridSize;
            if (params.sequenceLength != null) config.sequenceLength = params.sequenceLength;
            // Symbols optional; component can derive when missing
          }

          const rewards = {
            success: m.successStoryletId ? [{ type: 'unlock_storylet', storylet: m.successStoryletId }] : [],
            failure: m.failureStoryletId ? [{ type: 'unlock_storylet', storylet: m.failureStoryletId }] : [],
          };

          return {
            id: m.id,
            name: m.name ?? 'Mini-game',
            description: m.description ?? '',
            type: type as 'puzzle' | 'navigation' | 'action',
            difficulty: (m.difficulty ?? 'easy') as 'easy' | 'medium' | 'hard',
            timeLimit,
            maxAttempts,
            relatedStorylets: Array.isArray(m.relatedStorylets) ? m.relatedStorylets : [],
            relatedClues: Array.isArray(m.relatedClues) ? m.relatedClues : [],
            config,
            rewards,
          };
        });

        const normalizedManifest = {
          ...rawManifest,
          entryArc: entryArcId,
        } as import('../types/content').StoryManifest;

        return { normalizedManifest, normalizedArcs, normalizedStorylets, normalizedClues, normalizedMinigames };
      };

      const { normalizedManifest, normalizedArcs, normalizedStorylets, normalizedClues, normalizedMinigames } = normalize();

      const contentBundle: ContentBundle = {
        manifest: normalizedManifest as any,
        arcs: normalizedArcs as any,
        storylets: normalizedStorylets as any,
        clues: normalizedClues as any,          // <-- was `clues`
        minigames: normalizedMinigames as any,  // <-- was `minigames`
      };

      setState(prev => {
        const newState = {
          ...prev,
          contentBundle,
          isLoading: false,
          error: null,
        };

        // Determine if we should start at the entry storylet for this bundle
        const prevBundleId = prev.contentBundle?.manifest?.id || null;
        const newBundleId = contentBundle.manifest.id;
        const prevStoryletExistsInNew = prev.currentStorylet
          ? contentBundle.storylets.some(s => s.id === prev.currentStorylet)
          : false;
        const prevArcExistsInNew = prev.currentArc
          ? contentBundle.arcs.some(a => a.id === prev.currentArc)
          : false;

        const shouldStartAtEntry = (
          // No current storylet set
          !prev.currentStorylet ||
          // Switched to a different bundle
          prevBundleId !== newBundleId ||
          // Current storylet/arc not valid in this bundle
          !prevStoryletExistsInNew ||
          !prevArcExistsInNew
        );

        if (shouldStartAtEntry && contentBundle.arcs.length > 0) {
          const entryArc = contentBundle.arcs.find(arc => arc.id === contentBundle.manifest.entryArc);
          if (entryArc && entryArc.initialStorylet) {
            newState.currentArc = entryArc.id;
            newState.currentStorylet = entryArc.initialStorylet;
          } else {
            console.warn('[ContentLoader] Entry arc or initial storylet missing; falling back');
            const fallbackArc = contentBundle.arcs[0];
            newState.currentArc = fallbackArc.id;
            newState.currentStorylet = fallbackArc.initialStorylet || contentBundle.storylets[0]?.id || null;
          }
        }

        return newState;
      });
    } catch (error) {
      console.error('[ContentLoader] Failed to load content:', error);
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
  const navigateToStorylet = useCallback(async (storyletId: string, choiceEffects?: { stress?: number; energy?: number; money?: number; socialNet?: number; knowledge?: number }) => {
    if (!state.contentBundle) return;

    const storylet = state.contentBundle.storylets.find(s => s.id === storyletId);
    if (!storylet) return;

    console.log('📊 [useGameState] navigateToStorylet called:', {
      storyletId,
      choiceEffects,
      currentVariables: state.variables
    });

    // Use a promise to ensure state update completes before saving
    await new Promise<void>(resolve => {
      setState(prev => {
        // Apply choice variable effects in the same state update
        const newVariables = { ...prev.variables };
        if (choiceEffects) {
          if (choiceEffects.stress !== undefined) newVariables.stress = (newVariables.stress || 0) + choiceEffects.stress;
          if (choiceEffects.energy !== undefined) newVariables.energy = (newVariables.energy || 0) + choiceEffects.energy;
          if (choiceEffects.money !== undefined) newVariables.money = (newVariables.money || 0) + choiceEffects.money;
          if (choiceEffects.socialNet !== undefined) newVariables.socialNet = (newVariables.socialNet || 0) + choiceEffects.socialNet;
          if (choiceEffects.knowledge !== undefined) newVariables.knowledge = (newVariables.knowledge || 0) + choiceEffects.knowledge;
          console.log('✅ [useGameState] Variables after applying effects:', newVariables);
        }

        const newState = {
          ...prev,
          currentStorylet: storyletId,
          currentArc: storylet.arc,
          history: [...prev.history, storyletId],
          variables: newVariables,
        };

        // Resolve after state is set, allowing React to flush the update
        setTimeout(resolve, 0);
        return newState;
      });
    });

    // Apply storylet effects
    applyEffects(storylet.effects);

    // Autosave after navigation (now state is updated)
    try {
      await saveGame();
    } catch (error) {
      console.error('Failed to autosave after navigation:', error);
    }
  }, [state.contentBundle, applyEffects, saveGame]);

  // Ensure save file keeps track of current storylet and arc: already persisted via saveGame() which serializes state.currentStorylet/currentArc.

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

  // Apply variable effects from a choice
  const applyVariableEffects = useCallback((effect?: { stress?: number; energy?: number; money?: number; socialNet?: number; knowledge?: number }) => {
    if (!effect) return;

    setState(prev => {
      const newVariables = { ...prev.variables };

      if (effect.stress !== undefined) newVariables.stress = (newVariables.stress || 0) + effect.stress;
      if (effect.energy !== undefined) newVariables.energy = (newVariables.energy || 0) + effect.energy;
      if (effect.money !== undefined) newVariables.money = (newVariables.money || 0) + effect.money;
      if (effect.socialNet !== undefined) newVariables.socialNet = (newVariables.socialNet || 0) + effect.socialNet;
      if (effect.knowledge !== undefined) newVariables.knowledge = (newVariables.knowledge || 0) + effect.knowledge;

      return {
        ...prev,
        variables: newVariables
      };
    });
  }, []);

  // Reset game
  const resetGame = useCallback(async () => {
    setState(prev => ({
      ...prev,
      currentStorylet: null,
      currentArc: null,
      completedArcs: [],
      discoveredClues: [],
      flags: {},
      variables: { stress: 0, energy: 100, money: 100, socialNet: 50, knowledge: 0 },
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

  // Profile APIs
  const switchProfile = useCallback(async (profileId: number) => {
    setActiveProfileId(profileId);
    try {
      const latest = await SaveService.getInstance().latestAuto(profileId);
      if (latest) {
        loadSaveState(latest.state);
      } else if (state.contentBundle) {
        // No saves yet; reset to entry for clean start
        await resetGame();
      }
    } catch (e) {
      console.error('Failed to switch profile:', e);
    }
  }, [loadSaveState, resetGame, state.contentBundle]);

  const createProfile = useCallback(async (name: string) => {
    const profile = await SaveService.getInstance().createProfile(name);
    return profile;
  }, []);

  const deleteProfile = useCallback(async (profileId: number) => {
    await SaveService.getInstance().deleteProfile(profileId);
    if (activeProfileId === profileId) {
      // Fallback to default profile
      try {
        const def = await SaveService.getInstance().getOrCreateDefaultProfile();
        await switchProfile(def.id);
      } catch (e) {
        console.error('Failed to switch to default profile after delete:', e);
        setActiveProfileId(null);
      }
    }
  }, [activeProfileId, switchProfile]);

  // Ensure a default profile and then load saved game on mount
  useEffect(() => {
    (async () => {
      try {
        if (activeProfileId == null) {
          const profile = await SaveService.getInstance().getOrCreateDefaultProfile();
          setActiveProfileId(profile.id);
        }
      } catch (e) {
        console.error('Failed to ensure default profile:', e);
      }
    })();
  }, [activeProfileId]);

  useEffect(() => {
    loadSavedGame();
  }, [loadSavedGame, activeProfileId]);


  return {
    state,
    loadContent,
    navigateToStorylet,
    getCurrentStorylet,
    getAvailableChoices,
    checkRequirements,
    applyEffects,
    applyVariableEffects,
    completeMinigame,
    resetGame,
    saveGame,
    saveManual,
    loadSavedGame,
    loadSaveState,
    // Profile state
    activeProfileId,
    switchProfile,
    createProfile,
    deleteProfile,
  };
};
