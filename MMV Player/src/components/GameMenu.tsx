import React, { useState, useEffect } from 'react';
import SaveService from '../services/SaveService';
import type { Profile, Save } from '../services/database';
import DatabaseService from '../services/database';
import './GameMenu.css';

interface GameMenuProps {
  onStartGame: (options: { isNew: boolean; profileId?: number; slot?: number; profileName?: string }) => void;
}

export const GameMenu: React.FC<GameMenuProps> = ({ onStartGame }) => {
  const [currentView, setCurrentView] = useState<'main' | 'profiles' | 'saves' | 'newProfile'>('main');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [saves, setSaves] = useState<Save[]>([]);
  const [newProfileName, setNewProfileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initializeDatabase();
  }, []);

  const initializeDatabase = async () => {
    try {
      const dbService = DatabaseService.getInstance();
      await dbService.initialize();
      await loadProfiles();
    } catch (error) {
      console.error('Failed to initialize database:', error);
      setError('Failed to initialize save system');
    }
  };

  const loadProfiles = async () => {
    try {
      const saveService = SaveService.getInstance();
      const profileList = await saveService.getProfiles();
      setProfiles(profileList);
    } catch (error) {
      console.error('Failed to load profiles:', error);
      setError('Failed to load profiles');
    }
  };

  const loadSaves = async (profileId: number) => {
    try {
      const saveService = SaveService.getInstance();
      const saveList = await saveService.listSaves(profileId);
      setSaves(saveList);
    } catch (error) {
      console.error('Failed to load saves:', error);
      setError('Failed to load saves');
    }
  };

  const createNewProfile = async () => {
    if (!newProfileName.trim()) {
      setError('Profile name cannot be empty');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const saveService = SaveService.getInstance();
      const newProfile = await saveService.createProfile(newProfileName.trim());
      await loadProfiles();
      setNewProfileName('');
      setCurrentView('profiles');
      
      // Auto-start new game with this profile
      onStartGame({ 
        isNew: true, 
        profileId: newProfile.id, 
        profileName: newProfile.name 
      });
    } catch (error) {
      console.error('Failed to create profile:', error);
      setError(error instanceof Error ? error.message : 'Failed to create profile');
    } finally {
      setIsLoading(false);
    }
  };

  const continueGame = async () => {
    if (!profiles.length) {
      setCurrentView('newProfile');
      return;
    }

    // Find the most recently played profile
    const recentProfile = profiles.reduce((prev, current) => 
      (current.last_played && (!prev.last_played || current.last_played > prev.last_played)) 
        ? current 
        : prev
    );

    setIsLoading(true);
    setError(null);

    try {
      const saveService = SaveService.getInstance();
      const latestAuto = await saveService.latestAuto(recentProfile.id);
      
      if (latestAuto) {
        onStartGame({ 
          isNew: false, 
          profileId: recentProfile.id, 
          slot: latestAuto.save.slot,
          profileName: recentProfile.name
        });
      } else {
        // No autosave found, start new game
        onStartGame({ 
          isNew: true, 
          profileId: recentProfile.id, 
          profileName: recentProfile.name 
        });
      }
    } catch (error) {
      console.error('Failed to continue game:', error);
      setError('Failed to continue game');
    } finally {
      setIsLoading(false);
    }
  };

  const selectProfile = async (profile: Profile) => {
    setSelectedProfile(profile);
    await loadSaves(profile.id);
    setCurrentView('saves');
  };

  const loadSaveSlot = (save: Save) => {
    onStartGame({ 
      isNew: false, 
      profileId: save.profile_id, 
      slot: save.slot,
      profileName: selectedProfile?.name || 'Unknown'
    });
  };

  const startNewGameWithProfile = (profile: Profile) => {
    onStartGame({ 
      isNew: true, 
      profileId: profile.id, 
      profileName: profile.name 
    });
  };

  const renderMainMenu = () => (
    <div className="game-menu main-menu">
      <div className="menu-header">
        <h1>MMV Interactive Fiction Player</h1>
        <p>Choose an option to begin</p>
      </div>

      <div className="menu-options">
        <button 
          className="menu-button primary"
          onClick={continueGame}
          disabled={isLoading}
        >
          {isLoading ? 'Loading...' : 'Continue'}
        </button>

        <button 
          className="menu-button"
          onClick={() => setCurrentView('newProfile')}
        >
          New Game
        </button>

        <button 
          className="menu-button"
          onClick={() => setCurrentView('profiles')}
        >
          Load Game
        </button>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}
    </div>
  );

  const renderNewProfile = () => (
    <div className="game-menu new-profile">
      <div className="menu-header">
        <h2>Create New Profile</h2>
        <p>Enter a name for your profile</p>
      </div>

      <div className="profile-form">
        <input
          type="text"
          placeholder="Profile name"
          value={newProfileName}
          onChange={(e) => setNewProfileName(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && createNewProfile()}
          disabled={isLoading}
          autoFocus
        />
        
        <div className="form-buttons">
          <button 
            className="menu-button primary"
            onClick={createNewProfile}
            disabled={isLoading || !newProfileName.trim()}
          >
            {isLoading ? 'Creating...' : 'Create & Start'}
          </button>
          
          <button 
            className="menu-button secondary"
            onClick={() => setCurrentView('main')}
            disabled={isLoading}
          >
            Back
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}
    </div>
  );

  const renderProfiles = () => (
    <div className="game-menu profiles">
      <div className="menu-header">
        <h2>Select Character</h2>
        <p>Choose a character to load or start a new game</p>
      </div>

      <div className="profiles-list">
        {profiles.length === 0 ? (
          <div className="no-profiles">
            <p>No characters found</p>
            <button 
              className="menu-button"
              onClick={() => setCurrentView('newProfile')}
            >
              Create New Character
            </button>
          </div>
        ) : (
          profiles.map(profile => (
            <div key={profile.id} className="profile-item">
              <div className="profile-info">
                <h3>{profile.name}</h3>
                <div className="profile-meta">
                  <span>Created: {new Date(profile.created_at).toLocaleDateString()}</span>
                  {profile.last_played && (
                    <span>Last played: {new Date(profile.last_played).toLocaleDateString()}</span>
                  )}
                  <span>Playtime: {Math.floor(profile.playtime_minutes / 60)}h {profile.playtime_minutes % 60}m</span>
                </div>
              </div>
              <div className="profile-actions">
                <button 
                  className="menu-button small"
                  onClick={() => selectProfile(profile)}
                >
                  Load Saves
                </button>
                <button 
                  className="menu-button small primary"
                  onClick={() => startNewGameWithProfile(profile)}
                >
                  New Game
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="menu-footer">
        <button 
          className="menu-button secondary"
          onClick={() => setCurrentView('main')}
        >
          Back
        </button>
      </div>
    </div>
  );

  const renderSaves = () => (
    <div className="game-menu saves">
      <div className="menu-header">
        <h2>Load Save - {selectedProfile?.name}</h2>
        <p>Select a save file to load</p>
      </div>

      <div className="saves-list">
        {saves.length === 0 ? (
          <div className="no-saves">
            <p>No save files found for this profile</p>
            <button 
              className="menu-button"
              onClick={() => selectedProfile && startNewGameWithProfile(selectedProfile)}
            >
              Start New Game
            </button>
          </div>
        ) : (
          saves.map(save => (
            <div key={save.id} className={`save-item ${save.is_auto ? 'auto-save' : ''}`}>
              <div className="save-info">
                <h3>
                  {save.label}
                  {save.is_auto && <span className="auto-badge">AUTO</span>}
                </h3>
                {save.preview_text && (
                  <p className="save-preview">{save.preview_text}</p>
                )}
                <div className="save-meta">
                  <span>Slot {save.slot}</span>
                  <span>Saved: {new Date(save.updated_at).toLocaleString()}</span>
                </div>
              </div>
              <div className="save-actions">
                <button 
                  className="menu-button small primary"
                  onClick={() => loadSaveSlot(save)}
                >
                  Load
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="menu-footer">
        <button 
          className="menu-button secondary"
          onClick={() => setCurrentView('profiles')}
        >
          Back to Characters
        </button>
      </div>
    </div>
  );

  return (
    <div className="game-menu-container">
      {currentView === 'main' && renderMainMenu()}
      {currentView === 'newProfile' && renderNewProfile()}
      {currentView === 'profiles' && renderProfiles()}
      {currentView === 'saves' && renderSaves()}
    </div>
  );
};

export default GameMenu;