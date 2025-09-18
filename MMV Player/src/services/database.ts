import Database from '@tauri-apps/plugin-sql';
import { mkdir, exists, BaseDirectory } from '@tauri-apps/plugin-fs';

let db: Database | null = null;
let initializing: Promise<void> | null = null;

export interface SaveStateBlob {
  gameState: {
    currentStorylet: string | null;
    currentArc: string | null;
    completedArcs: string[];
    discoveredClues: string[];
    flags: Record<string, any>;
    completedMinigames: string[];
    unlockedStorylets: string[];
    history: string[];
    saveTimestamp: string;
  };
  metadata: {
    version: string;
    timestamp: string;
    contentBundleId: string;
  };
}

export interface Profile {
  id: number;
  name: string;
  created_at: string;
  last_played: string | null;
  playtime_minutes: number;
}

export interface Save {
  id: number;
  profile_id: number;
  slot: number;
  label: string;
  is_auto: boolean;
  created_at: string;
  updated_at: string;
  preview_text?: string;
}

export interface SaveState {
  id: number;
  save_id: number;
  state_blob: string; // Serialized SaveStateBlob
  created_at: string;
}

export interface JournalEntry {
  id: number;
  profile_id: number;
  storylet_id: string;
  entry_text: string;
  entry_type: 'story' | 'clue' | 'choice' | 'system';
  created_at: string;
}

export interface ContentIndex {
  id: number;
  content_build_id: string;
  content_name: string;
  content_version: string;
  storylet_count: number;
  arc_count: number;
  clue_count: number;
  minigame_count: number;
  indexed_at: string;
}

export class DatabaseService {
  private static instance: DatabaseService;

  private constructor() {}

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  async initialize(): Promise<void> {
    if (db) return;
     try {
      initializing = (async () => {
        // Ensure the app data directory exists
        const appDataExists = await exists('', { baseDir: BaseDirectory.AppData });
        if (!appDataExists) {
          await mkdir('', { baseDir: BaseDirectory.AppData, recursive: true });
        }

        // Open SQLite database in app data directory
        db = await Database.load('sqlite:player.db');

        // Apply pragmas to reduce lock contention
        await db!.execute(`
PRAGMA journal_mode = WAL; 
PRAGMA synchronous = NORMAL; 
PRAGMA foreign_keys = ON; 
PRAGMA busy_timeout = 3000;`);

        await this.createTables();
        console.log('Database initialized successfully');
      })();

      await initializing;
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    } finally {
      initializing = null;
    }
  }

  private async createTables(): Promise<void> {
    if (!db) throw new Error('Database not initialized');

    // Create profiles table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        last_played TEXT,
        playtime_minutes INTEGER DEFAULT 0
      )
    `);

    // Create saves table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS saves (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        profile_id INTEGER NOT NULL,
        slot INTEGER NOT NULL,
        label TEXT NOT NULL,
        is_auto BOOLEAN NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        preview_text TEXT,
        FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE,
        UNIQUE (profile_id, slot)
      )
    `);

    // Create save_state table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS save_state (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        save_id INTEGER NOT NULL,
        state_blob TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (save_id) REFERENCES saves (id) ON DELETE CASCADE
      )
    `);

    // Create journal_entries table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS journal_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        profile_id INTEGER NOT NULL,
        storylet_id TEXT NOT NULL,
        entry_text TEXT NOT NULL,
        entry_type TEXT NOT NULL DEFAULT 'story',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (profile_id) REFERENCES profiles (id) ON DELETE CASCADE
      )
    `);

    // Create content_index table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS content_index (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content_build_id TEXT NOT NULL UNIQUE,
        content_name TEXT NOT NULL,
        content_version TEXT NOT NULL,
        storylet_count INTEGER NOT NULL DEFAULT 0,
        arc_count INTEGER NOT NULL DEFAULT 0,
        clue_count INTEGER NOT NULL DEFAULT 0,
        minigame_count INTEGER NOT NULL DEFAULT 0,
        indexed_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // Create indexes for performance
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_saves_profile_id ON saves (profile_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_saves_is_auto ON saves (is_auto)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_saves_updated_at ON saves (updated_at)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_journal_profile_id ON journal_entries (profile_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_journal_storylet_id ON journal_entries (storylet_id)`);
    
    console.log('Database tables created successfully');
  }

  // Simple async mutex to serialize DB operations when needed
  private queue: Promise<any> = Promise.resolve();

  async runExclusive<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    this.queue = this.queue.catch(() => {}).then(async () => {
      // no-op to ensure queue stays intact
    });
    const resultPromise = this.queue.then(async () => {
      const database = await this.getDatabase();
      return await fn(database);
    });
    // set queue to resultPromise to chain operations
    this.queue = resultPromise.then(() => {}).catch(() => {});
    return resultPromise as Promise<T>;
  }

  async getDatabase(): Promise<Database> {
    if (!db) {
      await this.initialize();
    }
    return db!;
  }

  async close(): Promise<void> {
    if (db) {
      await db.close();
      db = null;
    }
  }

  // Utility method to generate content build ID
  static generateContentBuildId(contentName: string, version: string, storyletCount: number): string {
    const timestamp = Date.now();
    const hash = `${contentName}-${version}-${storyletCount}-${timestamp}`;
    // Simple hash function for build ID
    let result = 0;
    for (let i = 0; i < hash.length; i++) {
      const char = hash.charCodeAt(i);
      result = ((result << 5) - result) + char;
      result = result & result; // Convert to 32-bit integer
    }
    return `build_${Math.abs(result).toString(16)}`;
  }

  // Utility method to serialize state blob
  static serializeStateBlob(blob: SaveStateBlob): string {
    return JSON.stringify(blob);
  }

  // Utility method to deserialize state blob
  static deserializeStateBlob(serialized: string): SaveStateBlob {
    return JSON.parse(serialized);
  }
}

export default DatabaseService;