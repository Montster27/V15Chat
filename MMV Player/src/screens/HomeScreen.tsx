import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../hooks/useGameState';
import SaveService from '../services/SaveService';
import type { Profile } from '../services/database';
import DatabaseService from '../services/database';

const HomeScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const { loadContent, resetGame, loadSaveState } = useGameState();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProfiles();
  }, []);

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

      // Load content first
      await loadContent('/content/default');
      
      // Try to load latest autosave
      const saveService = SaveService.getInstance();
      const latestAuto = await saveService.latestAuto(recentProfile.id);
      
      if (latestAuto) {
        // Load the save state into the game engine
        loadSaveState(latestAuto.state);
        console.log('Loaded save state from:', latestAuto.save.updated_at);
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
      await loadContent('/content/default');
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
    // TODO: Navigate to load game screen or modal
    console.log('Load game functionality - to be implemented');
  };

  const handleSettings = () => {
    setLocation('/settings');
  };

  const handleBundles = () => {
    setLocation('/bundles');
  };

  const canContinue = profiles.length > 0 && profiles.some(p => p.last_played);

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
        </nav>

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