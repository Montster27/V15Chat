import Database from '@tauri-apps/plugin-sql';

// Note: For future file operations, use:
// import { mkdir, remove } from '@tauri-apps/plugin-fs';

export class DatabaseService {
  private static instance: DatabaseService;
  private db: Database | null = null;
  private initialized = false;

  private constructor() {}

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      this.db = await Database.load('sqlite:player.db');
      await this.migrate();
      this.initialized = true;
    } catch (error) {
      throw new Error(`Failed to initialize database: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public getDb(): Database {
    if (!this.initialized || !this.db) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.db;
  }

  private async migrate(): Promise<void> {
    if (!this.db) {
      throw new Error('Database not available for migration');
    }

    try {
      // Create profiles table
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS profiles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          metadata TEXT
        )
      `);

      // Create saves table
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS saves (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          profile_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          save_data TEXT,
          FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE
        )
      `);

      // Create save_state table for current game state
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS save_state (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          save_id INTEGER NOT NULL,
          current_storylet_id TEXT,
          current_arc_id TEXT,
          collected_clues TEXT,
          game_variables TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (save_id) REFERENCES saves (id) ON DELETE CASCADE
        )
      `);

      // Create journal_entries table
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS journal_entries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          save_id INTEGER NOT NULL,
          entry_type TEXT NOT NULL,
          title TEXT,
          content TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          metadata TEXT,
          FOREIGN KEY (save_id) REFERENCES saves (id) ON DELETE CASCADE
        )
      `);

      // Create content_index table for tracking available content
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS content_index (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          bundle_id TEXT NOT NULL,
          content_type TEXT NOT NULL,
          content_id TEXT NOT NULL,
          title TEXT,
          metadata TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(bundle_id, content_type, content_id)
        )
      `);

      // Create indexes for better performance
      await this.db.execute('CREATE INDEX IF NOT EXISTS idx_saves_profile_id ON saves(profile_id)');
      await this.db.execute('CREATE INDEX IF NOT EXISTS idx_save_state_save_id ON save_state(save_id)');
      await this.db.execute('CREATE INDEX IF NOT EXISTS idx_journal_entries_save_id ON journal_entries(save_id)');
      await this.db.execute('CREATE INDEX IF NOT EXISTS idx_content_index_bundle ON content_index(bundle_id)');
      await this.db.execute('CREATE INDEX IF NOT EXISTS idx_content_index_type ON content_index(content_type)');

    } catch (error) {
      throw new Error(`Database migration failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Export a singleton instance
export const databaseService = DatabaseService.getInstance();