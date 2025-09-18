import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../context/GameStateContext';
import SaveService from '../services/SaveService';
import type { Profile } from '../services/database';
import DatabaseService from '../services/database';

const ProfilesScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const { activeProfileId, switchProfile, createProfile, deleteProfile, resetGame } = useGameState();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [newName, setNewName] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const db = DatabaseService.getInstance();
        await db.initialize();
        await refreshProfiles();
      } catch (e) {
        setError(`Failed to initialize save system: ${e}`);
      }
    })();
  }, []);

  const refreshProfiles = async () => {
    try {
      const svc = SaveService.getInstance();
      const list = await svc.getProfiles();
      setProfiles(list);
    } catch (e) {
      setError(`Failed to load profiles: ${e}`);
    }
  };

  const handleBack = () => setLocation('/');

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setIsBusy(true);
    setError(null);
    try {
      await createProfile(newName.trim());
      setNewName('');
      await refreshProfiles();
    } catch (e: any) {
      setError(e?.message || `Failed to create profile: ${e}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSwitch = async (profileId: number) => {
    setIsBusy(true);
    setError(null);
    try {
      await switchProfile(profileId);
    } catch (e) {
      setError(`Failed to switch profile: ${e}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (profile: Profile) => {
    if (!confirm(`Delete profile "${profile.name}" and all of its saves? This cannot be undone.`)) return;
    setIsBusy(true);
    setError(null);
    try {
      await deleteProfile(profile.id);
      await refreshProfiles();
    } catch (e) {
      setError(`Failed to delete profile: ${e}`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetGame = async () => {
    setIsBusy(true);
    try {
      await resetGame();
    } finally {
      setIsBusy(false);
    }
  };

  const active = profiles.find(p => p.id === activeProfileId) || null;

  return (
    <div className="screen profiles-screen">
      <header className="screen-header">
        <button className="back-button" onClick={handleBack} aria-label="Go back">← Back</button>
        <div className="header-title">
          <h1>Profiles</h1>
          <p className="header-subtitle">Create, switch, or delete player profiles</p>
        </div>
      </header>

      <main className="profiles-content">
        {error && (
          <div className="error-banner" role="alert">
            <span className="error-icon" aria-hidden="true">⚠️</span>
            <span className="error-text">{error}</span>
            <button className="error-dismiss" onClick={() => setError(null)} aria-label="Dismiss">✕</button>
          </div>
        )}

        <section className="active-profile" aria-labelledby="active-profile-title">
          <h2 id="active-profile-title">Active Profile</h2>
          {active ? (
            <div className="active-profile-card">
              <div className="profile-name">{active.name}</div>
              <div className="profile-meta">
                {active.last_played && (
                  <span>Last played: {new Date(active.last_played).toLocaleString()}</span>
                )}
                <span>Playtime: {Math.floor(active.playtime_minutes / 60)}h {active.playtime_minutes % 60}m</span>
              </div>
              <div className="profile-actions">
                <button
                  className="btn btn-secondary"
                  onClick={handleResetGame}
                  disabled={isBusy}
                  aria-describedby="reset-game-desc"
                >
                  Reset Game
                </button>
                <div id="reset-game-desc" className="sr-only">
                  Reset the game state to the start node for the active content bundle
                </div>
              </div>
            </div>
          ) : (
            <p>No active profile selected.</p>
          )}
        </section>

        <section className="create-profile" aria-labelledby="create-profile-title">
          <h2 id="create-profile-title">Create New Profile</h2>
          <div className="create-row">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Profile name"
              disabled={isBusy}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />
            <button className="btn btn-primary" onClick={handleCreate} disabled={isBusy || !newName.trim()}>
              Create
            </button>
          </div>
        </section>

        <section className="all-profiles" aria-labelledby="all-profiles-title">
          <h2 id="all-profiles-title">All Profiles</h2>
          {profiles.length === 0 ? (
            <p>No profiles yet.</p>
          ) : (
            <ul className="profiles-list" role="list">
              {profiles.map(p => (
                <li key={p.id} className={`profile-item ${p.id === activeProfileId ? 'active' : ''}`}>
                  <div className="profile-info">
                    <div className="profile-name">{p.name}</div>
                    <div className="profile-meta">
                      <span>Created: {new Date(p.created_at).toLocaleDateString()}</span>
                      {p.last_played && (<span>Last played: {new Date(p.last_played).toLocaleDateString()}</span>)}
                      <span>Playtime: {Math.floor(p.playtime_minutes / 60)}h {p.playtime_minutes % 60}m</span>
                    </div>
                  </div>
                  <div className="profile-actions">
                    {p.id !== activeProfileId && (
                      <button className="btn btn-primary btn-small" onClick={() => handleSwitch(p.id)} disabled={isBusy}>
                        Switch
                      </button>
                    )}
                    <button
                      className="btn btn-danger btn-small"
                      onClick={() => handleDelete(p)}
                      disabled={isBusy || p.name === 'Default'}
                      aria-describedby={`delete-${p.id}-desc`}
                    >
                      Delete
                    </button>
                    <div id={`delete-${p.id}-desc`} className="sr-only">
                      Delete profile {p.name} and its saves
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
};

export default ProfilesScreen;
