import React, { useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../context/GameStateContext';

interface JournalEntry {
  id: string;
  type: 'storylet' | 'clue' | 'choice';
  title: string;
  content: string;
  timestamp: string;
  storyletId?: string;
}

const JournalScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const { state } = useGameState();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'clues' | 'history' | 'all'>('clues');
  const [expandedClues, setExpandedClues] = useState<Set<string>>(new Set());

  // Get all clues with discovery status
  const allClues = useMemo(() => {
    if (!state.contentBundle) return [];
    
    return state.contentBundle.clues.map(clue => ({
      ...clue,
      isDiscovered: state.discoveredClues.includes(clue.id),
    }));
  }, [state.contentBundle, state.discoveredClues]);

  // Filter clues based on search and discovery status
  const filteredClues = useMemo(() => {
    let clues = allClues;
    
    if (activeTab === 'clues') {
      clues = clues.filter(clue => clue.isDiscovered);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      clues = clues.filter(clue => 
        clue.name.toLowerCase().includes(term) ||
        clue.description.toLowerCase().includes(term) ||
        clue.category?.toLowerCase().includes(term)
      );
    }
    
    return clues;
  }, [allClues, searchTerm, activeTab]);

  // Generate journal entries from history
  const journalEntries = useMemo(() => {
    if (!state.contentBundle) return [];
    
    const entries: JournalEntry[] = [];
    
    // Add storylet history
    state.history.forEach((storyletId, index) => {
      const storylet = state.contentBundle!.storylets.find(s => s.id === storyletId);
      if (storylet) {
        entries.push({
          id: `history-${index}`,
          type: 'storylet',
          title: storylet.title,
          content: storylet.content.substring(0, 150) + '...',
          timestamp: new Date(Date.now() - (state.history.length - index) * 60000).toISOString(),
          storyletId: storylet.id,
        });
      }
    });
    
    // Add discovered clues
    state.discoveredClues.forEach(clueId => {
      const clue = state.contentBundle!.clues.find(c => c.id === clueId);
      if (clue) {
        entries.push({
          id: `clue-${clue.id}`,
          type: 'clue',
          title: `Discovered: ${clue.name}`,
          content: clue.description,
          timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(), // Random within last day
        });
      }
    });
    
    return entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [state.contentBundle, state.history, state.discoveredClues]);

  // Filter journal entries
  const filteredEntries = useMemo(() => {
    let entries = journalEntries;
    
    if (activeTab === 'history') {
      entries = entries.filter(entry => entry.type === 'storylet');
    } else if (activeTab === 'clues') {
      entries = entries.filter(entry => entry.type === 'clue');
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      entries = entries.filter(entry => 
        entry.title.toLowerCase().includes(term) ||
        entry.content.toLowerCase().includes(term)
      );
    }
    
    return entries;
  }, [journalEntries, searchTerm, activeTab]);

  const handleBack = () => {
    setLocation('/play');
  };

  const handleClueToggle = (clueId: string) => {
    const newExpanded = new Set(expandedClues);
    if (newExpanded.has(clueId)) {
      newExpanded.delete(clueId);
    } else {
      newExpanded.add(clueId);
    }
    setExpandedClues(newExpanded);
  };

  const handleSearchClear = () => {
    setSearchTerm('');
  };

  return (
    <div className="screen journal-screen">
      {/* Header */}
      <header className="journal-header">
        <button 
          className="back-btn"
          onClick={handleBack}
          aria-label="Return to game"
        >
          ← Back to Game
        </button>
        
        <h1 className="journal-title">Journal</h1>
        
        <div className="journal-stats">
          <span className="stat-item">
            <span className="stat-value">{state.discoveredClues.length}</span>
            <span className="stat-label">clues</span>
          </span>
          <span className="stat-item">
            <span className="stat-value">{state.history.length}</span>
            <span className="stat-label">steps</span>
          </span>
        </div>
      </header>

      {/* Search and Filter Controls */}
      <div className="journal-controls">
        <div className="search-container">
          <label htmlFor="journal-search" className="sr-only">
            Search journal entries and clues
          </label>
          <input
            id="journal-search"
            type="search"
            placeholder="Search clues and entries..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
            aria-describedby="search-help"
          />
          <div id="search-help" className="sr-only">
            Search through your discovered clues and story history
          </div>
          
          {searchTerm && (
            <button
              className="search-clear"
              onClick={handleSearchClear}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="tab-container" role="tablist" aria-label="Journal sections">
          <button
            role="tab"
            aria-selected={activeTab === 'clues'}
            aria-controls="journal-content"
            className={`tab ${activeTab === 'clues' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('clues')}
          >
            Clues ({state.discoveredClues.length})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'history'}
            aria-controls="journal-content"
            className={`tab ${activeTab === 'history' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            History ({state.history.length})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'all'}
            aria-controls="journal-content"
            className={`tab ${activeTab === 'all' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            All ({journalEntries.length})
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main 
        id="journal-content"
        className="journal-content"
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
      >
        {/* Clues View */}
        {activeTab === 'clues' && (
          <section className="clues-section" aria-label="Discovered clues">
            {filteredClues.length === 0 ? (
              <div className="empty-state" role="status">
                {searchTerm ? (
                  <p>No clues found matching "{searchTerm}"</p>
                ) : (
                  <p>No clues discovered yet. Keep exploring to uncover secrets!</p>
                )}
              </div>
            ) : (
              <div className="clues-grid">
                {filteredClues.map(clue => {
                  console.log('[JournalScreen] Processing clue:', {
                    clueId: clue.id,
                    clue: clue,
                    miniGameRef: clue.miniGameRef,
                    allMinigames: state.contentBundle?.minigames || [],
                  });
                  // Find minigame referenced by this clue
                  const linkedMinigames = clue.miniGameRef 
                    ? state.contentBundle?.minigames?.filter(m => m.id === clue.miniGameRef) || []
                    : [];
                  console.log('[JournalScreen] Linked minigames for clue', clue.id, ':', linkedMinigames);
                  return (
                    <article 
                      key={clue.id} 
                      className={`clue-card ${clue.isDiscovered ? 'clue-discovered' : 'clue-hidden'}`}
                      aria-labelledby={`clue-title-${clue.id}`}
                    >
                      <header className="clue-header">
                        <h3 id={`clue-title-${clue.id}`} className="clue-title">
                          {clue.name}
                        </h3>
                        {clue.category && (
                          <span className="clue-category">{clue.category}</span>
                        )}
                        {clue.isDiscovered && (
                          <button
                            className="clue-expand"
                            onClick={() => handleClueToggle(clue.id)}
                            aria-expanded={expandedClues.has(clue.id)}
                            aria-controls={`clue-content-${clue.id}`}
                            aria-label={`${expandedClues.has(clue.id) ? 'Collapse' : 'Expand'} clue details`}
                          >
                            {expandedClues.has(clue.id) ? '▼' : '▶'}
                          </button>
                        )}
                      </header>
                      
                      {clue.isDiscovered && (
                        <div 
                          id={`clue-content-${clue.id}`}
                          className={`clue-content ${expandedClues.has(clue.id) ? 'clue-expanded' : ''}`}
                        >
                          <p className="clue-description">{clue.description}</p>
                          {clue.hints.length > 0 && expandedClues.has(clue.id) && (
                            <div className="clue-hints">
                              <strong>Hints:</strong>
                              <ul className="clue-hints-list">
                                {clue.hints.map((hint, index) => (
                                  <li key={index}>{hint}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          
                          {/* Minigame action if any minigame links to this clue */}
                          {linkedMinigames.length > 0 && (
                            <div className="clue-actions">
                              {linkedMinigames.slice(0,1).map(mg => {
                                console.log('[JournalScreen] Linked minigame for clue:', {
                                  clueId: clue.id,
                                  minigameId: mg.id,
                                  minigameName: mg.name,
                                });
                                return (
                                  <button
                                    key={mg.id}
                                    className="btn btn-primary btn-small"
                                    onClick={() => {
                                      console.log('[JournalScreen] Investigate clicked, setting minigame:', mg.id);
                                      sessionStorage.setItem('mmv:startMinigameId', mg.id);
                                      console.log('[JournalScreen] SessionStorage after set:', sessionStorage.getItem('mmv:startMinigameId'));
                                      setLocation('/play');
                                    }}
                                    aria-label={`Play minigame: ${mg.name}`}
                                  >
                                    Investigate
                                  </button>
                                );
                              })}
                              {linkedMinigames.length > 1 && (
                                <span className="clue-minigame-count">(+{linkedMinigames.length - 1} more)</span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      
                      {!clue.isDiscovered && (
                        <div className="clue-placeholder">
                          <span className="clue-placeholder-text">??? Hidden clue</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* History and All Views */}
        {(activeTab === 'history' || activeTab === 'all') && (
          <section className="entries-section" aria-label="Journal entries">
            {filteredEntries.length === 0 ? (
              <div className="empty-state" role="status">
                {searchTerm ? (
                  <p>No entries found matching "{searchTerm}"</p>
                ) : (
                  <p>No entries yet. Your journey will be recorded here.</p>
                )}
              </div>
            ) : (
              <div className="entries-timeline">
                {filteredEntries.map(entry => (
                  <article 
                    key={entry.id} 
                    className={`entry-card entry-${entry.type}`}
                    aria-labelledby={`entry-title-${entry.id}`}
                  >
                    <div className="entry-marker" aria-hidden="true">
                      {entry.type === 'storylet' && '📖'}
                      {entry.type === 'clue' && '🔍'}
                      {entry.type === 'choice' && '🎯'}
                    </div>
                    
                    <div className="entry-content">
                      <header className="entry-header">
                        <h3 id={`entry-title-${entry.id}`} className="entry-title">
                          {entry.title}
                        </h3>
                        <time 
                          className="entry-timestamp"
                          dateTime={entry.timestamp}
                        >
                          {new Date(entry.timestamp).toLocaleString()}
                        </time>
                      </header>
                      
                      <p className="entry-text">{entry.content}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Search Results Summary */}
        {searchTerm && (
          <div className="search-summary" role="status" aria-live="polite">
            Found {
              activeTab === 'clues' ? filteredClues.length : 
              filteredEntries.length
            } results for "{searchTerm}"
          </div>
        )}
      </main>
    </div>
  );
};

export default JournalScreen;