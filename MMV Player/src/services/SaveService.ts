import DatabaseService, { Profile, Save, SaveState, SaveStateBlob, JournalEntry } from './database';

export class SaveService {
  private static instance: SaveService;
  private dbService: DatabaseService;

  private constructor() {
    this.dbService = DatabaseService.getInstance();
  }

  static getInstance(): SaveService {
    if (!SaveService.instance) {
      SaveService.instance = new SaveService();
    }
    return SaveService.instance;
  }

  /**
   * Determine the next available manual save slot for a profile.
   * Manual slots start at 2 (slot 1 is reserved for autosave).
   */
  async getNextManualSlot(profileId: number): Promise<number> {
    const db = await this.dbService.getDatabase();
    const rows = await db.select<{ max_slot: number | null }[]>(
      'SELECT MAX(slot) AS max_slot FROM saves WHERE profile_id = ? AND is_auto = 0',
      [profileId]
    );
    const maxSlot = rows[0]?.max_slot ?? null;
    if (maxSlot == null) return 2;
    return Math.max(2, maxSlot + 1);
  }

  /**
   * Rename a save record's label.
   */
  async renameSave(saveId: number, newLabel: string): Promise<void> {
    const db = await this.dbService.getDatabase();
    await db.execute('UPDATE saves SET label = ?, updated_at = datetime("now") WHERE id = ?', [newLabel, saveId]);
  }

  /**
   * Update a save's preview text.
   */
  async updateSavePreview(saveId: number, previewText: string | null): Promise<void> {
    const db = await this.dbService.getDatabase();
    await db.execute('UPDATE saves SET preview_text = ?, updated_at = datetime("now") WHERE id = ?', [previewText, saveId]);
  }

  async initialize(): Promise<void> {
    await this.dbService.initialize();
  }

  async createProfile(name: string): Promise<Profile> {
    const db = await this.dbService.getDatabase();
    
    try {
      const result = await db.execute(
        'INSERT INTO profiles (name) VALUES (?)',
        [name]
      );
      
      const profiles = await db.select<Profile[]>(
        'SELECT * FROM profiles WHERE id = ?',
        [result.lastInsertId]
      );
      
      if (profiles.length === 0) {
        throw new Error('Failed to create profile');
      }
      
      return profiles[0];
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE')) {
        throw new Error(`Profile "${name}" already exists`);
      }
      throw error;
    }
  }

  async getOrCreateDefaultProfile(): Promise<Profile> {
    await this.dbService.initialize();
    return await this.dbService.runExclusive<Profile>(async (db) => {
      // Try to find a profile named 'Default'
      const existing = await db.select<Profile[]>(
        'SELECT * FROM profiles WHERE name = ? LIMIT 1',
        ['Default']
      );
      if (existing.length > 0) return existing[0];

      // Create it if not found, handling race with UNIQUE constraint
      try {
        await db.execute('INSERT INTO profiles (name) VALUES (?)', ['Default']);
      } catch (e: any) {
        if (typeof e?.message === 'string' && e.message.includes('UNIQUE')) {
          // Another call inserted it in parallel; proceed to select
        } else {
          throw e;
        }
      }

      const rows = await db.select<Profile[]>(
        'SELECT * FROM profiles WHERE name = ? LIMIT 1',
        ['Default']
      );
      if (rows.length === 0) {
        throw new Error('Failed to create or retrieve default profile');
      }
      return rows[0];
    });
  }

  async listSaves(profileId: number): Promise<Save[]> {
    const db = await this.dbService.getDatabase();
    
    return await db.select<Save[]>(
      'SELECT * FROM saves WHERE profile_id = ? ORDER BY updated_at DESC',
      [profileId]
    );
  }

  async saveSlot(
    profileId: number, 
    slot: number, 
    label: string, 
    isAuto: boolean, 
    stateBlob: SaveStateBlob,
    previewText?: string
  ): Promise<Save> {
    return await this.dbService.runExclusive(async (db) => {
      // Upsert save metadata without explicit transaction (plugin may pool connections)
      await db.execute(
        'INSERT INTO saves (profile_id, slot, label, is_auto, preview_text) VALUES (?, ?, ?, ?, ?)\n         ON CONFLICT(profile_id, slot) DO UPDATE SET\n           label = ?, is_auto = ?, updated_at = datetime("now"), preview_text = ?',
        [profileId, slot, label, isAuto ? 1 : 0, previewText || null, label, isAuto ? 1 : 0, previewText || null]
      );

      // Retrieve save id
      const saveRow = await db.select<{ id: number }[]>(
        'SELECT id FROM saves WHERE profile_id = ? AND slot = ? LIMIT 1',
        [profileId, slot]
      );
      if (saveRow.length === 0) {
        throw new Error('Failed to locate save row after upsert');
      }
      const saveId = saveRow[0].id;

      // Insert state snapshot
      await db.execute(
        'INSERT INTO save_state (save_id, state_blob) VALUES (?, ?)',
        [saveId, DatabaseService.serializeStateBlob(stateBlob)]
      );

      // Touch profile last_played
      await db.execute(
        'UPDATE profiles SET last_played = datetime("now") WHERE id = ?',
        [profileId]
      );

      // Return the updated save row
      const saves = await db.select<Save[]>(
        'SELECT * FROM saves WHERE id = ?',
        [saveId]
      );
      return saves[0];
    });
  }

  async loadSlot(profileId: number, slot: number): Promise<{ save: Save; state: SaveStateBlob } | null> {
    const db = await this.dbService.getDatabase();
    
    // Get the save record
    const saves = await db.select<Save[]>(
      'SELECT * FROM saves WHERE profile_id = ? AND slot = ?',
      [profileId, slot]
    );
    
    if (saves.length === 0) {
      return null;
    }
    
    const save = saves[0];
    
    // Get the latest state for this save
    const states = await db.select<SaveState[]>(
      'SELECT * FROM save_state WHERE save_id = ? ORDER BY created_at DESC LIMIT 1',
      [save.id]
    );
    
    if (states.length === 0) {
      throw new Error('Save found but no state data available');
    }
    
    const stateBlob = DatabaseService.deserializeStateBlob(states[0].state_blob);
    
    // Update profile's last_played timestamp
    await db.execute(
      'UPDATE profiles SET last_played = datetime("now") WHERE id = ?',
      [profileId]
    );
    
    return { save, state: stateBlob };
  }

  async latestAuto(profileId: number): Promise<{ save: Save; state: SaveStateBlob } | null> {
    const db = await this.dbService.getDatabase();
    
    // Get the most recent autosave
    const saves = await db.select<Save[]>(
      'SELECT * FROM saves WHERE profile_id = ? AND is_auto = 1 ORDER BY updated_at DESC LIMIT 1',
      [profileId]
    );
    
    if (saves.length === 0) {
      return null;
    }
    
    const save = saves[0];
    
    // Get the latest state for this save
    const states = await db.select<SaveState[]>(
      'SELECT * FROM save_state WHERE save_id = ? ORDER BY created_at DESC LIMIT 1',
      [save.id]
    );
    
    if (states.length === 0) {
      return null;
    }
    
    const stateBlob = DatabaseService.deserializeStateBlob(states[0].state_blob);
    
    return { save, state: stateBlob };
  }

  async getProfiles(): Promise<Profile[]> {
    const db = await this.dbService.getDatabase();
    
    return await db.select<Profile[]>(
      'SELECT * FROM profiles ORDER BY last_played DESC, created_at DESC'
    );
  }

  async deleteProfile(profileId: number): Promise<void> {
    const db = await this.dbService.getDatabase();
    
    await db.execute('DELETE FROM profiles WHERE id = ?', [profileId]);
  }

  async deleteSave(saveId: number): Promise<void> {
    const db = await this.dbService.getDatabase();
    
    await db.execute('DELETE FROM saves WHERE id = ?', [saveId]);
  }

  async addJournalEntry(
    profileId: number, 
    storyletId: string, 
    entryText: string, 
    entryType: 'story' | 'clue' | 'choice' | 'system' = 'story'
  ): Promise<JournalEntry> {
    const db = await this.dbService.getDatabase();
    
    const result = await db.execute(
      'INSERT INTO journal_entries (profile_id, storylet_id, entry_text, entry_type) VALUES (?, ?, ?, ?)',
      [profileId, storyletId, entryText, entryType]
    );
    
    const entries = await db.select<JournalEntry[]>(
      'SELECT * FROM journal_entries WHERE id = ?',
      [result.lastInsertId]
    );
    
    return entries[0];
  }

  async getJournalEntries(profileId: number, limit: number = 100): Promise<JournalEntry[]> {
    const db = await this.dbService.getDatabase();
    
    return await db.select<JournalEntry[]>(
      'SELECT * FROM journal_entries WHERE profile_id = ? ORDER BY created_at DESC LIMIT ?',
      [profileId, limit]
    );
  }

  async updatePlaytime(profileId: number, additionalMinutes: number): Promise<void> {
    const db = await this.dbService.getDatabase();
    
    await db.execute(
      'UPDATE profiles SET playtime_minutes = playtime_minutes + ? WHERE id = ?',
      [additionalMinutes, profileId]
    );
  }

  // Utility method to clean up old save states (keep only latest N per save)
  async cleanupOldSaveStates(maxStatesPerSave: number = 5): Promise<void> {
    const db = await this.dbService.getDatabase();
    
    // Get all save IDs
    const saves = await db.select<{ id: number }[]>('SELECT id FROM saves');
    
    for (const save of saves) {
      // Delete all but the most recent N states for each save
      await db.execute(`
        DELETE FROM save_state 
        WHERE save_id = ? AND id NOT IN (
          SELECT id FROM save_state 
          WHERE save_id = ? 
          ORDER BY created_at DESC 
          LIMIT ?
        )
      `, [save.id, save.id, maxStatesPerSave]);
    }
  }
}

export default SaveService;