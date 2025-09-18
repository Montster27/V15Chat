import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import SaveService from '../services/SaveService';
import type { Profile, Save } from '../services/database';
import DatabaseService from '../services/database';

const SaveLoadScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [saves, setSaves] = useState<Save[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const db = DatabaseService.getInstance();
        await db.initialize();
        const svc = SaveService.getInstance();
        const profs = await svc.getProfiles();
        setProfiles(profs);
        // Preselect most recent
        if (profs.length > 0) {
          const recent = profs.reduce((p, c) => (c.last_played && (!p.last_played || c.last_played > p.last_played)) ? c : p);
          setSelectedProfile(recent);
          const list = await svc.listSaves(recent.id);
          setSaves(list);
        }
      } catch (e) {
        setError(`Failed to load save data: ${e}`);
      }
    })();
  }, []);

  const handleBack = () => setLocation('/');

  const loadSavesFor = async (profile: Profile) => {
    setSelectedProfile(profile);
    setIsLoading(true);
    setError(null);
    try {
      const svc = SaveService.getInstance();
      const list = await svc.listSaves(profile.id);
      setSaves(list);
    } catch (e) {
      setError(`Failed to load saves: ${e}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoad = (save: Save) => {
    // Route back to Home and then Play using Home's continue logic with specific slot.
    // Simpler: stash selection in sessionStorage and redirect to Home which will load it.
    sessionStorage.setItem('mmv:selectedProfileId', String(save.profile_id));
    sessionStorage.setItem('mmv:selectedSlot', String(save.slot));
    setLocation('/');
  };

  const handleDelete = async (save: Save) => {
    if (!confirm(`Delete save "${save.label}" (slot ${save.slot})? This cannot be undone.`)) return;
    setIsLoading(true);
    setError(null);
    try {
      await SaveService.getInstance().deleteSave(save.id);
      if (selectedProfile) {
        const list = await SaveService.getInstance().listSaves(selectedProfile.id);
        setSaves(list);
      }
    } catch (e) {
      setError(`Failed to delete save: ${e}`);
    } finally {
      setIsLoading(false);
    }
  };

  const beginRename = (save: Save) => {
    setRenamingId(save.id);
    setRenameValue(save.label);
  };

  const cancelRename = () => {
    setRenamingId(null);
    setRenameValue('');
  };

  const confirmRename = async (save: Save) => {
    if (!renameValue.trim()) return;
    try {
      await SaveService.getInstance().renameSave(save.id, renameValue.trim());
      setRenamingId(null);
      setRenameValue('');
      if (selectedProfile) {
        const list = await SaveService.getInstance().listSaves(selectedProfile.id);
        setSaves(list);
      }
    } catch (e) {
      setError(`Failed to rename save: ${e}`);
    }
  };

  const sortedProfiles = useMemo(() => {
    return [...profiles].sort((a, b) => {
      const aT = a.last_played ? Date.parse(a.last_played) : 0;
      const bT = b.last_played ? Date.parse(b.last_played) : 0;
      return bT - aT;
    });
  }, [profiles]);

  return (
    <div className="screen saves-screen">
      <header className="screen-header">
        <button className="back-button" onClick={handleBack} aria-label="Back to home">← Back</button>
        <div className="header-title">
          <h1>Load Game</h1>
          <p className="header-subtitle">Choose a character and save slot to load</p>
        </div>
      </header>

      <main className="saves-content">
        {error && (
          <div className="error-banner" role="alert">
            <span className="error-icon" aria-hidden="true">⚠️</span>
            <span className="error-text">{error}</span>
            <button className="error-dismiss" onClick={() => setError(null)} aria-label="Dismiss error">✕</button>
          </div>
        )}

        <section className="profiles-panel" aria-labelledby="profiles-heading">
          <h2 id="profiles-heading">Characters</h2>
          {sortedProfiles.length === 0 ? (
            <p>No characters yet. Start a new game from Home.</p>
          ) : (
            <ul className="profiles-list" role="list">
              {sortedProfiles.map(p => (
                <li key={p.id} className={`profile-item ${selectedProfile?.id === p.id ? 'selected' : ''}`}>
                  <button
                    className="profile-button"
                    onClick={() => loadSavesFor(p)}
                    aria-pressed={selectedProfile?.id === p.id}
                  >
                    <div className="profile-name">{p.name}</div>
                    <div className="profile-meta">
                      {p.last_played ? `Last played: ${new Date(p.last_played).toLocaleString()}` : 'Never played'}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="saves-panel" aria-labelledby="saves-heading">
          <h2 id="saves-heading">Saves{selectedProfile ? ` — ${selectedProfile.name}` : ''}</h2>

          {isLoading ? (
            <div className="loading-state" role="status" aria-live="polite">
              <div className="loading-spinner" aria-hidden="true"></div>
              <p>Loading saves…</p>
            </div>
          ) : saves.length === 0 ? (
            <div className="empty-state">
              <p>No saves for this character.</p>
            </div>
          ) : (
            <ul className="saves-list" role="list">
              {saves.map(save => (
                <li key={save.id} className={`save-item ${save.is_auto ? 'auto' : 'manual'}`}>
                  <div className="save-info">
                    {renamingId === save.id ? (
                      <div className="rename-row">
                        <input
                          className="rename-input"
                          value={renameValue}
                          onChange={e => setRenameValue(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') confirmRename(save);
                            if (e.key === 'Escape') cancelRename();
                          }}
                          autoFocus
                        />
                        <button className="btn btn-primary btn-small" onClick={() => confirmRename(save)}>Save</button>
                        <button className="btn btn-secondary btn-small" onClick={cancelRename}>Cancel</button>
                      </div>
                    ) : (
                      <h3 className="save-title">
                        {save.label}
                        {save.is_auto && <span className="auto-badge">AUTO</span>}
                      </h3>
                    )}

                    {save.preview_text && <p className="save-preview">{save.preview_text}</p>}

                    <div className="save-meta">
                      <span>Slot {save.slot}</span>
                      <span>Saved: {new Date(save.updated_at).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="save-actions">
                    <button className="btn btn-primary btn-small" onClick={() => handleLoad(save)}>Load</button>
                    {!save.is_auto && renamingId !== save.id && (
                      <button className="btn btn-secondary btn-small" onClick={() => beginRename(save)}>Rename</button>
                    )}
                    {!save.is_auto && (
                      <button className="btn btn-danger btn-small" onClick={() => handleDelete(save)}>Delete</button>
                    )}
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

export default SaveLoadScreen;
