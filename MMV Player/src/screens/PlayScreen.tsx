import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../context/GameStateContext';
import type { Choice, Minigame, MinigameReward } from '../types/content';
import type { MiniGameResult } from '../types/minigame';
import MiniGameOverlay from '../components/MiniGameOverlay';

const ManualSaveButton: React.FC<{ disabled?: boolean }> = ({ disabled }) => {
  const { saveManual } = useGameState();
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveManual();
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      className="save-btn"
      onClick={handleSave}
      aria-label="Save game"
      disabled={disabled || saving}
      title="Create a manual save"
    >
      💾 {saving ? 'Saving...' : 'Save'}
    </button>
  );
};

const PlayScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const {
    state,
    getCurrentStorylet,
    getAvailableChoices,
    navigateToStorylet,
    applyEffects,
    completeMinigame,
  } = useGameState();
  
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [activeMiniGame, setActiveMiniGame] = useState<Minigame | null>(null);
  const [isMiniGameOpen, setIsMiniGameOpen] = useState(false);

  const currentStorylet = getCurrentStorylet();
  const availableChoices = getAvailableChoices();

  // Debug: Log choices to see if effects are present
  useEffect(() => {
    if (availableChoices.length > 0) {
      console.log('🔍 [PlayScreen] Available choices:', availableChoices.map(c => ({
        id: c.id,
        text: c.text,
        effect: c.effect
      })));
    }
  }, [availableChoices]);

  useEffect(() => {
    // Redirect to home if no content loaded
    if (!state.contentBundle && !state.isLoading) {
      setLocation('/');
    }
  }, [state.contentBundle, state.isLoading, setLocation]);

  // If a minigame was requested via session (e.g., from a clue), open it when content is ready
  useEffect(() => {
    (async () => {
      if (!state.contentBundle || isMiniGameOpen || activeMiniGame) {
        return;
      }

      const mgId = sessionStorage.getItem('mmv:startMinigameId');

      if (!mgId) return;

      const mg = state.contentBundle.minigames.find(m => m.id === mgId);

      if (mg) {
        setActiveMiniGame(mg);
        setIsMiniGameOpen(true);
        // Clear only after we actually opened it
        sessionStorage.removeItem('mmv:startMinigameId');
      }
      // If not found yet, keep the session key for a later render when content is ready
    })();
  }, [state.contentBundle, isMiniGameOpen, activeMiniGame]);

  // Auto-open if the current storylet declares a mini game (Studio exports miniGameRef on the storylet)
  useEffect(() => {
    if (!state.contentBundle || !currentStorylet || isMiniGameOpen || activeMiniGame) return;

    // Studio has used both miniGameRef and minigameRef in different spots; support both.
    const sl: any = currentStorylet as any;
    const mgId: string | undefined = sl.miniGameRef || sl.minigameRef;
    if (!mgId) return;

    const mg = state.contentBundle.minigames.find(m => m.id === mgId);
    if (mg && !state.completedMinigames.includes(mg.id)) {
      setActiveMiniGame(mg);
      setIsMiniGameOpen(true);
    }
  }, [state.contentBundle, currentStorylet, isMiniGameOpen, activeMiniGame, state.completedMinigames]);

  const handleChoiceSelect = async (choice: Choice) => {
    if (isTransitioning || !choice.targetStorylet) return;

    // Check if this choice requires a mini-game
    if (choice.minigameRef) {
      const minigame = state.contentBundle?.minigames.find(mg => mg.id === choice.minigameRef);
      if (minigame) {
        setActiveMiniGame(minigame);
        setIsMiniGameOpen(true);
        return; // Don't navigate yet, wait for mini-game completion
      }
    }

    setIsTransitioning(true);
    setSelectedChoiceId(choice.id);

    try {
      // Use a small delay for better UX feedback
      await new Promise(resolve => setTimeout(resolve, 300));

      console.log('🎯 [PlayScreen] Choice selected:', {
        choiceText: choice.text,
        targetStorylet: choice.targetStorylet,
        effect: choice.effect
      });

      // Navigate to the target storylet with variable effects (autosave is handled automatically)
      await navigateToStorylet(choice.targetStorylet, choice.effect);

    } catch (error) {
      console.error('Failed to navigate:', error);
    } finally {
      setIsTransitioning(false);
      setSelectedChoiceId(null);
    }
  };

  const handleMiniGameComplete = async (result: MiniGameResult | null) => {
    setIsMiniGameOpen(false);
    if (!activeMiniGame) return;

    try {
      setIsTransitioning(true);

      const nextFromRewards = (rewards: MinigameReward[]) =>
        (rewards.find(r => r.type === 'unlock_storylet' && r.storylet)?.storylet) || null;

      let nextTarget: string | null = null;

      if (result && result.success) {
        const rewards = activeMiniGame.rewards?.success ?? [];
        if (rewards.length) applyEffects(rewards as any);
        await completeMinigame(activeMiniGame.id);
        nextTarget = nextFromRewards(rewards) || (activeMiniGame as any).successStoryletId || null;
      } else if (result && !result.success && !result.data?.cancelled) {
        const rewards = activeMiniGame.rewards?.failure ?? [];
        if (rewards.length) applyEffects(rewards as any);
        await completeMinigame(activeMiniGame.id);
        nextTarget = nextFromRewards(rewards) || (activeMiniGame as any).failureStoryletId || null;
      }
      // If cancelled (result.data.cancelled === true), skip rewards and just close

      // Fallback: continue along the originating choice if present
      if (!nextTarget) {
        const originalChoice = availableChoices.find(c => c.minigameRef === activeMiniGame.id);
        if (originalChoice?.targetStorylet) nextTarget = originalChoice.targetStorylet;
      }

      if (nextTarget) await navigateToStorylet(nextTarget);
    } finally {
      setActiveMiniGame(null);
      setIsTransitioning(false);
    }
  };

  const handleJournalOpen = () => {
    setLocation('/journal');
  };

  const handleBackToHome = () => {
    setLocation('/');
  };

  if (!currentStorylet) {
    return (
      <div className="screen play-screen">
        <div className="play-header">
          <button 
            className="back-btn"
            onClick={handleBackToHome}
            aria-label="Return to home screen"
          >
            ← Home
          </button>
        </div>
        
        <div className="no-content" role="status">
          <h2>No storylet available</h2>
          <p>The story has ended or no content is loaded.</p>
          <button 
            className="btn btn-primary"
            onClick={handleBackToHome}
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen play-screen">
      {/* Header with navigation */}
      <header className="play-header">
        <button 
          className="back-btn"
          onClick={handleBackToHome}
          aria-label="Return to home screen"
          disabled={isTransitioning}
        >
          ← Home
        </button>
        
        <div className="play-info">
          {state.currentArc && (
            <span className="current-arc">Arc: {state.currentArc}</span>
          )}
        </div>

        <div className="play-actions">
          <button 
            className="journal-btn"
            onClick={handleJournalOpen}
            aria-label="Open journal"
            disabled={isTransitioning}
          >
            📓 Journal
          </button>
          <ManualSaveButton disabled={isTransitioning} />
        </div>
      </header>

      {/* Main storylet content */}
      <main className="storylet-container" role="main">
        <article 
          className="storylet-content"
          aria-labelledby="storylet-title"
          aria-describedby="storylet-body"
        >
          {/* Storylet Title */}
          <header className="storylet-header">
            <h1 id="storylet-title" className="storylet-title">
              {currentStorylet.title}
            </h1>
            {currentStorylet.subtitle && (
              <p className="storylet-subtitle">
                {currentStorylet.subtitle}
              </p>
            )}
          </header>

          {/* Storylet Media (if any) */}
          {currentStorylet.media && (
            <div className="storylet-media">
              {currentStorylet.media.type === 'image' && (
                <img 
                  src={currentStorylet.media.url}
                  alt={currentStorylet.media.alt || "Story illustration"}
                  className="storylet-image"
                />
              )}
              {currentStorylet.media.type === 'audio' && (
                <audio 
                  controls
                  src={currentStorylet.media.url}
                  className="storylet-audio"
                  aria-label="Story audio"
                >
                  Your browser does not support audio playback.
                </audio>
              )}
            </div>
          )}

          {/* Storylet Body */}
          <div id="storylet-body" className="storylet-body">
            {currentStorylet.content.split('\n').map((paragraph, index) => (
              <p key={index} className="storylet-paragraph">
                {paragraph}
              </p>
            ))}
          </div>

          {/* Story Statistics */}
          <div className="storylet-stats" aria-label="Story progress">
            <div className="stat-item">
              <span className="stat-label">Clues discovered:</span>
              <span className="stat-value">{state.discoveredClues.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Choices made:</span>
              <span className="stat-value">{state.history.length}</span>
            </div>
          </div>

          {/* Character Variables */}
          <div className="storylet-variables" aria-label="Character status">
            <div className="variables-grid">
              <div className="variable-item">
                <span className="variable-label">😰 Stress:</span>
                <span className="variable-value">{state.variables.stress}</span>
              </div>
              <div className="variable-item">
                <span className="variable-label">⚡ Energy:</span>
                <span className="variable-value">{state.variables.energy}</span>
              </div>
              <div className="variable-item">
                <span className="variable-label">💰 Money:</span>
                <span className="variable-value">{state.variables.money}</span>
              </div>
              <div className="variable-item">
                <span className="variable-label">👥 Social Net:</span>
                <span className="variable-value">{state.variables.socialNet}</span>
              </div>
              <div className="variable-item">
                <span className="variable-label">🧠 Knowledge:</span>
                <span className="variable-value">{state.variables.knowledge}</span>
              </div>
            </div>
          </div>
        </article>

        {/* Choices Section */}
        <section 
          className="choices-container"
          aria-labelledby="choices-heading"
        >
          <h2 id="choices-heading" className="choices-heading">
            What do you do next?
          </h2>
          
          {availableChoices.length === 0 ? (
            <div className="no-choices" role="status">
              <p>The story has reached its end.</p>
              <button 
                className="btn btn-primary"
                onClick={handleBackToHome}
              >
                Return Home
              </button>
            </div>
          ) : (
            <ul className="choices-list" role="list">
              {availableChoices.map((choice, index) => (
                <li key={choice.id} className="choice-item" role="listitem">
                  <button
                    className={`choice-btn ${selectedChoiceId === choice.id ? 'choice-selected' : ''}`}
                    onClick={() => handleChoiceSelect(choice)}
                    disabled={isTransitioning}
                    aria-describedby={`choice-desc-${choice.id}`}
                    autoFocus={index === 0} // Focus first choice for keyboard users
                  >
                    <span className="choice-text">{choice.text}</span>
                    {choice.hint && (
                      <span className="choice-hint">{choice.hint}</span>
                    )}
                    {isTransitioning && selectedChoiceId === choice.id && (
                      <span className="choice-loading" aria-hidden="true">
                        ⏳
                      </span>
                    )}
                  </button>
                  
                  <div id={`choice-desc-${choice.id}`} className="sr-only">
                    Choice {index + 1} of {availableChoices.length}
                    {choice.hint && `: ${choice.hint}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Loading overlay during transitions */}
        {isTransitioning && (
          <div 
            className="transition-overlay"
            role="status"
            aria-live="polite"
            aria-label="Processing your choice"
          >
            <div className="transition-spinner" aria-hidden="true"></div>
            <span className="transition-text">Loading next part...</span>
          </div>
        )}
      </main>

      {/* Mini-game overlay */}
      <MiniGameOverlay
        isOpen={isMiniGameOpen}
        minigame={activeMiniGame}
        onClose={handleMiniGameComplete}
      />

    </div>
  );
};

export default PlayScreen;