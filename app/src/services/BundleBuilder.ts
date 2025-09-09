import type { BundlePayload, BundleFiles, BundleManifest } from '../content-schema/types';
import { SCHEMA_VERSION } from '../content-schema/versioning';

export interface BundleBuildOptions {
  bundleId: string;
  bundleName: string;
  version: string;
  description?: string;
  author?: string;
  engineVersion?: string;
}

export interface BuildResult {
  files: BundleFiles;
  manifest: BundleManifest;
  stats: {
    arcs: number;
    storylets: number;
    clues: number;
    minigames: number;
    totalChoices: number;
    totalFiles: number;
    totalSize: number;
  };
}

/**
 * BundleBuilder - Creates properly formatted bundle files from content payload
 */
export class BundleBuilder {
  /**
   * Build all bundle files from a content payload
   */
  public async buildBundleFiles(
    payload: BundlePayload, 
    options: BundleBuildOptions
  ): Promise<BuildResult> {
    // Sort content by ID for deterministic ordering
    const sortedArcs = [...payload.arcs].sort((a, b) => a.id.localeCompare(b.id));
    const sortedStorylets = [...payload.storylets].sort((a, b) => a.id.localeCompare(b.id));
    const sortedClues = [...payload.clues].sort((a, b) => a.id.localeCompare(b.id));
    const sortedMinigames = [...payload.minigames].sort((a, b) => a.id.localeCompare(b.id));

    // Sort choices within storylets by ID for deterministic ordering
    const storyletsWithSortedChoices = sortedStorylets.map(storylet => ({
      ...storylet,
      choices: [...storylet.choices].sort((a, b) => a.id.localeCompare(b.id)),
      clueIds: [...storylet.clueIds].sort()
    }));

    // Calculate stats
    const totalChoices = sortedStorylets.reduce((sum, storylet) => sum + storylet.choices.length, 0);
    
    const stats = {
      arcs: sortedArcs.length,
      storylets: sortedStorylets.length,
      clues: sortedClues.length,
      minigames: sortedMinigames.length,
      totalChoices,
      totalFiles: 0, // Will be calculated after file creation
      totalSize: 0   // Will be calculated after file creation
    };

    // Create manifest
    const manifest: BundleManifest = {
      id: options.bundleId,
      name: options.bundleName,
      version: options.version,
      engineVersion: options.engineVersion || '1.0.0',
      schemaVersion: SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
      description: options.description,
      author: options.author,
      files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
    };

    // Generate JSON files with pretty printing (2 spaces, deterministic)
    const arcsJson = JSON.stringify(sortedArcs, null, 2);
    const storyletsJson = JSON.stringify(storyletsWithSortedChoices, null, 2);
    const cluesJson = JSON.stringify(sortedClues, null, 2);
    const minigamesJson = JSON.stringify(sortedMinigames, null, 2);
    const manifestJson = JSON.stringify(manifest, null, 2);

    // Create files object
    const files: Omit<BundleFiles, 'checksums.json'> = {
      'manifest.json': manifestJson,
      'arcs.json': arcsJson,
      'storylets.json': storyletsJson,
      'clues.json': cluesJson,
      'minigames.json': minigamesJson
    };

    // Compute checksums
    const checksums = await this.computeChecksums(files);
    const checksumsJson = JSON.stringify(checksums, null, 2);

    // Final files with checksums
    const finalFiles: BundleFiles = {
      ...files,
      'checksums.json': checksumsJson
    };

    // Calculate final stats
    stats.totalFiles = Object.keys(finalFiles).length;
    stats.totalSize = Object.values(finalFiles).reduce((sum, content) => sum + new Blob([content]).size, 0);

    return {
      files: finalFiles,
      manifest,
      stats
    };
  }

  /**
   * Compute SHA-256 checksums for bundle files
   */
  public async computeChecksums(files: Record<string, string>): Promise<Record<string, string>> {
    const checksums: Record<string, string> = {};
    
    // Sort filenames for deterministic order
    const sortedFilenames = Object.keys(files).sort();
    
    for (const filename of sortedFilenames) {
      const content = files[filename];
      const hash = await this.hashString(content);
      checksums[filename] = `sha256-${hash}`;
    }

    return checksums;
  }

  /**
   * Hash a string using Web Crypto API or fallback to Tauri
   */
  private async hashString(content: string): Promise<string> {
    try {
      // Try Web Crypto API first (available in modern browsers/WebView)
      if (typeof crypto !== 'undefined' && crypto.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(content);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (error) {
      console.warn('Web Crypto API failed, falling back to Tauri:', error);
    }

    // Fallback to Tauri command (requires file write for now)
    // TODO: Add a hash_string Tauri command to avoid temp file creation
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      
      // Create a temporary file path for hashing
      // This is not ideal but works with existing calculate_file_hash command
      const tempFile = `/tmp/bundle-hash-${Date.now()}-${Math.random().toString(36).substr(2, 9)}.tmp`;
      
      // Write content to temp file, hash it, then clean up
      const { writeTextFile, remove } = await import('@tauri-apps/plugin-fs');
      
      try {
        await writeTextFile(tempFile, content);
        const hash = await invoke<string>('calculate_file_hash', { filePath: tempFile });
        await remove(tempFile);
        return hash;
      } catch (err) {
        // Clean up temp file even if hashing fails
        try { await remove(tempFile); } catch {}
        throw err;
      }
    } catch (error) {
      console.error('Both Web Crypto and Tauri hashing failed:', error);
      
      // Final fallback: simple hash (not cryptographically secure)
      return this.simpleHash(content);
    }
  }

  /**
   * Simple hash function as last resort (not cryptographically secure)
   */
  private simpleHash(str: string): string {
    let hash = 0;
    if (str.length === 0) return hash.toString(16);
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * Validate manifest structure before building
   */
  public validateBuildOptions(options: BundleBuildOptions): string[] {
    const errors: string[] = [];

    if (!options.bundleId || options.bundleId.trim() === '') {
      errors.push('bundleId is required and cannot be empty');
    }

    if (!options.bundleName || options.bundleName.trim() === '') {
      errors.push('bundleName is required and cannot be empty');
    }

    if (!options.version || options.version.trim() === '') {
      errors.push('version is required and cannot be empty');
    }

    // Validate version format (basic semver check)
    if (options.version && !/^\d+\.\d+\.\d+/.test(options.version)) {
      errors.push('version must follow semantic versioning format (e.g., "1.0.0")');
    }

    // Validate bundleId format (no spaces, special chars)
    if (options.bundleId && !/^[a-zA-Z0-9\-_]+$/.test(options.bundleId)) {
      errors.push('bundleId must contain only alphanumeric characters, hyphens, and underscores');
    }

    return errors;
  }

  /**
   * Generate a unique bundle directory name with timestamp
   */
  public generateBundleDirName(bundleId: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace(/T/, '_').replace(/Z$/, '');
    return `${bundleId}_${timestamp}`;
  }

  /**
   * Extract bundle info from directory name
   */
  public parseBundleDirName(dirName: string): { bundleId: string; timestamp: string } | null {
    const match = dirName.match(/^(.+)_(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3})$/);
    if (!match) return null;
    
    return {
      bundleId: match[1],
      timestamp: match[2]
    };
  }
}

// Export singleton instance
export const bundleBuilder = new BundleBuilder();