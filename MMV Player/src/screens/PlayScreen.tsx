import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../hooks/useGameState';
import type { Choice, Minigame } from '../types/content';
import type { MiniGameResult } from '../types/minigame';
import MiniGameOverlay from '../components/MiniGameOverlay';

const PlayScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const { 
    state, 
    getCurrentStorylet, 
    getAvailableChoices, 
    navigateToStorylet 
  } = useGameState();
  
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [activeMiniGame, setActiveMiniGame] = useState<Minigame | null>(null);
  const [isMiniGameOpen, setIsMiniGameOpen] = useState(false);

  const currentStorylet = getCurrentStorylet();
  const availableChoices = getAvailableChoices();

  useEffect(() => {
    // Redirect to home if no content loaded
    if (!state.contentBundle && !state.isLoading) {
      setLocation('/');
    }
  }, [state.contentBundle, state.isLoading, setLocation]);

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
      
      // Navigate to the target storylet (autosave is handled automatically)
      await navigateToStorylet(choice.targetStorylet);
      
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

      // Process mini-game outcome through NavigationEngine
      // TODO: Integrate with NavigationEngine.processMinigameOutcome()
      
      if (result?.success) {
        // Apply success rewards
        console.log('Mini-game completed successfully:', result);
        
        // Apply rewards from minigame.rewards.success
        if (activeMiniGame.rewards.success) {
          for (const reward of activeMiniGame.rewards.success) {
            switch (reward.type) {
              case 'unlock_storylet':
                // TODO: Unlock storylet
                console.log('Unlocking storylet:', reward.storylet);
                break;
              case 'add_clue':
                // TODO: Add clue to game state
                console.log('Adding clue:', reward.clue);
                break;
              case 'set_flag':
                // TODO: Set game flag
                console.log('Setting flag:', reward.flag, reward.value);
                break;
            }
          }
        }
      } else if (result === null) {
        // Game was cancelled/abandoned
        console.log('Mini-game was cancelled');
      } else {
        // Apply failure rewards/consequences
        console.log('Mini-game failed:', result);
        
        if (activeMiniGame.rewards.failure) {
          for (const reward of activeMiniGame.rewards.failure) {
            // Process failure outcomes...
            console.log('Processing failure reward:', reward);
          }
        }
      }

      // Continue with original choice navigation if there was a target
      const originalChoice = availableChoices.find(c => c.minigameRef === activeMiniGame.id);
      if (originalChoice?.targetStorylet) {
        await new Promise(resolve => setTimeout(resolve, 300));
        navigateToStorylet(originalChoice.targetStorylet);
      }

      // TODO: Trigger autosave after mini-game completion
      console.log('TODO: Autosave after mini-game completion');

    } catch (error) {
      console.error('Failed to process mini-game result:', error);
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

        <button 
          className="journal-btn"
          onClick={handleJournalOpen}
          aria-label="Open journal"
          disabled={isTransitioning}
        >
          📓 Journal
        </button>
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