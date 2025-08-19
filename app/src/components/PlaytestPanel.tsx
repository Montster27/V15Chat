import { useState, useEffect, useMemo } from 'react';
import { useRuntime } from '../store/runtime';
import { useArcs } from '../store/arcs';
import { useStorylets } from '../store/storylets';
import { db } from '../db/dexie';
import type { Storylet, Choice, MiniGame } from '../types';
import { MiniGameEngine, type MiniGameSession, type MiniGameConfig } from '../runtime/MiniGameEngine';

interface PlaytestPanelProps {
  isExpanded: boolean;
  onToggle: () => void;
}

export default function PlaytestPanel({ isExpanded, onToggle }: PlaytestPanelProps) {
  const { 
    currentArcId: playArcId, 
    currentStoryletId, 
    vars, 
    journalClueIds, 
    start, 
    choose, 
    pendingMiniGameId, 
    launchMiniGame, 
    resolveMiniGame,
    navigateToStorylet,
    navigateBack,
    initializeGameEngine,
    getGameEngineState,
    useGameEngine,
    setCustomVars: applyCustomVars,
    resetToDefaults,
    addClue,
    removeClue
  } = useRuntime();

  const { currentArcId: editorArcId } = useArcs();
  const { selectedId } = useStorylets();

  const [currentStorylet, setCurrentStorylet] = useState<Storylet | null>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [customVars, setCustomVars] = useState<string>('');
  
  // Minigame state
  const [miniGameEngine] = useState(() => new MiniGameEngine());
  const [currentMiniGameSession, setCurrentMiniGameSession] = useState<MiniGameSession | null>(null);
  const [currentMiniGame, setCurrentMiniGame] = useState<MiniGame | null>(null);

  // Load current storylet data
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!playArcId || !currentStoryletId) { 
        setCurrentStorylet(null); 
        setChoices([]); 
        return; 
      }
      const sl = await db.storylets.get(currentStoryletId);
      if (mounted) { 
        setCurrentStorylet(sl || null); 
        setChoices(sl?.choices ?? []); 
      }
      // Auto-launch minigame if attached
      if (sl?.miniGameRef) { 
        await launchMiniGame(sl.miniGameRef); 
      }
    })();
    return () => { mounted = false; };
  }, [playArcId, currentStoryletId]);

  // Sync custom vars display
  useEffect(() => {
    setCustomVars(JSON.stringify(vars, null, 2));
  }, [vars]);

  // Initialize minigame engine
  useEffect(() => {
    miniGameEngine.registerAllImplementations().catch(error => {
      console.warn('Failed to register minigame implementations:', error);
    });
  }, [miniGameEngine]);

  // Handle minigame launching
  useEffect(() => {
    if (pendingMiniGameId && !currentMiniGameSession) {
      handleMiniGameStart(pendingMiniGameId);
    }
  }, [pendingMiniGameId, currentMiniGameSession]);

  // Handle minigame completion
  useEffect(() => {
    if (currentMiniGameSession && currentMiniGameSession.state !== 'playing') {
      const success = currentMiniGameSession.state === 'completed';
      handleMiniGameComplete(success);
    }
  }, [currentMiniGameSession?.state]);

  const gameEngineState = useMemo(() => {
    if (useGameEngine) {
      return getGameEngineState();
    }
    return null;
  }, [useGameEngine, currentStoryletId, vars]);

  // Minigame handlers
  const handleMiniGameStart = async (miniGameId: string) => {
    try {
      const miniGame = await db.minigames.get(miniGameId);
      if (!miniGame) {
        console.error('Minigame not found:', miniGameId);
        return;
      }

      setCurrentMiniGame(miniGame);

      // Create a basic config for the minigame
      const config: MiniGameConfig = {
        id: miniGameId,
        title: miniGame.name,
        description: `Playing ${miniGame.template}`,
        template: miniGame.template as any,
        timeLimit: 60,
        ...miniGame.params
      } as any;

      const session = await miniGameEngine.startMiniGame(config);
      setCurrentMiniGameSession(session);
    } catch (error) {
      console.error('Failed to start minigame:', error);
      // Fall back to simple resolution
      await resolveMiniGame(Math.random() > 0.5);
    }
  };

  const handleMiniGameAction = (action: any) => {
    if (!currentMiniGameSession) return;
    
    try {
      const updatedSession = miniGameEngine.processAction(action);
      setCurrentMiniGameSession(updatedSession);
      
      // Check if game is complete (this will be handled by the engine automatically)
    } catch (error) {
      console.error('Minigame action failed:', error);
    }
  };

  const handleMiniGameComplete = async (success: boolean) => {
    setCurrentMiniGameSession(null);
    setCurrentMiniGame(null);
    await resolveMiniGame(success);
  };

  // Render minigame UI based on template
  const renderMiniGame = () => {
    if (!currentMiniGameSession || !currentMiniGame) return null;

    const { currentData } = currentMiniGameSession;
    
    switch (currentMiniGame.template) {
      case 'sequence-recall':
        return renderSequenceRecallGame(currentData);
      case 'quick-reaction':
        return renderQuickReactionGame(currentData);
      case 'memory-tile-flip':
        return renderMemoryTileGame(currentData);
      case 'pattern-match':
        return renderPatternMatchGame(currentData);
      case 'sorting-challenge':
        return renderSortingChallengeGame(currentData);
      default:
        return (
          <div style={{ textAlign: 'center', padding: 20 }}>
            <h4>Mini-game: {currentMiniGame.template}</h4>
            <p>This mini-game template is not yet implemented in the UI.</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16 }}>
              <button 
                className="button" 
                onClick={() => handleMiniGameComplete(true)}
                style={{ background: 'var(--ok)' }}
              >
                Simulate Success ✓
              </button>
              <button 
                className="button" 
                onClick={() => handleMiniGameComplete(false)}
                style={{ background: 'var(--warn)' }}
              >
                Simulate Failure ✗
              </button>
            </div>
          </div>
        );
    }
  };

  // Individual minigame renderers
  const renderSequenceRecallGame = (state: any) => {
    const { sequence, phase, currentStep, userInput } = state;
    
    return (
      <div style={{ textAlign: 'center', padding: 20 }}>
        <h4>🧠 Sequence Recall</h4>
        
        {phase === 'display' && (
          <div>
            <p>Memorize this sequence: {currentStep + 1}/{sequence.length}</p>
            <div style={{ fontSize: '2em', margin: '20px 0' }}>
              {sequence.slice(0, currentStep + 1).join(' → ')}
            </div>
            <button 
              className="button" 
              onClick={() => handleMiniGameAction({ type: 'DISPLAY_NEXT' })}
            >
              Next
            </button>
          </div>
        )}
        
        {phase === 'input' && (
          <div>
            <p>Enter the sequence you saw:</p>
            <div style={{ margin: '20px 0' }}>
              {userInput.join(' → ') || '(start typing)'}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {['🔴', '🔵', '🟢', '🟡', '🟣'].map(symbol => (
                <button
                  key={symbol}
                  className="button"
                  onClick={() => handleMiniGameAction({ type: 'USER_INPUT', symbol })}
                  style={{ fontSize: '1.5em', padding: '8px 12px' }}
                >
                  {symbol}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <button 
                className="button" 
                onClick={() => handleMiniGameAction({ type: 'SUBMIT' })}
                style={{ background: 'var(--ok)' }}
              >
                Submit Sequence
              </button>
              <button 
                className="button" 
                onClick={() => handleMiniGameComplete(false)}
                style={{ background: 'var(--warn)', marginLeft: 8 }}
              >
                Give Up
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderQuickReactionGame = (state: any) => {
    return (
      <div style={{ textAlign: 'center', padding: 20 }}>
        <h4>⚡ Quick Reaction</h4>
        <p>Click when the signal appears!</p>
        <div style={{ margin: '20px 0', minHeight: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {state.showSignal ? (
            <button 
              className="button" 
              onClick={() => handleMiniGameAction({ type: 'CLICK' })}
              style={{ fontSize: '2em', background: 'var(--ok)' }}
            >
              CLICK NOW!
            </button>
          ) : (
            <div style={{ fontSize: '1.2em', opacity: 0.7 }}>Wait for it...</div>
          )}
        </div>
        <button 
          className="button" 
          onClick={() => handleMiniGameComplete(false)}
          style={{ background: 'var(--warn)' }}
        >
          Give Up
        </button>
      </div>
    );
  };

  const renderMemoryTileGame = (state: any) => {
    return (
      <div style={{ textAlign: 'center', padding: 20 }}>
        <h4>🎯 Memory Tiles</h4>
        <p>Match the pairs!</p>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(4, 60px)', 
          gap: 8, 
          justifyContent: 'center',
          margin: '20px 0'
        }}>
          {(state.tiles || []).map((tile: any, index: number) => (
            <button
              key={index}
              className="button"
              onClick={() => handleMiniGameAction({ type: 'FLIP_TILE', index })}
              style={{ 
                height: 60, 
                fontSize: tile.revealed ? '1.5em' : '1em',
                background: tile.matched ? 'var(--ok)' : tile.revealed ? 'white' : 'var(--border)'
              }}
              disabled={tile.matched || tile.revealed}
            >
              {tile.revealed || tile.matched ? tile.symbol : '?'}
            </button>
          ))}
        </div>
        <button 
          className="button" 
          onClick={() => handleMiniGameComplete(false)}
          style={{ background: 'var(--warn)' }}
        >
          Give Up
        </button>
      </div>
    );
  };

  const renderPatternMatchGame = (state: any) => {
    return (
      <div style={{ textAlign: 'center', padding: 20 }}>
        <h4>🔍 Pattern Match</h4>
        <p>Find the matching pattern!</p>
        <div style={{ margin: '20px 0' }}>
          <div>Target: {state.target || '???'}</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
            {(state.options || []).map((option: string, index: number) => (
              <button
                key={index}
                className="button"
                onClick={() => handleMiniGameAction({ type: 'SELECT_OPTION', index })}
                style={{ padding: '12px 16px' }}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        <button 
          className="button" 
          onClick={() => handleMiniGameComplete(false)}
          style={{ background: 'var(--warn)' }}
        >
          Give Up
        </button>
      </div>
    );
  };

  const renderSortingChallengeGame = (state: any) => {
    return (
      <div style={{ textAlign: 'center', padding: 20 }}>
        <h4>📊 Sorting Challenge</h4>
        <p>Sort the items in the correct order!</p>
        <div style={{ margin: '20px 0' }}>
          {(state.items || []).map((item: any, index: number) => (
            <div 
              key={index} 
              style={{ 
                display: 'inline-block', 
                margin: 4, 
                padding: '8px 12px', 
                background: 'var(--pastel-lav)',
                borderRadius: 4,
                cursor: 'pointer'
              }}
              onClick={() => handleMiniGameAction({ type: 'MOVE_ITEM', index })}
            >
              {item.label || item}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          <button 
            className="button" 
            onClick={() => handleMiniGameAction({ type: 'SUBMIT_ORDER' })}
            style={{ background: 'var(--ok)' }}
          >
            Submit Order
          </button>
          <button 
            className="button" 
            onClick={() => handleMiniGameComplete(false)}
            style={{ background: 'var(--warn)', marginLeft: 8 }}
          >
            Give Up
          </button>
        </div>
      </div>
    );
  };

  const handleStartPlaytest = async () => {
    if (editorArcId) {
      await start(editorArcId);
    }
  };

  const handleJumpToSelected = async () => {
    if (selectedId) {
      await navigateToStorylet(selectedId);
    }
  };

  const handleApplyCustomVars = () => {
    try {
      const parsedVars = JSON.parse(customVars);
      // Ensure all values are numbers for the Vars type
      const numericVars: Record<string, number> = {};
      Object.entries(parsedVars).forEach(([key, value]) => {
        if (typeof value === 'number') {
          numericVars[key] = value;
        } else if (typeof value === 'string' && !isNaN(Number(value))) {
          numericVars[key] = Number(value);
        }
      });
      applyCustomVars(numericVars);
    } catch (error) {
      alert('Invalid JSON in custom variables');
    }
  };

  const handleEnableGameEngine = () => {
    initializeGameEngine();
  };

  if (!isExpanded) {
    return (
      <div className="panel" style={{ 
        position: 'fixed', 
        bottom: 20, 
        right: 20, 
        padding: '8px 12px',
        cursor: 'pointer',
        zIndex: 100,
        minWidth: 120
      }} onClick={onToggle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>🎮 Playtest</span>
          <span style={{ fontSize: '0.8em', opacity: 0.7 }}>
            {currentStorylet ? '●' : '○'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="panel" style={{ 
      position: 'fixed', 
      bottom: 20, 
      right: 20, 
      width: 400, 
      maxHeight: '70vh', 
      overflow: 'visible',
      zIndex: 100,
      padding: 16
    }}>
      {/* Scrollable content container */}
      <div style={{
        maxHeight: 'calc(70vh - 32px)', // Account for padding
        overflow: 'auto'
      }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>🎮 Playtest Panel</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button 
            className="button" 
            onClick={() => setIsDebugMode(!isDebugMode)}
            style={{ padding: '4px 8px', fontSize: '0.8em' }}
          >
            {isDebugMode ? 'Normal' : 'Debug'}
          </button>
          <button 
            className="button" 
            onClick={onToggle}
            style={{ padding: '4px 8px' }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button 
          className="button" 
          onClick={handleStartPlaytest}
          style={{ fontSize: '0.8em', padding: '6px 10px' }}
        >
          ▶️ Start Current Arc
        </button>
        <button 
          className="button" 
          onClick={handleJumpToSelected}
          disabled={!selectedId}
          style={{ fontSize: '0.8em', padding: '6px 10px' }}
        >
          🎯 Jump to Selected
        </button>
        <button 
          className="button" 
          onClick={() => navigateBack()}
          disabled={!currentStoryletId}
          style={{ fontSize: '0.8em', padding: '6px 10px' }}
        >
          ↩️ Back
        </button>
      </div>

      {/* Status Bar */}
      <div style={{ 
        background: 'var(--pastel-mint)', 
        padding: 8, 
        borderRadius: 6, 
        fontSize: '0.85em', 
        marginBottom: 16 
      }}>
        <div><strong>Arc:</strong> {playArcId || 'None'}</div>
        <div><strong>Storylet:</strong> {currentStorylet?.title || 'None'}</div>
        <div><strong>Variables:</strong> Stress {vars.stress}, Money {vars.money}</div>
        <div><strong>Clues:</strong> {journalClueIds.length}</div>
        {useGameEngine && (
          <div style={{ color: 'var(--accent)', fontWeight: 'bold' }}>
            🚀 GameEngine Active
          </div>
        )}
      </div>

      {/* Game Engine Enhancement */}
      {!useGameEngine && (
        <div style={{ 
          background: 'var(--pastel-lav)', 
          padding: 8, 
          borderRadius: 6, 
          marginBottom: 16 
        }}>
          <div style={{ fontSize: '0.85em', marginBottom: 8 }}>
            <strong>🚀 Enhanced Mode Available</strong>
          </div>
          <div style={{ fontSize: '0.8em', marginBottom: 8, opacity: 0.8 }}>
            Enable GameEngine for advanced features: history, validation, and enhanced navigation.
          </div>
          <button 
            className="button" 
            onClick={handleEnableGameEngine}
            style={{ fontSize: '0.8em', padding: '6px 12px' }}
          >
            Enable GameEngine
          </button>
        </div>
      )}

      {/* Current Storylet Display */}
      {currentStorylet ? (
        <div>
          <div style={{ 
            background: 'white', 
            padding: 12, 
            borderRadius: 6, 
            marginBottom: 16,
            border: '1px solid var(--border)'
          }}>
            <h4 style={{ margin: '0 0 8px 0' }}>{currentStorylet.title}</h4>
            {currentStorylet.text && (
              <div style={{ 
                fontSize: '0.9em', 
                lineHeight: 1.4, 
                marginBottom: 12,
                maxHeight: 100,
                overflow: 'auto'
              }}>
                {currentStorylet.text}
              </div>
            )}

            {currentStorylet.clueIds && currentStorylet.clueIds.length > 0 && (
              <div style={{ 
                background: 'var(--pastel-peach)', 
                padding: 8, 
                borderRadius: 4, 
                fontSize: '0.8em',
                marginBottom: 8
              }}>
                <strong>Clues discovered:</strong> {currentStorylet.clueIds.join(', ')}
              </div>
            )}

            {/* Choices */}
            {choices.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: '0.9em' }}>Choices:</strong>
                {choices.map(choice => (
                  <button 
                    key={choice.id}
                    className="button" 
                    onClick={() => choose(choice)}
                    style={{ 
                      textAlign: 'left', 
                      padding: '8px 10px',
                      fontSize: '0.8em',
                      background: getChoiceColor(choice.kind),
                      border: '1px solid var(--border)'
                    }}
                  >
                    <div>{choice.text}</div>
                    <div style={{ fontSize: '0.7em', opacity: 0.7, marginTop: 2 }}>
                      {getChoiceDescription(choice)}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.8em', opacity: 0.7, fontStyle: 'italic' }}>
                No choices available - this might be the end.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ 
          textAlign: 'center', 
          padding: 20, 
          opacity: 0.7,
          background: 'var(--pastel-sea)',
          borderRadius: 6
        }}>
          <div>No storylet loaded</div>
          <div style={{ fontSize: '0.8em', marginTop: 4 }}>
            Click "Start Current Arc" to begin playtesting
          </div>
        </div>
      )}

      {/* Debug Mode */}
      {isDebugMode && (
        <div style={{ 
          background: 'var(--panel)', 
          padding: 12, 
          borderRadius: 6, 
          marginTop: 16,
          border: '1px solid var(--border)'
        }}>
          <h4 style={{ margin: '0 0 12px 0', fontSize: '0.9em' }}>🐛 Debug Tools</h4>
          
          {/* Custom Variables */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: '0.8em', fontWeight: 'bold' }}>Custom Variables:</label>
            <textarea 
              value={customVars}
              onChange={(e) => setCustomVars(e.target.value)}
              style={{ 
                width: '100%', 
                height: 80, 
                fontSize: '0.7em',
                fontFamily: 'monospace',
                marginTop: 4,
                padding: 6,
                borderRadius: 4,
                border: '1px solid var(--border)'
              }}
            />
            <button 
              className="button" 
              onClick={handleApplyCustomVars}
              style={{ fontSize: '0.7em', padding: '4px 8px', marginTop: 4 }}
            >
              Apply Variables
            </button>
          </div>

          {/* GameEngine State */}
          {gameEngineState && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: '0.8em', fontWeight: 'bold' }}>GameEngine State:</label>
              <div style={{ 
                background: 'var(--bg)',
                padding: 8,
                borderRadius: 4,
                fontSize: '0.7em',
                fontFamily: 'monospace',
                maxHeight: 120,
                overflow: 'auto',
                marginTop: 4
              }}>
                <pre>{JSON.stringify(gameEngineState, null, 2)}</pre>
              </div>
            </div>
          )}

          {/* Reset */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button 
              className="button" 
              onClick={() => resetToDefaults()}
              style={{ 
                fontSize: '0.8em', 
                padding: '6px 10px', 
                background: 'var(--warn)',
                color: 'white',
                border: 'none'
              }}
            >
              🔄 Reset State
            </button>
            <button 
              className="button" 
              onClick={handleStartPlaytest}
              style={{ 
                fontSize: '0.8em', 
                padding: '6px 10px'
              }}
            >
              ▶️ Restart
            </button>
          </div>
        </div>
      )}
      </div> {/* End scrollable content container */}

      {/* Mini-game Modal */}
      {(pendingMiniGameId || currentMiniGameSession) && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 200
        }}>
          <div className="panel" style={{
            padding: 16,
            minWidth: 400,
            maxWidth: '80vw',
            maxHeight: '80vh',
            overflow: 'auto',
            background: 'var(--pastel-lav)',
            border: '2px solid var(--accent)'
          }}>
            {currentMiniGameSession ? renderMiniGame() : (
              <div style={{ textAlign: 'center' }}>
                <h4 style={{ marginTop: 0 }}>🎮 Loading Mini-game...</h4>
                <p>Initializing {pendingMiniGameId}</p>
                <button 
                  className="button" 
                  onClick={() => handleMiniGameComplete(false)}
                  style={{ background: 'var(--warn)' }}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Helper functions
function getChoiceColor(kind: string): string {
  switch (kind) {
    case 'Effect': return 'var(--pastel-mint)';
    case 'Link': return 'var(--pastel-sea)';
    case 'Create': return 'var(--pastel-lav)';
    case 'Clue': return 'var(--pastel-peach)';
    case 'ArcJump': return 'var(--pastel-rose)';
    default: return 'var(--panel)';
  }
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
      return `Create: ${choice.toId || 'not created yet'}`;
    case 'Clue':
      return `Clue: ${choice.clueId || 'unknown'}`;
    case 'ArcJump':
      return `Arc: ${choice.targetArcId || 'unknown'}`;
    default:
      return '';
  }
}