// Re-export types from services for cleaner imports
export type { Profile, Save, SaveState, SaveStateBlob, JournalEntry, ContentIndex } from '../services/database';
export { default as SaveService } from '../services/SaveService';