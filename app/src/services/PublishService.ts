import type { Arc, Storylet, Clue, MiniGame } from '../types';
import { bundleService, type BundleManifest, type ImportResult } from './BundleService';
import { bundleBuilder } from './BundleBuilder';
import { contentLoader } from './ContentLoader';
import { db } from '../db/dexie';
import { validateBundlePayload, type ValidationResult } from '../content-schema/validation';
import type { BundlePayload, BundleFiles } from '../content-schema/types';
import { createDefaultManifest } from '../content-schema/types';
import { useArcs } from '../store/arcs';
import { useStorylets } from '../store/storylets';
import { useClues } from '../store/clues';
import { useMiniGames } from '../store/minigames';

export interface BundleExportOptions {
  bundleId: string;
  bundleName: string;
  version: string;
  description?: string;
  author?: string;
  includeAssets?: boolean;
  compressionLevel?: number;
}

export interface PublishResult {
  ok: boolean;
  bundleDir?: string;
  manifest?: BundleManifest;
  errors?: string[];
  message?: string;
}

export interface DryRunResult {
  ok: boolean;
  files?: BundleFiles;
  manifest?: BundleManifest;
  validation?: ValidationResult;
  errors?: string[];
}

// Simple event emitter for bundle changes
class BundleEventEmitter {
  private listeners: Array<() => void> = [];

  public onBundleChanged(listener: () => void): () => void {
    this.listeners.push(listener);
    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  public emit(): void {
    this.listeners.forEach(listener => {
      try {
        listener();
      } catch (error) {
        console.error('Bundle change listener error:', error);
      }
    });
  }
}

export const bundleEventEmitter = new BundleEventEmitter();


/**
 * PublishService - The single entry point for all content publishing operations.
 * Replaces the legacy publishToGame() function with proper bundle management.
 */
export class PublishService {
  private static instance: PublishService;

  private constructor() {}

  public static getInstance(): PublishService {
    if (!PublishService.instance) {
      PublishService.instance = new PublishService();
    }
    return PublishService.instance;
  }

  /**
   * Dry run - validate and preview bundle files without publishing
   */
  public async dryRun(options: BundleExportOptions): Promise<DryRunResult> {
    try {
      // 1. Collect: Query Dexie via Zustand stores to compose BundlePayload
      const payload = await this.collectContentFromStores();

      // 2. Validate: run validateBundlePayload()
      const validation = validateBundlePayload(payload);

      // 3. Build: call buildBundleFiles() + computeChecksums() (preview only)
      const buildResult = await bundleBuilder.buildBundleFiles(payload, {
        bundleId: options.bundleId,
        bundleName: options.bundleName,
        version: options.version,
        description: options.description,
        author: options.author,
        engineVersion: '1.0.0' // TODO: make configurable
      });

      return {
        ok: validation.ok,
        files: buildResult.files,
        manifest: buildResult.manifest,
        validation,
        errors: validation.ok ? undefined : validation.errors
      };

    } catch (error) {
      return {
        ok: false,
        errors: [error instanceof Error ? error.message : 'Unknown error occurred']
      };
    }
  }

  /**
   * Create and publish a new story bundle from current authoring content
   */
  public async publish(options: BundleExportOptions): Promise<PublishResult> {
    try {
      // 1. Collect: Query Dexie via Zustand stores to compose BundlePayload
      const payload = await this.collectContentFromStores();

      // 2. Validate: run validateBundlePayload()
      const validation = validateBundlePayload(payload);
      if (!validation.ok) {
        return {
          ok: false,
          errors: validation.errors,
          message: 'Content validation failed'
        };
      }

      // 3. Build: call buildBundleFiles() + computeChecksums()
      const buildResult = await bundleBuilder.buildBundleFiles(payload, {
        bundleId: options.bundleId,
        bundleName: options.bundleName,
        version: options.version,
        description: options.description,
        author: options.author,
        engineVersion: '1.0.0' // TODO: make configurable
      });

      // 4. Write: prepareBundleDirs() → writeBundleFiles() → finalizeBundle() → setActive()
      // Ensure failures abort before flipping active
      await bundleService.initialize();
      
      const dirs = await bundleService.prepareBundleDirs(options.bundleId);
      
      try {
        // Write files to temp directory
        await bundleService.writeBundleFiles(dirs.tempDir, buildResult.files);
        
        // Atomically move to final location
        await bundleService.finalizeBundle(dirs.tempDir, dirs.finalDir);
        
        // Only set as active if everything succeeded
        await bundleService.setActive(dirs.finalDirName);
        
        // Emit bundle changed event
        bundleEventEmitter.emit();
        
        // 5. Result: { ok:true, bundleDir } on success
        return {
          ok: true,
          bundleDir: dirs.finalDirName,
          manifest: buildResult.manifest,
          message: `Successfully published bundle '${options.bundleName}'`
        };

      } catch (writeError) {
        // Clean up temp directory if it still exists
        try {
          const tempExists = await bundleService.hashFile(dirs.tempDir).catch(() => null);
          if (tempExists) {
            // TODO: Add cleanup method to bundleService
            console.warn('Temp directory may need manual cleanup:', dirs.tempDir);
          }
        } catch {}
        
        throw writeError;
      }

    } catch (error) {
      return {
        ok: false,
        errors: [error instanceof Error ? error.message : 'Unknown error occurred'],
        message: 'Bundle publishing failed'
      };
    }
  }

  /**
   * Export bundle to ZIP file for distribution
   * TODO: Implement ZIP export
   * 1. Create temporary directory
   * 2. Copy bundle files to temp
   * 3. Create ZIP archive
   * 4. Save to user-specified location
   * 5. Cleanup temp files
   */
  public async exportBundleToZip(bundleFolder: string, outputPath: string): Promise<PublishResult> {
    // TODO: Implement ZIP export
    throw new Error('exportBundleToZip() not yet implemented');
  }

  /**
   * Validate current authoring content before publishing
   * TODO: Implement comprehensive validation
   * 1. Check required fields on all entities
   * 2. Validate storylet → arc references
   * 3. Validate choice → storylet/clue/arc references  
   * 4. Validate minigame → storylet references
   * 5. Check for orphaned content
   * 6. Verify entry/exit points
   * 7. Generate warnings for potential issues
   */
  public async validateContent(): Promise<ValidationResult> {
    // TODO: Implement content validation
    throw new Error('validateContent() not yet implemented');
  }

  /**
   * Get statistics about current authoring content
   * TODO: Implement stats collection
   * 1. Count entities by type
   * 2. Analyze choice distribution
   * 3. Calculate content complexity metrics
   * 4. Identify content gaps or issues
   */
  public async getContentStats(): Promise<ValidationResult['stats']> {
    // TODO: Implement stats collection
    throw new Error('getContentStats() not yet implemented');
  }

  /**
   * Preview bundle manifest before creation
   * TODO: Implement manifest preview
   * 1. Generate manifest based on options
   * 2. Include file list and sizes
   * 3. Calculate content hashes
   * 4. Return preview without creating files
   */
  public async previewManifest(options: BundleExportOptions): Promise<BundleManifest> {
    // TODO: Implement manifest preview
    throw new Error('previewManifest() not yet implemented');
  }

  /**
   * Update an existing bundle with new content
   * TODO: Implement bundle updates
   * 1. Load existing bundle
   * 2. Validate version compatibility  
   * 3. Merge/replace content
   * 4. Update manifest version
   * 5. Maintain compatibility
   */
  public async updateBundle(bundleFolder: string, options: Partial<BundleExportOptions>): Promise<PublishResult> {
    // TODO: Implement bundle updates
    throw new Error('updateBundle() not yet implemented');
  }

  /**
   * Publish bundle to a remote repository or platform
   * TODO: Implement remote publishing
   * 1. Validate bundle completeness
   * 2. Upload to configured remote
   * 3. Update repository metadata
   * 4. Handle authentication
   * 5. Provide progress feedback
   */
  public async publishToRemote(bundleFolder: string, targetUrl: string): Promise<PublishResult> {
    // TODO: Implement remote publishing  
    throw new Error('publishToRemote() not yet implemented');
  }

  /**
   * PRIVATE: Transform Dexie content to bundle format
   * TODO: Implement content transformation
   */
  private async transformContentForBundle(content: {
    arcs: Arc[];
    storylets: Storylet[];
    clues: Clue[];
    minigames: MiniGame[];
  }) {
    // TODO: Implement transformation logic
    throw new Error('transformContentForBundle() not yet implemented');
  }

  /**
   * PRIVATE: Generate bundle manifest
   * TODO: Implement manifest generation
   */
  private generateManifest(options: BundleExportOptions, contentStats: any): BundleManifest {
    // TODO: Implement manifest generation
    throw new Error('generateManifest() not yet implemented');
  }

  /**
   * PRIVATE: Collect content from Zustand stores to compose BundlePayload
   */
  private async collectContentFromStores(): Promise<BundlePayload> {
    // Use store selectors to collect data without exposing Dexie details
    const arcs = await useArcs.getState().getAllArcs();
    const storylets = await useStorylets.getState().getAllStorylets();
    const clues = await useClues.getState().getAllClues();
    const minigames = await useMiniGames.getState().getAllMiniGames();

    // Create a basic manifest (will be overridden by buildBundleFiles)
    const manifest = createDefaultManifest('temp-id', 'temp-name');

    return {
      manifest,
      arcs,
      storylets,
      clues,
      minigames
    };
  }

  /**
   * PRIVATE: Calculate file checksums for integrity
   * TODO: Implement checksum generation
   */
  private async generateChecksums(bundlePath: string): Promise<Record<string, string>> {
    // TODO: Implement checksum calculation
    throw new Error('generateChecksums() not yet implemented');
  }
}

// Export singleton instance
export const publishService = PublishService.getInstance();