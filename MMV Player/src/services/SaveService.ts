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
    const db = await this.dbService.getDatabase();
    
    try {
      // Start transaction
      await db.execute('BEGIN TRANSACTION');
      
      // Check if save slot exists
      const existingSaves = await db.select<Save[]>(
        'SELECT * FROM saves WHERE profile_id = ? AND slot = ?',
        [profileId, slot]
      );
      
      let saveId: number;
      
      if (existingSaves.length > 0) {
        // Update existing save
        await db.execute(
          'UPDATE saves SET label = ?, is_auto = ?, updated_at = datetime("now"), preview_text = ? WHERE id = ?',
          [label, isAuto ? 1 : 0, previewText || null, existingSaves[0].id]
        );
        saveId = existingSaves[0].id;
      } else {
        // Create new save
        const saveResult = await db.execute(
          'INSERT INTO saves (profile_id, slot, label, is_auto, preview_text) VALUES (?, ?, ?, ?, ?)',
          [profileId, slot, label, isAuto ? 1 : 0, previewText || null]
        );
        saveId = saveResult.lastInsertId as number;
      }
      
      // Insert new save state
      await db.execute(
        'INSERT INTO save_state (save_id, state_blob) VALUES (?, ?)',
        [saveId, DatabaseService.serializeStateBlob(stateBlob)]
      );
      
      // Update profile's last_played timestamp
      await db.execute(
        'UPDATE profiles SET last_played = datetime("now") WHERE id = ?',
        [profileId]
      );
      
      await db.execute('COMMIT');
      
      // Return the updated save
      const saves = await db.select<Save[]>(
        'SELECT * FROM saves WHERE id = ?',
        [saveId]
      );
      
      return saves[0];
      
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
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