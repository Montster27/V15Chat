import { invoke } from '@tauri-apps/api/core';
import { readDir, readTextFile, writeTextFile, mkdir, remove, exists, copyFile } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import { listen } from '@tauri-apps/api/event';
import type { StoryManifest } from '../types/content';

export interface BundleInfo {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  engineVersion: string;
  folderName: string;
  installDate: string;
  lastModified: string;
  size: number; // in bytes
  isActive: boolean;
  isValid: boolean;
  errors: string[];
}

export interface BundleImportResult {
  success: boolean;
  bundleInfo?: BundleInfo;
  errors: string[];
  warnings: string[];
}

export interface ChecksumEntry {
  file: string;
  sha256: string;
  size: number;
}

export interface ChecksumsManifest {
  version: string;
  generatedAt: string;
  files: ChecksumEntry[];
}

class BundleService {
  private static instance: BundleService;
  private contentDir: string | null = null;
  private currentEngineVersion = '1.0.0'; // Should match your engine version

  private constructor() {
    this.initializeContentDir();
  }

  static getInstance(): BundleService {
    if (!BundleService.instance) {
      BundleService.instance = new BundleService();
    }
    return BundleService.instance;
  }

  private async initializeContentDir(): Promise<void> {
    try {
      const appDir = await appDataDir();
      this.contentDir = await join(appDir, 'content');
      
      // Ensure content directory exists
      if (!(await exists(this.contentDir))) {
        await mkdir(this.contentDir, { recursive: true });
      }

      // Check if active bundle exists, if not install default bundle
      const activeFile = await join(this.contentDir, 'active');
      if (!(await exists(activeFile))) {
        console.log('No active bundle found, installing default content...');
        try {
          await invoke('install_default_bundle');
          console.log('Default content bundle installed successfully');
        } catch (error) {
          console.error('Failed to install default bundle:', error);
          // Don't throw here - app can still function without default content
        }
      }
    } catch (error) {
      console.error('Failed to initialize content directory:', error);
      throw new Error('Failed to initialize bundle service');
    }
  }

  private async ensureContentDir(): Promise<string> {
    if (!this.contentDir) {
      await this.initializeContentDir();
    }
    return this.contentDir!;
  }

  /**
   * List all installed bundles with metadata
   */
  async listBundles(): Promise<BundleInfo[]> {
    try {
      const contentDir = await this.ensureContentDir();
      const entries = await readDir(contentDir);
      const bundles: BundleInfo[] = [];

      for (const entry of entries) {
        if (entry.children && entry.name) {
          try {
            const bundleInfo = await this.getBundleInfo(entry.name);
            bundles.push(bundleInfo);
          } catch (error) {
            console.warn(`Failed to read bundle info for ${entry.name}:`, error);
            // Create invalid bundle entry
            bundles.push({
              id: entry.name,
              name: entry.name,
              version: 'unknown',
              author: 'unknown',
              description: 'Invalid bundle',
              engineVersion: 'unknown',
              folderName: entry.name,
              installDate: 'unknown',
              lastModified: 'unknown',
              size: 0,
              isActive: false,
              isValid: false,
              errors: [`Failed to read manifest: ${error}`]
            });
          }
        }
      }

      return bundles.sort((a, b) => 
        new Date(b.installDate).getTime() - new Date(a.installDate).getTime()
      );
    } catch (error) {
      console.error('Failed to list bundles:', error);
      throw new Error('Failed to list installed bundles');
    }
  }

  /**
   * Get detailed information about a specific bundle
   */
  async getBundleInfo(folderName: string): Promise<BundleInfo> {
    try {
      const contentDir = await this.ensureContentDir();
      const bundlePath = await join(contentDir, folderName);
      const manifestPath = await join(bundlePath, 'manifest.json');

      if (!(await exists(manifestPath))) {
        throw new Error('Manifest file not found');
      }

      const manifestContent = await readTextFile(manifestPath);
      const manifest: StoryManifest = JSON.parse(manifestContent);
      
      // Get folder stats
      const bundleDir = await readDir(bundlePath);
      let totalSize = 0;
      let lastModified = new Date(0);

      // Calculate size and find most recent modification
      const calculateStats = async (entries: any[], basePath: string) => {
        for (const entry of entries) {
          const entryPath = await join(basePath, entry.name!);
          if (entry.children) {
            await calculateStats(entry.children, entryPath);
          } else {
            // For files, we'd need file stats - approximating for now
            totalSize += 1000; // Rough estimate, actual implementation would use file stats
            // lastModified logic would go here with proper file stats
          }
        }
      };

      await calculateStats(bundleDir, bundlePath);

      // Check if this bundle is currently active
      const isActive = await this.isActiveBundle(folderName);

      // Validate bundle structure
      const validation = await this.validateBundle(bundlePath, manifest);

      return {
        id: manifest.id,
        name: manifest.name,
        version: manifest.version,
        author: manifest.author,
        description: manifest.description,
        engineVersion: manifest.buildId || 'unknown',
        folderName,
        installDate: manifest.createdAt,
        lastModified: manifest.updatedAt,
        size: totalSize,
        isActive,
        isValid: validation.isValid,
        errors: validation.errors
      };
    } catch (error) {
      throw new Error(`Failed to get bundle info: ${error}`);
    }
  }

  /**
   * Check if a bundle is currently active
   */
  private async isActiveBundle(folderName: string): Promise<boolean> {
    try {
      const contentDir = await this.ensureContentDir();
      const activeLinkPath = await join(contentDir, 'active');
      
      if (await exists(activeLinkPath)) {
        // Check if it's a symlink or contains the folder name
        try {
          const linkContent = await readTextFile(activeLinkPath);
          return linkContent.trim() === folderName;
        } catch {
          // If we can't read it, assume it's not active
          return false;
        }
      }
      
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Validate bundle structure and compatibility
   */
  private async validateBundle(bundlePath: string, manifest: StoryManifest): Promise<{isValid: boolean, errors: string[]}> {
    const errors: string[] = [];

    try {
      // Check required files exist
      const requiredFiles = [
        manifest.files.arcs,
        manifest.files.storylets,
        manifest.files.clues,
        manifest.files.minigames
      ];

      for (const file of requiredFiles) {
        const filePath = await join(bundlePath, file);
        if (!(await exists(filePath))) {
          errors.push(`Required file missing: ${file}`);
        }
      }

      // Check engine version compatibility
      const bundleEngineVersion = manifest.buildId || 'unknown';
      if (!this.isEngineVersionCompatible(bundleEngineVersion)) {
        errors.push(`Engine version mismatch: bundle requires ${bundleEngineVersion}, current engine is ${this.currentEngineVersion}`);
      }

      // Verify checksums if available
      const checksumsPath = await join(bundlePath, 'checksums.json');
      if (await exists(checksumsPath)) {
        try {
          await this.verifyChecksums(bundlePath);
        } catch (checksumError) {
          errors.push(`Checksum verification failed: ${checksumError}`);
        }
      }

      return {
        isValid: errors.length === 0,
        errors
      };
    } catch (error) {
      errors.push(`Validation error: ${error}`);
      return {
        isValid: false,
        errors
      };
    }
  }

  /**
   * Check engine version compatibility
   */
  private isEngineVersionCompatible(bundleVersion: string): boolean {
    if (bundleVersion === 'unknown') return true; // Allow unknown versions for now
    
    // Implement semantic version comparison
    // For now, simple string comparison
    const [currentMajor, currentMinor] = this.currentEngineVersion.split('.').map(Number);
    const [bundleMajor, bundleMinor] = bundleVersion.split('.').map(Number);
    
    // Allow same major version or higher minor versions
    return bundleMajor === currentMajor && bundleMinor <= currentMinor;
  }

  /**
   * Import a bundle from ZIP file
   */
  async importBundle(options: { fromPath?: string, fromShare?: boolean } = {}): Promise<BundleImportResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      let zipPath: string;

      if (options.fromShare) {
        // Handle iOS share - files would be in a temporary location
        zipPath = await this.handleIOSShare();
      } else if (options.fromPath) {
        zipPath = options.fromPath;
      } else {
        // Open file dialog for desktop
        const result = await open({
          title: 'Select Story Bundle',
          filters: [{
            name: 'Story Bundle',
            extensions: ['zip']
          }],
          multiple: false
        });

        if (!result || Array.isArray(result)) {
          return {
            success: false,
            errors: ['No file selected'],
            warnings
          };
        }

        zipPath = result;
      }

      // Create temporary extraction directory
      const contentDir = await this.ensureContentDir();
      const tempDir = await join(contentDir, `temp_${Date.now()}`);
      await mkdir(tempDir);

      try {
        // Extract ZIP file
        await this.extractZip(zipPath, tempDir);

        // Find manifest in extracted files
        const manifest = await this.findAndValidateManifest(tempDir);
        
        // Verify checksums
        await this.verifyChecksums(tempDir);

        // Check engine compatibility
        if (!this.isEngineVersionCompatible(manifest.buildId || 'unknown')) {
          errors.push(`Engine version incompatible: bundle requires ${manifest.buildId}, current is ${this.currentEngineVersion}`);
        }

        // Create timestamped folder name
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const bundleFolderName = `${manifest.id}_${timestamp}`;
        const finalPath = await join(contentDir, bundleFolderName);

        // Move from temp to final location atomically
        await this.atomicMove(tempDir, finalPath);

        // Get bundle info
        const bundleInfo = await this.getBundleInfo(bundleFolderName);

        return {
          success: true,
          bundleInfo,
          errors,
          warnings
        };

      } finally {
        // Clean up temp directory
        try {
          if (await exists(tempDir)) {
            await remove(tempDir, { recursive: true });
          }
        } catch (cleanupError) {
          warnings.push(`Failed to clean up temporary files: ${cleanupError}`);
        }
      }

    } catch (error) {
      errors.push(`Import failed: ${error}`);
      return {
        success: false,
        errors,
        warnings
      };
    }
  }

  /**
   * Handle iOS share functionality
   */
  private async handleIOSShare(): Promise<string> {
    try {
      // Listen for iOS share events
      const unlisten = await listen('ios-share-file', (event) => {
        console.log('Received iOS share:', event);
      });

      // For now, return a placeholder - actual iOS integration would be more complex
      throw new Error('iOS share handling not yet implemented - use file selection');
    } catch (error) {
      throw new Error(`iOS share handling failed: ${error}`);
    }
  }

  /**
   * Extract ZIP file using Tauri command
   */
  private async extractZip(zipPath: string, extractTo: string): Promise<void> {
    try {
      // Use Tauri command to extract ZIP
      await invoke('extract_zip', {
        zipPath,
        extractTo
      });
    } catch (error) {
      // Fallback: if Tauri command doesn't exist, throw error with instructions
      throw new Error(`ZIP extraction failed: ${error}. Ensure Tauri ZIP extraction command is implemented.`);
    }
  }

  /**
   * Find and validate manifest in extracted directory
   */
  private async findAndValidateManifest(dir: string): Promise<StoryManifest> {
    const manifestPath = await join(dir, 'manifest.json');
    
    if (!(await exists(manifestPath))) {
      throw new Error('No manifest.json found in bundle');
    }

    const manifestContent = await readTextFile(manifestPath);
    
    try {
      const manifest: StoryManifest = JSON.parse(manifestContent);
      
      // Validate required fields
      if (!manifest.id || !manifest.name || !manifest.version) {
        throw new Error('Manifest missing required fields (id, name, version)');
      }

      return manifest;
    } catch (error) {
      throw new Error(`Invalid manifest.json: ${error}`);
    }
  }

  /**
   * Verify bundle checksums
   */
  private async verifyChecksums(bundlePath: string): Promise<void> {
    const checksumsPath = await join(bundlePath, 'checksums.json');
    
    if (!(await exists(checksumsPath))) {
      console.warn('No checksums.json found - skipping verification');
      return;
    }

    try {
      const checksumsContent = await readTextFile(checksumsPath);
      const checksums: ChecksumsManifest = JSON.parse(checksumsContent);

      for (const entry of checksums.files) {
        const filePath = await join(bundlePath, entry.file);
        
        if (!(await exists(filePath))) {
          throw new Error(`File listed in checksums but not found: ${entry.file}`);
        }

        // Calculate SHA256 hash
        const calculatedHash = await this.calculateFileHash(filePath);
        
        if (calculatedHash !== entry.sha256) {
          throw new Error(`Checksum mismatch for ${entry.file}: expected ${entry.sha256}, got ${calculatedHash}`);
        }
      }

      console.log(`Verified ${checksums.files.length} files successfully`);
    } catch (error) {
      throw new Error(`Checksum verification failed: ${error}`);
    }
  }

  /**
   * Calculate SHA256 hash of a file
   */
  private async calculateFileHash(filePath: string): Promise<string> {
    try {
      // Use Tauri command for file hashing
      const hash: string = await invoke('calculate_file_hash', { filePath });
      return hash;
    } catch (error) {
      throw new Error(`Failed to calculate hash for ${filePath}: ${error}`);
    }
  }

  /**
   * Atomically move directory from temp to final location
   */
  private async atomicMove(sourcePath: string, targetPath: string): Promise<void> {
    try {
      // Use Tauri command for atomic directory move
      await invoke('atomic_move_dir', {
        sourcePath,
        targetPath
      });
    } catch (error) {
      throw new Error(`Atomic move failed: ${error}`);
    }
  }

  /**
   * Switch to a different bundle
   */
  async switchBundle(bundleFolderName: string): Promise<void> {
    try {
      const contentDir = await this.ensureContentDir();
      const bundlePath = await join(contentDir, bundleFolderName);
      
      if (!(await exists(bundlePath))) {
        throw new Error(`Bundle not found: ${bundleFolderName}`);
      }

      // Get bundle info and check compatibility
      const bundleInfo = await this.getBundleInfo(bundleFolderName);
      
      if (!bundleInfo.isValid) {
        throw new Error(`Bundle is invalid: ${bundleInfo.errors.join(', ')}`);
      }

      if (!this.isEngineVersionCompatible(bundleInfo.engineVersion)) {
        throw new Error(`Engine version incompatible: bundle requires ${bundleInfo.engineVersion}, current is ${this.currentEngineVersion}`);
      }

      // Create/update active link
      const activeLinkPath = await join(contentDir, 'active');
      await writeTextFile(activeLinkPath, bundleFolderName);

      console.log(`Switched to bundle: ${bundleInfo.name} (${bundleFolderName})`);
    } catch (error) {
      throw new Error(`Failed to switch bundle: ${error}`);
    }
  }

  /**
   * Get currently active bundle
   */
  async getActiveBundle(): Promise<BundleInfo | null> {
    try {
      const contentDir = await this.ensureContentDir();
      const activeLinkPath = await join(contentDir, 'active');
      
      if (!(await exists(activeLinkPath))) {
        return null;
      }

      const activeFolderName = await readTextFile(activeLinkPath);
      return await this.getBundleInfo(activeFolderName.trim());
    } catch (error) {
      console.warn('Failed to get active bundle:', error);
      return null;
    }
  }

  /**
   * Delete a bundle
   */
  async deleteBundle(bundleFolderName: string): Promise<void> {
    try {
      const contentDir = await this.ensureContentDir();
      const bundlePath = await join(contentDir, bundleFolderName);
      
      if (!(await exists(bundlePath))) {
        throw new Error(`Bundle not found: ${bundleFolderName}`);
      }

      // Check if it's the active bundle
      const activeBundle = await this.getActiveBundle();
      if (activeBundle && activeBundle.folderName === bundleFolderName) {
        throw new Error('Cannot delete the currently active bundle');
      }

      await remove(bundlePath, { recursive: true });
      console.log(`Deleted bundle: ${bundleFolderName}`);
    } catch (error) {
      throw new Error(`Failed to delete bundle: ${error}`);
    }
  }
}

export default BundleService;