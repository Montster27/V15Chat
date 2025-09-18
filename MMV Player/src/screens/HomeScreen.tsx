import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../context/GameStateContext';
import { useBundles } from '../hooks/useBundles';
import SaveService from '../services/SaveService';
import BundleService from '../services/BundleService';
import BundleSelector from '../components/BundleSelector';
import type { Profile } from '../services/database';
import type { PlayerBundleInfo } from '../services/BundleService';
import DatabaseService from '../services/database';

const HomeScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const { state, loadContent, resetGame, loadSaveState, navigateToStorylet } = useGameState();
  const { getActiveBundle } = useBundles();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBundleSelector, setShowBundleSelector] = useState(false);

  useEffect(() => {
    loadProfiles();
  }, []);

  // Auto-load active bundle content on mount if available
  useEffect(() => {
    (async () => {
      try {
        if (!state.contentBundle) {
          // Prefer asking BundleService (reads AppData/active), fallback to hook
          const service = BundleService.getInstance();
          let active: PlayerBundleInfo | null = (await service.getActiveBundle()) as PlayerBundleInfo | null;
          if (!active) {
            active = getActiveBundle();
          }
          if (active) {
            let contentPath = '';
            try {
              const { appDataDir, join } = await import('@tauri-apps/api/path');
              const appData = await appDataDir();
              contentPath = await join(appData, 'content', String(active.folderName || active.dirName));
            } catch {
              contentPath = `/data/content/${active.folderName || active.dirName}`;
            }
            console.debug('[Home] Auto-loading active bundle from', contentPath);
            await loadContent(contentPath);
          } else {
            console.debug('[Home] No active bundle yet');
          }
        }
      } catch (e) {
        console.error('Failed to auto-load active bundle:', e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getActiveBundle, state.contentBundle]);

  const loadProfiles = async () => {
    try {
      const dbService = DatabaseService.getInstance();
      await dbService.initialize();
      
      const saveService = SaveService.getInstance();
      const profileList = await saveService.getProfiles();
      setProfiles(profileList);
    } catch (error) {
      console.error('Failed to load profiles:', error);
      setError('Failed to load save data');
    }
  };

  const loadActiveBundle = async () => {
    const activeBundle = getActiveBundle();
    if (!activeBundle) {
      setError('No active bundle selected. Please choose a story bundle.');
      return false;
    }

    // Resolve content path from Tauri app data directory
    let contentPath = '';
    try {
      const { appDataDir, join } = await import('@tauri-apps/api/path');
      const appData = await appDataDir();
      contentPath = await join(appData, 'content', activeBundle.dirName);
    } catch {
      // Fallback for web preview
      contentPath = `/data/content/${activeBundle.dirName}`;
    }
    await loadContent(contentPath);
    return true;
  };

  const handleContinue = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Find most recently played profile
      const recentProfile = profiles.reduce((prev, current) => 
        (current.last_played && (!prev.last_played || current.last_played > prev.last_played)) 
          ? current 
          : prev
      );

      if (!recentProfile) {
        setError('No profiles found. Please start a new game.');
        setIsLoading(false);
        return;
      }

      // Load content from active bundle
      const contentLoaded = await loadActiveBundle();
      if (!contentLoaded) {
        setIsLoading(false);
        return; // Error already set by loadActiveBundle
      }
      
      // Support explicit selection from SaveLoadScreen via sessionStorage
      const selectedProfileId = sessionStorage.getItem('mmv:selectedProfileId');
      const selectedSlot = sessionStorage.getItem('mmv:selectedSlot');
      if (selectedProfileId && selectedSlot) {
        try {
          const save = await SaveService.getInstance().loadSlot(Number(selectedProfileId), Number(selectedSlot));
          if (save) {
            loadSaveState(save.state);
            console.log('Loaded selected save slot', selectedSlot, 'for profile', selectedProfileId);
          }
        } finally {
          sessionStorage.removeItem('mmv:selectedProfileId');
          sessionStorage.removeItem('mmv:selectedSlot');
        }
      } else {
        // Fallback: Try to load latest autosave
        const saveService = SaveService.getInstance();
        const latestAuto = await saveService.latestAuto(recentProfile.id);
        if (latestAuto) {
          loadSaveState(latestAuto.state);
          console.log('Loaded save state from:', latestAuto.save.updated_at);
        }
      }

      setLocation('/play');
    } catch (error) {
      console.error('Failed to continue game:', error);
      setError('Failed to continue game');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewGame = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Load content from active bundle
      const contentLoaded = await loadActiveBundle();
      if (!contentLoaded) {
        setIsLoading(false);
        return; // Error already set by loadActiveBundle
      }

      await resetGame();
      setLocation('/play');
    } catch (error) {
      console.error('Failed to start new game:', error);
      setError('Failed to start new game');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadGame = () => {
    setLocation('/saves');
  };

  const handleSettings = () => {
    setLocation('/settings');
  };

  const handleBundles = () => {
    setLocation('/bundles');
  };

  const handleStartFromEntry = async () => {
    try {
      if (!state.contentBundle) return;
      const entryArc = state.contentBundle.arcs.find(a => a.id === state.contentBundle!.manifest.entryArc) || state.contentBundle.arcs[0];
      const targetId = entryArc?.initialStorylet || state.contentBundle.storylets[0]?.id || null;
      if (!targetId) {
        setError('No entry storylet found in the current content.');
        return;
      }
      await navigateToStorylet(targetId);
      setLocation('/play');
    } catch (e) {
      console.error('Failed to start from entry:', e);
      setError('Failed to start from entry storylet');
    }
  };

  const handleBundleSelect = (bundle: PlayerBundleInfo) => {
    console.log('Selected bundle:', bundle);
    // Bundle is automatically set as active by the BundleSelector component
  };

  const handleToggleBundleSelector = () => {
    setShowBundleSelector(!showBundleSelector);
  };

  const canContinue = profiles.length > 0 && profiles.some(p => p.last_played);
  const canStartFromEntry = !!state.contentBundle && !state.isLoading && !state.currentStorylet;

  return (
    <div className="screen home-screen">
      <header className="screen-header">
        <h1 className="app-title">
          MMV Interactive Fiction Player
        </h1>
        <p className="app-subtitle">
          Choose your adventure
        </p>
      </header>

      <div className="home-content">
        <nav className="main-menu" role="navigation" aria-label="Main navigation">
          <button
            className="menu-item menu-item-primary"
            onClick={handleContinue}
            disabled={!canContinue || isLoading}
            aria-describedby="continue-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">▶️</span>
            <span className="menu-item-text">Continue</span>
          </button>
          <div id="continue-desc" className="sr-only">
            Continue from your most recent save
          </div>

          <button
            className="menu-item"
            onClick={handleNewGame}
            disabled={isLoading}
            aria-describedby="new-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">🆕</span>
            <span className="menu-item-text">New Game</span>
          </button>
          <div id="new-desc" className="sr-only">
            Start a new adventure from the beginning
          </div>

          {canStartFromEntry && (
            <button
              className="menu-item"
              onClick={handleStartFromEntry}
              disabled={isLoading}
              aria-describedby="start-entry-desc"
            >
              <span className="menu-item-icon" aria-hidden="true">🚀</span>
              <span className="menu-item-text">Start from entry storylet</span>
            </button>
          )}
          <div id="start-entry-desc" className="sr-only">
            Jump to the entry storylet of the loaded content bundle
          </div>

          <button
            className="menu-item"
            onClick={handleLoadGame}
            disabled={isLoading}
            aria-describedby="load-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">📁</span>
            <span className="menu-item-text">Load Game</span>
          </button>
          <div id="load-desc" className="sr-only">
            Load a specific save file
          </div>

          <button
            className="menu-item"
            onClick={handleSettings}
            disabled={isLoading}
            aria-describedby="settings-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">⚙️</span>
            <span className="menu-item-text">Settings</span>
          </button>
          <div id="settings-desc" className="sr-only">
            Adjust game preferences and accessibility options
          </div>

          <button
            className="menu-item"
            onClick={() => setLocation('/profiles')}
            disabled={isLoading}
            aria-describedby="profiles-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">👤</span>
            <span className="menu-item-text">Profiles</span>
          </button>
          <div id="profiles-desc" className="sr-only">
            Manage player profiles (create, switch, delete)
          </div>

          <button
            className="menu-item"
            onClick={handleBundles}
            disabled={isLoading}
            aria-describedby="bundles-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">📦</span>
            <span className="menu-item-text">Story Bundles</span>
          </button>
          <div id="bundles-desc" className="sr-only">
            Browse and manage story content
          </div>

          <button
            className="menu-item menu-item-secondary"
            onClick={handleToggleBundleSelector}
            disabled={isLoading}
            aria-describedby="quick-select-desc"
          >
            <span className="menu-item-icon" aria-hidden="true">🔄</span>
            <span className="menu-item-text">
              {showBundleSelector ? 'Hide Stories' : 'Quick Select Story'}
            </span>
          </button>
          <div id="quick-select-desc" className="sr-only">
            Quickly switch between available story bundles
          </div>
        </nav>

        {/* Quick Bundle Selector */}
        {showBundleSelector && (
          <div className="bundle-selector-panel">
            <BundleSelector
              onBundleSelect={handleBundleSelect}
              className="home-bundle-selector"
              compact={true}
            />
          </div>
        )}

        {error && (
          <div className="error-banner" role="alert" aria-live="polite">
            <span className="error-icon" aria-hidden="true">⚠️</span>
            <span className="error-text">{error}</span>
          </div>
        )}

        {profiles.length > 0 && (
          <div className="profile-info">
            <h2 className="profile-header">Recent Activity</h2>
            <ul className="profile-list" role="list">
              {profiles.slice(0, 3).map(profile => (
                <li key={profile.id} className="profile-item" role="listitem">
                  <div className="profile-name">{profile.name}</div>
                  <div className="profile-meta">
                    {profile.last_played && (
                      <span className="profile-last-played">
                        Last played: {new Date(profile.last_played).toLocaleDateString()}
                      </span>
                    )}
                    <span className="profile-playtime">
                      Playtime: {Math.floor(profile.playtime_minutes / 60)}h {profile.playtime_minutes % 60}m
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isLoading && (
          <div className="loading-overlay" role="status" aria-live="polite">
            <div className="loading-spinner" aria-hidden="true"></div>
            <span className="loading-text">Loading...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomeScreen;