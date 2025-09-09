import { bundleService } from './BundleService';
import { useBundle } from '../store/bundle';
import type { Arc, Storylet, Clue, MiniGame } from '../types';
import { appDataDir, join } from '@tauri-apps/api/path';
import { exists, readTextFile } from '@tauri-apps/plugin-fs';
import { invoke } from '@tauri-apps/api/core';

export interface GameContent {
  arcs: Arc[];
  storylets: Storylet[];
  clues: Clue[];
  minigames: MiniGame[];
}

export class ContentLoader {
  private static instance: ContentLoader;
  private cachedContent: GameContent | null = null;
  private activeBundle: string | null = null;

  private constructor() {}

  public static getInstance(): ContentLoader {
    if (!ContentLoader.instance) {
      ContentLoader.instance = new ContentLoader();
    }
    return ContentLoader.instance;
  }

  public async initialize(): Promise<void> {
    try {
      await bundleService.initialize();
      await bundleService.ensureDefaultBundle();
      useBundle.getState().setStatus('idle');
    } catch (error) {
      useBundle.getState().setErrorWithMessage(error instanceof Error ? error.message : 'Unknown error');
      throw new Error(`Failed to initialize ContentLoader: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Load active bundle and hydrate gameplay stores
   */
  public async loadActive(): Promise<void> {
    try {
      useBundle.getState().setLoading();

      // 1. Read {APP_DATA_DIR}/content/active
      const activeDirName = await this.readActiveBundleName();
      if (!activeDirName) {
        throw new Error('No active bundle found');
      }

      useBundle.getState().setActive(activeDirName);

      // 2. Load JSON files from the active bundle
      const content = await this.loadContentFromBundle(activeDirName);

      // 3. Verify checksums.json if present
      await this.verifyChecksums(activeDirName);

      // 4. Hydrate existing gameplay stores with parsed content
      await this.hydrateGameplayStores(content);

      // 5. Update bundle store status
      useBundle.getState().setReady();

      console.log(`✅ Active bundle '${activeDirName}' loaded and stores hydrated`);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      useBundle.getState().setErrorWithMessage(errorMessage);
      console.error('❌ Failed to load active bundle:', errorMessage);
      throw error;
    }
  }

  /**
   * Read the active bundle directory name from {APP_DATA_DIR}/content/active
   */
  private async readActiveBundleName(): Promise<string | null> {
    try {
      const appDir = await appDataDir();
      const activePath = await join(appDir, 'content', 'active');
      
      if (!(await exists(activePath))) {
        return null;
      }

      const activeDirName = await readTextFile(activePath);
      return activeDirName.trim() || null;
    } catch (error) {
      console.warn('Failed to read active bundle name:', error);
      return null;
    }
  }

  /**
   * Load content files from the specified bundle directory
   */
  private async loadContentFromBundle(bundleDirName: string): Promise<GameContent> {
    try {
      const appDir = await appDataDir();
      const bundlePath = await join(appDir, 'content', bundleDirName);

      // Check if bundle directory exists
      if (!(await exists(bundlePath))) {
        throw new Error(`Bundle directory '${bundleDirName}' not found`);
      }

      // Load content files
      const [arcs, storylets, clues, minigames] = await Promise.all([
        this.loadJsonFile<Arc[]>(bundlePath, 'arcs.json'),
        this.loadJsonFile<Storylet[]>(bundlePath, 'storylets.json'),
        this.loadJsonFile<Clue[]>(bundlePath, 'clues.json'),
        this.loadJsonFile<MiniGame[]>(bundlePath, 'minigames.json')
      ]);

      return {
        arcs: arcs || [],
        storylets: storylets || [],
        clues: clues || [],
        minigames: minigames || []
      };

    } catch (error) {
      throw new Error(`Failed to load content from bundle '${bundleDirName}': ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Load and parse a JSON file from bundle directory
   */
  private async loadJsonFile<T>(bundlePath: string, fileName: string): Promise<T | null> {
    try {
      const filePath = await join(bundlePath, fileName);
      
      if (!(await exists(filePath))) {
        console.warn(`Content file '${fileName}' not found in bundle`);
        return null;
      }

      const content = await readTextFile(filePath);
      return JSON.parse(content) as T;
    } catch (error) {
      throw new Error(`Failed to load ${fileName}: ${error instanceof Error ? error.message : 'Parse error'}`);
    }
  }

  /**
   * Verify bundle integrity using checksums.json if present
   */
  private async verifyChecksums(bundleDirName: string): Promise<void> {
    try {
      const appDir = await appDataDir();
      const bundlePath = await join(appDir, 'content', bundleDirName);
      const checksumsPath = await join(bundlePath, 'checksums.json');

      // Skip verification if checksums.json doesn't exist
      if (!(await exists(checksumsPath))) {
        console.log('⚠️ No checksums.json found, skipping integrity verification');
        return;
      }

      const checksumsContent = await readTextFile(checksumsPath);
      const checksums = JSON.parse(checksumsContent) as Record<string, string>;

      // Verify each file's checksum
      for (const [fileName, expectedHash] of Object.entries(checksums)) {
        if (fileName === 'checksums.json') continue; // Skip self

        const filePath = await join(bundlePath, fileName);
        if (await exists(filePath)) {
          try {
            const actualHash = await invoke<string>('calculate_file_hash', { filePath });
            const expectedHashValue = expectedHash.replace('sha256-', '');
            
            if (actualHash !== expectedHashValue) {
              console.warn(`⚠️ Checksum mismatch for ${fileName}: expected ${expectedHashValue}, got ${actualHash}`);
              // Note: We warn but don't fail - allows recovery from minor corruption
            }
          } catch (error) {
            console.warn(`⚠️ Failed to verify checksum for ${fileName}:`, error);
          }
        }
      }

      console.log('✅ Bundle integrity verification completed');
    } catch (error) {
      console.warn('⚠️ Checksum verification failed:', error);
      // Don't fail loading due to checksum verification issues
    }
  }

  /**
   * Hydrate gameplay stores (runtime, playtest, etc.) with loaded content
   */
  private async hydrateGameplayStores(content: GameContent): Promise<void> {
    try {
      // Import stores dynamically to avoid circular dependencies
      const [{ useRuntime }, { usePlaytest }] = await Promise.all([
        import('../store/runtime'),
        import('../store/playtest')
      ]);

      // Reset runtime store to clean state
      useRuntime.getState().resetToDefaults();

      // If there are arcs, start with the first one or the most recently updated one
      if (content.arcs.length > 0) {
        // Sort arcs by updatedAt (most recent first) or use first arc
        const sortedArcs = content.arcs.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        const startArc = sortedArcs[0];
        
        // Find entry storylet for the arc
        const entryStorylet = startArc.entryStoryletId 
          ? content.storylets.find(s => s.id === startArc.entryStoryletId)
          : content.storylets.find(s => s.arcId === startArc.id && s.start);

        if (entryStorylet) {
          // Set initial runtime state
          useRuntime.setState({
            currentArcId: startArc.id,
            currentStoryletId: entryStorylet.id,
            vars: { stress: 0, money: 100 }, // Default starting values
            journalClueIds: []
          });

          console.log(`🎮 Hydrated runtime store - Starting at arc '${startArc.name}', storylet '${entryStorylet.title}'`);
        } else {
          console.warn(`⚠️ No entry storylet found for arc '${startArc.name}'`);
        }
      }

      // Update cache with loaded content
      this.cachedContent = content;
      this.activeBundle = useBundle.getState().activeDirName;

      console.log('✅ Gameplay stores hydrated successfully');
    } catch (error) {
      console.error('❌ Failed to hydrate gameplay stores:', error);
      // Don't fail the entire load process due to store hydration issues
    }
  }

  public async loadContent(forceReload = false): Promise<GameContent> {
    const currentBundle = await bundleService.readActive();
    
    // Return cached content if available and bundle hasn't changed
    if (!forceReload && this.cachedContent && this.activeBundle === currentBundle) {
      return this.cachedContent;
    }

    if (!currentBundle) {
      throw new Error('No active bundle found. Please import a story bundle.');
    }

    try {
      const [arcs, storylets, clues, minigames] = await Promise.all([
        this.loadContentFile<Arc[]>('arcs.json'),
        this.loadContentFile<Storylet[]>('storylets.json'),
        this.loadContentFile<Clue[]>('clues.json'),
        this.loadContentFile<MiniGame[]>('minigames.json')
      ]);

      const content: GameContent = {
        arcs: arcs || [],
        storylets: storylets || [],
        clues: clues || [],
        minigames: minigames || []
      };

      // Cache the content
      this.cachedContent = content;
      this.activeBundle = currentBundle;

      console.log(`✅ Loaded content from bundle '${currentBundle}':`, {
        arcs: content.arcs.length,
        storylets: content.storylets.length,
        clues: content.clues.length,
        minigames: content.minigames.length
      });

      return content;
    } catch (error) {
      throw new Error(`Failed to load content from bundle '${currentBundle}': ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async loadContentFile<T>(fileName: string): Promise<T | null> {
    try {
      return await bundleService.loadActiveContent<T>(fileName);
    } catch (error) {
      console.error(`Failed to load ${fileName}:`, error);
      throw new Error(`Missing or invalid content file: ${fileName}`);
    }
  }

  public async getArcs(): Promise<Arc[]> {
    const content = await this.loadContent();
    return content.arcs;
  }

  public async getStorylets(arcId?: string): Promise<Storylet[]> {
    const content = await this.loadContent();
    if (arcId) {
      return content.storylets.filter(s => s.arcId === arcId);
    }
    return content.storylets;
  }

  public async getClues(): Promise<Clue[]> {
    const content = await this.loadContent();
    return content.clues;
  }

  public async getMinigames(): Promise<MiniGame[]> {
    const content = await this.loadContent();
    return content.minigames;
  }

  public async getStoryletById(id: string): Promise<Storylet | null> {
    const content = await this.loadContent();
    return content.storylets.find(s => s.id === id) || null;
  }

  public async getArcById(id: string): Promise<Arc | null> {
    const content = await this.loadContent();
    return content.arcs.find(a => a.id === id) || null;
  }

  public async getClueById(id: string): Promise<Clue | null> {
    const content = await this.loadContent();
    return content.clues.find(c => c.id === id) || null;
  }

  public async getMinigameById(id: string): Promise<MiniGame | null> {
    const content = await this.loadContent();
    return content.minigames.find(m => m.id === id) || null;
  }

  public async reloadContent(): Promise<GameContent> {
    this.clearCache();
    return await this.loadContent(true);
  }

  public clearCache(): void {
    this.cachedContent = null;
    this.activeBundle = null;
  }

  public async getActiveBundle(): Promise<string | null> {
    return await bundleService.readActive();
  }

  public async validateContent(): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    try {
      const content = await this.loadContent();
      
      // Check for empty content
      if (content.arcs.length === 0) {
        errors.push('No arcs found in bundle');
      }
      
      if (content.storylets.length === 0) {
        errors.push('No storylets found in bundle');
      }

      // Validate references
      const arcIds = new Set(content.arcs.map(a => a.id));
      const storyletIds = new Set(content.storylets.map(s => s.id));
      const clueIds = new Set(content.clues.map(c => c.id));
      const minigameIds = new Set(content.minigames.map(m => m.id));

      // Validate arc entry points
      for (const arc of content.arcs) {
        if (arc.entryStoryletId && !storyletIds.has(arc.entryStoryletId)) {
          errors.push(`Arc '${arc.name}' references non-existent entry storylet: ${arc.entryStoryletId}`);
        }
        
        for (const exitId of arc.exitStoryletIds || []) {
          if (!storyletIds.has(exitId)) {
            errors.push(`Arc '${arc.name}' references non-existent exit storylet: ${exitId}`);
          }
        }
      }

      // Validate storylet references
      for (const storylet of content.storylets) {
        if (!arcIds.has(storylet.arcId)) {
          errors.push(`Storylet '${storylet.title}' references non-existent arc: ${storylet.arcId}`);
        }

        // Validate choice references
        for (const choice of storylet.choices) {
          if (choice.kind === 'Link' && choice.toId && !storyletIds.has(choice.toId)) {
            errors.push(`Choice in storylet '${storylet.title}' links to non-existent storylet: ${choice.toId}`);
          }
          
          if (choice.kind === 'Clue' && choice.clueId && !clueIds.has(choice.clueId)) {
            errors.push(`Choice in storylet '${storylet.title}' references non-existent clue: ${choice.clueId}`);
          }

          if (choice.kind === 'ArcJump' && choice.targetArcId && !arcIds.has(choice.targetArcId)) {
            errors.push(`Choice in storylet '${storylet.title}' jumps to non-existent arc: ${choice.targetArcId}`);
          }
        }

        // Validate minigame reference
        if (storylet.miniGameRef && !minigameIds.has(storylet.miniGameRef)) {
          errors.push(`Storylet '${storylet.title}' references non-existent minigame: ${storylet.miniGameRef}`);
        }

        // Validate clue references
        for (const clueId of storylet.clueIds || []) {
          if (!clueIds.has(clueId)) {
            errors.push(`Storylet '${storylet.title}' references non-existent clue: ${clueId}`);
          }
        }
      }

      // Validate minigame outcome references
      for (const minigame of content.minigames) {
        if (minigame.successStoryletId && !storyletIds.has(minigame.successStoryletId)) {
          errors.push(`Minigame '${minigame.name}' success references non-existent storylet: ${minigame.successStoryletId}`);
        }
        
        if (minigame.failureStoryletId && !storyletIds.has(minigame.failureStoryletId)) {
          errors.push(`Minigame '${minigame.name}' failure references non-existent storylet: ${minigame.failureStoryletId}`);
        }
      }

    } catch (error) {
      errors.push(`Content validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

// Export singleton instance
export const contentLoader = ContentLoader.getInstance();