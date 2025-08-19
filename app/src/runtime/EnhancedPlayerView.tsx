import { useEffect, useState, useCallback } from 'react';
import { useRuntime } from '../store/runtime';
import { NavigationEngine } from './NavigationEngine';
import { GameEngine } from './GameEngine';
import type { Storylet, Choice } from '../types';

import type { BreadcrumbTrail } from './NavigationEngine';

interface PlayerViewState {
  currentStorylet: Storylet | null;
  availableChoices: Choice[];
  navigationEngine: NavigationEngine | null;
  breadcrumbs: BreadcrumbTrail[];
  loading: boolean;
  error: string | null;
  possibleDestinations: Array<{
    storylet: Storylet;
    choice: Choice;
    accessible: boolean;
    blockedBy?: string;
  }>;
}

export default function EnhancedPlayerView() {
  const { 
    currentArcId, 
    currentStoryletId, 
    vars, 
    journalClueIds, 
    start, 
    gameEngine,
    useGameEngine,
    initializeGameEngine,
    getGameEngineState,
    pendingMiniGameId, 
    resolveMiniGame 
  } = useRuntime();

  const [state, setState] = useState<PlayerViewState>({
    currentStorylet: null,
    availableChoices: [],
    navigationEngine: null,
    breadcrumbs: [],
    loading: true,
    error: null,
    possibleDestinations: []
  });

  const [showDebugInfo, setShowDebugInfo] = useState(false);

  // Initialize GameEngine if not already enabled
  useEffect(() => {
    if (!useGameEngine) {
      console.log('🎮 Initializing GameEngine for EnhancedPlayerView');
      initializeGameEngine();
    }
  }, [useGameEngine, initializeGameEngine]);

  // Initialize NavigationEngine when GameEngine is available
  useEffect(() => {
    if (gameEngine && !state.navigationEngine) {
      const navEngine = new NavigationEngine(gameEngine);
      setState(prev => ({ ...prev, navigationEngine: navEngine }));
      console.log('🧭 NavigationEngine initialized');
    }
  }, [gameEngine, state.navigationEngine]);

  // Load current storylet and update state
  useEffect(() => {
    let mounted = true;

    const loadCurrentState = async () => {
      if (!state.navigationEngine || !currentStoryletId) {
        setState(prev => ({ 
          ...prev, 
          currentStorylet: null, 
          availableChoices: [], 
          possibleDestinations: [],
          loading: false 
        }));
        return;
      }

      try {
        setState(prev => ({ ...prev, loading: true, error: null }));

        // Get current storylet
        const storyletResult = await state.navigationEngine.resolver.lookupStorylet(currentStoryletId);
        
        if (!mounted) return;

        if (!storyletResult.storylet) {
          setState(prev => ({ 
            ...prev, 
            error: `Storylet not found: ${currentStoryletId}`,
            loading: false 
          }));
          return;
        }

        // Get available choices (filtered by conditions if needed)
        const availableChoices = storyletResult.storylet.choices.filter(() => {
          // For now, show all choices. In future, could filter by conditions
          return true;
        });

        // Get possible destinations
        const possibleDestinations = await state.navigationEngine.getPossibleDestinations(currentStoryletId);

        // Get breadcrumbs
        const breadcrumbs = [...state.navigationEngine.getBreadcrumbs()];

        if (mounted) {
          setState(prev => ({
            ...prev,
            currentStorylet: storyletResult.storylet,
            availableChoices,
            possibleDestinations,
            breadcrumbs,
            loading: false,
            error: null
          }));
        }

      } catch (error) {
        if (mounted) {
          setState(prev => ({
            ...prev,
            error: error instanceof Error ? error.message : 'Failed to load storylet',
            loading: false
          }));
        }
      }
    };

    loadCurrentState();
    
    return () => { mounted = false; };
  }, [state.navigationEngine, currentStoryletId, currentArcId]);

  // Handle choice selection with NavigationEngine
  const handleChoiceClick = useCallback(async (choice: Choice) => {
    if (!state.navigationEngine || !state.currentStorylet || state.loading) {
      return;
    }

    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      console.log(`🎲 Making choice: ${choice.text} (${choice.kind})`);
      
      const result = await state.navigationEngine.makeChoice(choice, state.currentStorylet!.id);
      
      if (!result.success) {
        setState(prev => ({
          ...prev,
          error: result.error || 'Choice failed',
          loading: false
        }));
        return;
      }

      // Handle different choice outcomes
      if (result.miniGameTriggered) {
        console.log(`🎮 Mini-game triggered: ${result.miniGameTriggered}`);
        // The existing mini-game handling will take over
      }

      if (result.effectsApplied) {
        console.log(`✨ Effects applied:`, result.effectsApplied);
      }

      if (result.cluesGranted && result.cluesGranted.length > 0) {
        console.log(`🔍 Clues granted:`, result.cluesGranted);
      }

      if (result.arcChanged) {
        console.log(`🚀 Arc changed: ${result.arcChanged.fromArcId} → ${result.arcChanged.toArcId}`);
      }

      // State will be refreshed by the useEffect when currentStoryletId changes
      
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Choice processing failed',
        loading: false
      }));
    }
  }, [state.navigationEngine, state.currentStorylet, state.loading]);

  // Handle navigation back
  const handleNavigateBack = useCallback(async (steps: number = 1) => {
    if (!state.navigationEngine || state.loading) return;

    try {
      setState(prev => ({ ...prev, loading: true }));
      
      const result = await state.navigationEngine.navigateBack(steps);
      
      if (!result.success) {
        setState(prev => ({
          ...prev,
          error: result.error || 'Navigation back failed',
          loading: false
        }));
      }
      
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Navigation back failed',
        loading: false
      }));
    }
  }, [state.navigationEngine, state.loading]);

  // Initialize on mount
  useEffect(() => {
    if (!currentArcId) {
      start();
    }
  }, [currentArcId, start]);

  if (state.loading) {
    return (
      <div className="panel" style={{ padding: 20, textAlign: 'center' }}>
        <div>Loading storylet...</div>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="panel" style={{ padding: 20 }}>
        <h3 style={{ color: 'red', marginTop: 0 }}>Error</h3>
        <p>{state.error}</p>
        <button 
          className="button" 
          onClick={() => setState(prev => ({ ...prev, error: null }))}
        >
          Dismiss
        </button>
      </div>
    );
  }

  if (!state.currentStorylet) {
    return (
      <div className="panel" style={{ padding: 20, textAlign: 'center' }}>
        <h3>No storylet loaded</h3>
        <button className="button" onClick={() => start()}>Start Game</button>
      </div>
    );
  }

  return (
    <div className="panel" style={{ padding: 20, maxWidth: 800 }}>
      {/* Header with navigation info */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>{state.currentStorylet.title}</h2>
          <div style={{ fontSize: '0.9em', opacity: 0.7 }}>
            Arc: {currentArcId} | Storylet: {currentStoryletId}
          </div>
        </div>
        <div>
          <button 
            className="button"
            onClick={() => setShowDebugInfo(!showDebugInfo)}
            style={{ marginRight: 10 }}
          >
            {showDebugInfo ? 'Hide' : 'Show'} Debug
          </button>
          {state.breadcrumbs.length > 0 && (
            <button 
              className="button"
              onClick={() => handleNavigateBack()}
              disabled={state.loading}
            >
              ← Back
            </button>
          )}
        </div>
      </div>

      {/* Storylet content */}
      <div style={{ marginBottom: 20 }}>
        <p style={{ lineHeight: 1.6, fontSize: '1.1em' }}>
          {state.currentStorylet.text}
        </p>
      </div>

      {/* Clues section */}
      {state.currentStorylet.clueIds && state.currentStorylet.clueIds.length > 0 && (
        <div className="panel" style={{ marginBottom: 20, padding: 15, backgroundColor: 'var(--pastel-peach)' }}>
          <strong>🔍 Clues found here:</strong>
          <ul style={{ margin: '10px 0 0 0' }}>
            {state.currentStorylet.clueIds.map(clueId => (
              <li key={clueId}>{clueId}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Mini-game section */}
      {pendingMiniGameId && (
        <div className="panel" style={{ marginBottom: 20, padding: 15, backgroundColor: 'var(--pastel-lav)' }}>
          <h3>🎮 Mini-Game Active</h3>
          <p>Complete the mini-game to continue...</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button 
              className="button"
              onClick={() => resolveMiniGame(true)}
            >
              Simulate Success
            </button>
            <button 
              className="button"
              onClick={() => resolveMiniGame(false)}
            >
              Simulate Failure
            </button>
          </div>
        </div>
      )}

      {/* Choices */}
      {state.availableChoices.length > 0 && !pendingMiniGameId && (
        <div>
          <h3>Choose your action:</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {state.availableChoices.map(choice => {
              const destination = state.possibleDestinations.find(d => d.choice.id === choice.id);
              
              return (
                <button
                  key={choice.id}
                  className="button"
                  onClick={() => handleChoiceClick(choice)}
                  disabled={state.loading || (destination && !destination.accessible)}
                  style={{
                    padding: 15,
                    textAlign: 'left',
                    backgroundColor: destination && !destination.accessible ? '#f0f0f0' : undefined,
                    opacity: destination && !destination.accessible ? 0.6 : 1
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{choice.text}</div>
                  <div style={{ fontSize: '0.9em', opacity: 0.8, marginTop: 5 }}>
                    {getChoiceDescription(choice)}
                    {destination && !destination.accessible && destination.blockedBy && (
                      <span style={{ color: 'red', display: 'block' }}>
                        Blocked: {destination.blockedBy}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* No choices */}
      {state.availableChoices.length === 0 && !pendingMiniGameId && (
        <div className="panel" style={{ padding: 15, textAlign: 'center', backgroundColor: '#f9f9f9' }}>
          <h3>The End</h3>
          <p>No more choices available. Your journey ends here.</p>
          {state.breadcrumbs.length > 0 && (
            <button 
              className="button"
              onClick={() => handleNavigateBack()}
            >
              Go Back
            </button>
          )}
        </div>
      )}

      {/* Debug info */}
      {showDebugInfo && (
        <div className="panel" style={{ marginTop: 20, padding: 15, backgroundColor: '#f5f5f5', fontSize: '0.9em' }}>
          <h4>Debug Information</h4>
          
          {/* Player state */}
          <div style={{ marginBottom: 15 }}>
            <strong>Player State:</strong>
            <pre style={{ margin: '5px 0', padding: 10, backgroundColor: 'white', borderRadius: 4, overflow: 'auto' }}>
              {JSON.stringify(vars, null, 2)}
            </pre>
          </div>

          {/* Clues */}
          <div style={{ marginBottom: 15 }}>
            <strong>Journal Clues ({journalClueIds.length}):</strong>
            <div>{journalClueIds.join(', ') || 'None'}</div>
          </div>

          {/* Breadcrumbs */}
          <div style={{ marginBottom: 15 }}>
            <strong>Navigation History:</strong>
            <div>
              {state.breadcrumbs.map((crumb, i) => (
                <div key={i} style={{ margin: '2px 0' }}>
                  {i + 1}. {crumb.storyletTitle} {crumb.choiceText && `(via "${crumb.choiceText}")`}
                </div>
              ))}
            </div>
          </div>

          {/* Navigation stats */}
          {state.navigationEngine && (
            <div style={{ marginBottom: 15 }}>
              <strong>Navigation Stats:</strong>
              <pre style={{ margin: '5px 0', padding: 10, backgroundColor: 'white', borderRadius: 4, overflow: 'auto', fontSize: '0.8em' }}>
                {JSON.stringify(state.navigationEngine.getNavigationStats(), null, 2)}
              </pre>
            </div>
          )}

          {/* GameEngine state */}
          {useGameEngine && (
            <div>
              <strong>GameEngine State:</strong>
              <pre style={{ margin: '5px 0', padding: 10, backgroundColor: 'white', borderRadius: 4, overflow: 'auto', fontSize: '0.8em' }}>
                {JSON.stringify(getGameEngineState(), null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function getChoiceDescription(choice: Choice): string {
  switch (choice.kind) {
    case 'Effect':
      const effects = Object.entries(choice.effect || {})
        .map(([key, value]) => `${key} ${typeof value === 'number' && value > 0 ? '+' : ''}${value}`)
        .join(', ');
      return `Effect: ${effects}`;
    case 'Link':
      return `Link to: ${choice.toId || 'unknown'}`;
    case 'Create':
      return `Create new storylet`;
    case 'Clue':
      return `Acquire clue: ${choice.clueId || 'unknown'}`;
    case 'ArcJump':
      return `Jump to arc: ${choice.targetArcId || 'unknown'}`;
    default:
      return choice.kind;
  }
}