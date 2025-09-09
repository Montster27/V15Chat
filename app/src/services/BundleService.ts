import { invoke } from '@tauri-apps/api/core';
import { appDataDir } from '@tauri-apps/api/path';
import { join } from '@tauri-apps/api/path';
import { 
  mkdir, 
  remove, 
  exists, 
  readTextFile, 
  writeTextFile, 
  readDir 
} from '@tauri-apps/plugin-fs';
import type { BundleFiles } from '../content-schema/types';

export interface BundleManifest {
  id: string;
  name: string;
  version: string;
  engineVersion: string;
  createdAt: string;
  description?: string;
  author?: string;
  files: string[];
}

export interface BundleInfo {
  folderName: string;
  manifest: BundleManifest;
  isActive: boolean;
}

export interface ImportResult {
  success: boolean;
  message: string;
  error?: string;
  bundleId?: string;
}

export interface BundleDirectories {
  tempDir: string;
  finalDir: string;
  finalDirName: string;
}

export class BundleService {
  private static instance: BundleService;
  private contentDir: string | null = null;
  private initialized = false;

  private constructor() {}

  public static getInstance(): BundleService {
    if (!BundleService.instance) {
      BundleService.instance = new BundleService();
    }
    return BundleService.instance;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      const appDir = await appDataDir();
      this.contentDir = await join(appDir, 'content');
      await this.ensureContentDir();
      this.initialized = true;
    } catch (error) {
      throw new Error(`Failed to initialize BundleService: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private getContentDir(): string {
    if (!this.initialized || !this.contentDir) {
      throw new Error('BundleService not initialized. Call initialize() first.');
    }
    return this.contentDir;
  }

  private async ensureContentDir(): Promise<void> {
    const contentDir = this.getContentDir();
    try {
      if (!(await exists(contentDir))) {
        await mkdir(contentDir, { recursive: true });
      }
    } catch (error) {
      throw new Error(`Failed to create content directory: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async readActive(): Promise<string | null> {
    const contentDir = this.getContentDir();
    const activePath = await join(contentDir, 'active');
    
    try {
      if (!(await exists(activePath))) {
        return null;
      }
      
      const folderName = await readTextFile(activePath);
      const bundlePath = await join(contentDir, folderName.trim());
      
      // Verify the active folder still exists
      if (!(await exists(bundlePath))) {
        return null;
      }
      
      return folderName.trim();
    } catch (error) {
      console.warn('Failed to read active bundle:', error);
      return null;
    }
  }

  public async writeActive(folderName: string): Promise<void> {
    const contentDir = this.getContentDir();
    const activePath = await join(contentDir, 'active');
    const bundlePath = await join(contentDir, folderName);
    
    // Verify the target folder exists
    if (!(await exists(bundlePath))) {
      throw new Error(`Bundle folder '${folderName}' does not exist`);
    }
    
    try {
      await writeTextFile(activePath, folderName);
    } catch (error) {
      throw new Error(`Failed to set active bundle: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async listBundles(): Promise<BundleInfo[]> {
    const contentDir = this.getContentDir();
    const activeFolder = await this.readActive();
    const bundles: BundleInfo[] = [];

    try {
      const entries = await readDir(contentDir);
      
      for (const entry of entries) {
        if (entry.isDirectory && entry.name !== 'active') {
          try {
            const manifestPath = await join(contentDir, entry.name, 'manifest.json');
            if (await exists(manifestPath)) {
              const manifestContent = await readTextFile(manifestPath);
              const manifest = JSON.parse(manifestContent) as BundleManifest;
              
              bundles.push({
                folderName: entry.name,
                manifest,
                isActive: entry.name === activeFolder
              });
            }
          } catch (error) {
            console.warn(`Failed to read manifest for ${entry.name}:`, error);
          }
        }
      }
    } catch (error) {
      throw new Error(`Failed to list bundles: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return bundles.sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
  }

  /**
   * Prepare bundle directories for atomic write operations
   * Creates a unique temp dir and knows the final dir location
   */
  public async prepareBundleDirs(bundleId: string): Promise<BundleDirectories> {
    const contentDir = this.getContentDir();
    
    // Generate unique directory name with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace(/T/, '_').replace(/Z$/, '');
    const finalDirName = `${bundleId}_${timestamp}`;
    
    // Create temporary directory under {APP_DATA_DIR}/content/.tmp/
    const tmpDir = await join(contentDir, '.tmp');
    await mkdir(tmpDir, { recursive: true });
    
    const tempDir = await join(tmpDir, finalDirName);
    await mkdir(tempDir, { recursive: true });
    
    const finalDir = await join(contentDir, finalDirName);
    
    return {
      tempDir,
      finalDir,
      finalDirName
    };
  }

  /**
   * Write bundle files to temporary directory
   */
  public async writeBundleFiles(tempDir: string, files: BundleFiles): Promise<void> {
    // Write each file in the bundle
    for (const [fileName, content] of Object.entries(files)) {
      const filePath = await join(tempDir, fileName);
      await writeTextFile(filePath, content);
    }
  }

  /**
   * Atomically move temporary directory to final location
   */
  public async finalizeBundle(tempDir: string, finalDir: string): Promise<void> {
    await invoke('atomic_move_dir', { sourcePath: tempDir, targetPath: finalDir });
  }

  /**
   * Set active bundle using Tauri command for atomic write
   */
  public async setActive(bundleDirName: string): Promise<void> {
    await invoke('set_active', { bundleDirName });
  }

  /**
   * Thin wrapper over calculate_file_hash when needed
   */
  public async hashFile(filePath: string): Promise<string> {
    return await invoke<string>('calculate_file_hash', { filePath });
  }

  public async importBundle(zipPath: string): Promise<ImportResult> {
    try {
      const tempDir = await invoke<string>('create_temp_dir');
      
      // Extract ZIP to temp directory
      await invoke('extract_zip', { zipPath, targetDir: tempDir });
      
      // Validate required files exist
      const requiredFiles = ['manifest.json', 'storylets.json', 'arcs.json', 'clues.json', 'minigames.json'];
      for (const file of requiredFiles) {
        const filePath = await join(tempDir, file);
        if (!(await exists(filePath))) {
          await invoke('cleanup_temp_dir', { path: tempDir });
          return {
            success: false,
            message: `Missing required file: ${file}`,
            error: `Required file '${file}' not found in bundle`
          };
        }
      }

      // Read and validate manifest
      const manifestPath = await join(tempDir, 'manifest.json');
      const manifestContent = await readTextFile(manifestPath);
      let manifest: BundleManifest;
      
      try {
        manifest = JSON.parse(manifestContent) as BundleManifest;
      } catch (error) {
        await invoke('cleanup_temp_dir', { path: tempDir });
        return {
          success: false,
          message: 'Invalid manifest.json format',
          error: error instanceof Error ? error.message : 'JSON parse error'
        };
      }

      // Validate required manifest fields
      const requiredFields = ['id', 'name', 'version', 'engineVersion', 'createdAt'];
      for (const field of requiredFields) {
        if (!manifest[field as keyof BundleManifest]) {
          await invoke('cleanup_temp_dir', { path: tempDir });
          return {
            success: false,
            message: `Missing required manifest field: ${field}`,
            error: `Manifest must contain '${field}' field`
          };
        }
      }

      // Verify checksums if present
      const checksumsPath = await join(tempDir, 'checksums.json');
      if (await exists(checksumsPath)) {
        try {
          const checksumsContent = await readTextFile(checksumsPath);
          const checksums = JSON.parse(checksumsContent) as Record<string, string>;
          
          for (const [fileName, expectedHash] of Object.entries(checksums)) {
            const filePath = await join(tempDir, fileName);
            if (await exists(filePath)) {
              const actualHash = await invoke<string>('calculate_file_hash', { filePath });
              if (actualHash !== expectedHash) {
                await invoke('cleanup_temp_dir', { path: tempDir });
                return {
                  success: false,
                  message: `Checksum mismatch for ${fileName}`,
                  error: `Expected ${expectedHash}, got ${actualHash}`
                };
              }
            }
          }
        } catch (error) {
          console.warn('Failed to verify checksums:', error);
        }
      }

      // Generate target folder name
      const timestamp = new Date().toISOString().replace(/:/g, '-');
      const targetFolderName = `${manifest.id}_${timestamp}`;
      const contentDir = this.getContentDir();
      const targetPath = await join(contentDir, targetFolderName);

      // Atomically move temp dir to final location
      await invoke('atomic_move_dir', { sourceDir: tempDir, targetDir: targetPath });

      // Set as active bundle
      await this.writeActive(targetFolderName);

      return {
        success: true,
        message: `Successfully imported bundle '${manifest.name}'`,
        bundleId: manifest.id
      };

    } catch (error) {
      return {
        success: false,
        message: 'Bundle import failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  public async deleteBundle(folderName: string): Promise<void> {
    const contentDir = this.getContentDir();
    const bundlePath = await join(contentDir, folderName);
    const activeFolder = await this.readActive();

    try {
      if (!(await exists(bundlePath))) {
        throw new Error(`Bundle folder '${folderName}' does not exist`);
      }

      // If this is the active bundle, clear the active marker
      if (folderName === activeFolder) {
        const activePath = await join(contentDir, 'active');
        if (await exists(activePath)) {
          await remove(activePath);
        }
      }

      // Remove the bundle directory
      await remove(bundlePath, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to delete bundle: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async switchBundle(folderName: string): Promise<void> {
    const contentDir = this.getContentDir();
    const bundlePath = await join(contentDir, folderName);

    if (!(await exists(bundlePath))) {
      throw new Error(`Bundle folder '${folderName}' does not exist`);
    }

    try {
      await this.writeActive(folderName);
      
      // Trigger content reload event
      await invoke('bundle_switched', { bundleName: folderName });
    } catch (error) {
      throw new Error(`Failed to switch bundle: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async loadActiveContent<T = any>(fileName: string): Promise<T | null> {
    const activeFolder = await this.readActive();
    if (!activeFolder) {
      return null;
    }

    const contentDir = this.getContentDir();
    const filePath = await join(contentDir, activeFolder, fileName);

    try {
      if (!(await exists(filePath))) {
        throw new Error(`Content file '${fileName}' not found in active bundle`);
      }

      const content = await readTextFile(filePath);
      return JSON.parse(content) as T;
    } catch (error) {
      throw new Error(`Failed to load content file '${fileName}': ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  public async ensureDefaultBundle(): Promise<void> {
    const activeFolder = await this.readActive();
    if (!activeFolder) {
      try {
        // Install default bundle
        const result = await invoke<string>('install_default_bundle');
        console.log('Default bundle installed:', result);
        
        // Find the newly installed bundle and set it as active
        const bundles = await this.listBundles();
        if (bundles.length > 0) {
          await this.writeActive(bundles[0].folderName);
        }
      } catch (error) {
        console.error('Failed to install default bundle:', error);
        throw new Error(`Failed to install default bundle: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  }
}

// Export singleton instance
export const bundleService = BundleService.getInstance();