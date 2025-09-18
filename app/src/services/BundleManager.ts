import { safeInvoke } from "../tauri/bridge";
import { fsPlugin } from "../tauri/bridge";

export interface BundleManifest {
  id: string;
  name: string;
  version: string;
  engineVersion: string;
  schemaVersion: string;
  createdAt: string;
  description?: string;
  author?: string;
  files: string[];
}

export interface BundleInfo {
  dirName: string;
  manifest: BundleManifest;
  isActive: boolean;
  size?: number;
  lastModified?: number;
}

export interface BundleListResult {
  bundles: BundleInfo[];
  activeDir: string | null;
  error?: string;
}

/**
 * BundleManager - Manages bundles in the Studio for authoring workflows
 * Uses the same APP_DATA_DIR/content structure as the Player for seamless sync
 */
export class BundleManager {
  private static readonly CONTENT_ROOT = "content";
  private static readonly APP_DATA_PATH = "/Users/montysharma/v15Chat/MMV Player/src/data";

  /**
   * List all bundles from the content directory
   * Identical to Player's implementation for consistency
   */
  public static async listBundles(): Promise<BundleListResult> {
    try {
      // Read active bundle
      const activeDir = await this.getActiveBundle();
      
      // Get content directory path
      const contentPath = `${this.APP_DATA_PATH}/${this.CONTENT_ROOT}`;
      
      const fs = await fsPlugin();
      
      // Check if content directory exists
      const contentExists = await fs.exists(contentPath);
      if (!contentExists) {
        return { bundles: [], activeDir: null };
      }

      // Read all directories in content folder
      const entries = await fs.readDir(contentPath);
      const bundles: BundleInfo[] = [];

      for (const entry of entries) {
        if (entry.isDirectory && !entry.name.startsWith('.')) {
          try {
            const bundlePath = `${contentPath}/${entry.name}`;
            const manifestPath = `${bundlePath}/manifest.json`;
            
            // Check if manifest exists
            const manifestExists = await fs.exists(manifestPath);
            if (!manifestExists) continue;

            // Read manifest
            const manifestContent = await fs.readTextFile(manifestPath);
            const manifest: BundleManifest = JSON.parse(manifestContent);

            // Get directory stats
            const stats = await fs.stat(bundlePath);

            bundles.push({
              dirName: entry.name,
              manifest,
              isActive: entry.name === activeDir,
              size: stats.size || 0,
              lastModified: stats.mtime || 0
            });
          } catch (error) {
            console.warn(`Failed to read bundle ${entry.name}:`, error);
            // Continue with other bundles
          }
        }
      }

      // Sort by creation date (newest first)
      bundles.sort((a, b) => {
        const dateA = new Date(a.manifest.createdAt).getTime();
        const dateB = new Date(b.manifest.createdAt).getTime();
        return dateB - dateA;
      });

      return { bundles, activeDir };
    } catch (error) {
      console.error('Failed to list bundles:', error);
      return { 
        bundles: [], 
        activeDir: null, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Get the currently active bundle directory name
   */
  public static async getActiveBundle(): Promise<string | null> {
    try {
      const activePath = `${this.APP_DATA_PATH}/${this.CONTENT_ROOT}/active`;
      const fs = await fsPlugin();
      
      const exists = await fs.exists(activePath);
      if (!exists) return null;

      const activeContent = await fs.readTextFile(activePath);
      return activeContent.trim() || null;
    } catch (error) {
      console.warn('Failed to read active bundle:', error);
      return null;
    }
  }

  /**
   * Set the active bundle using IPC command (syncs with Player)
   */
  public static async setActiveBundle(dirName: string): Promise<void> {
    try {
      await safeInvoke("set_active_bundle", {
        contentRoot: this.CONTENT_ROOT,
        bundleDirName: dirName,
      });
    } catch (error) {
      throw new Error(`Failed to set active bundle: ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Delete a bundle directory and all its contents
   */
  public static async deleteBundle(dirName: string): Promise<void> {
    if (!dirName || dirName.includes('..') || dirName.includes('/')) {
      throw new Error('Invalid bundle directory name');
    }

    try {
      const bundlePath = `${this.APP_DATA_PATH}/${this.CONTENT_ROOT}/${dirName}`;
      const fs = await fsPlugin();
      
      // Check if bundle exists
      const exists = await fs.exists(bundlePath);
      if (!exists) {
        throw new Error(`Bundle directory ${dirName} does not exist`);
      }

      // Check if this is the active bundle
      const activeDir = await this.getActiveBundle();
      if (activeDir === dirName) {
        throw new Error('Cannot delete the active bundle. Please set another bundle as active first.');
      }

      // Remove the entire bundle directory
      await fs.remove(bundlePath, { recursive: true });
      
    } catch (error) {
      throw new Error(`Failed to delete bundle: ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Duplicate a bundle with a new ID and name
   */
  public static async duplicateBundle(sourceDirName: string, newBundleId: string, newBundleName?: string): Promise<string> {
    if (!sourceDirName || !newBundleId) {
      throw new Error('Source directory and new bundle ID are required');
    }

    if (sourceDirName.includes('..') || sourceDirName.includes('/') || 
        newBundleId.includes('..') || newBundleId.includes('/')) {
      throw new Error('Invalid directory names');
    }

    try {
      const fs = await fsPlugin();
      const contentPath = `${this.APP_DATA_PATH}/${this.CONTENT_ROOT}`;
      const sourcePath = `${contentPath}/${sourceDirName}`;
      
      // Check if source bundle exists
      const sourceExists = await fs.exists(sourcePath);
      if (!sourceExists) {
        throw new Error(`Source bundle ${sourceDirName} does not exist`);
      }

      // Generate unique directory name with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const newDirName = `${newBundleId}_${timestamp}`;
      const targetPath = `${contentPath}/${newDirName}`;

      // Check if target already exists
      const targetExists = await fs.exists(targetPath);
      if (targetExists) {
        throw new Error(`Target directory ${newDirName} already exists`);
      }

      // Copy the entire directory
      await fs.copyFile(sourcePath, targetPath, { dir: true });

      // Update the manifest in the new bundle
      const manifestPath = `${targetPath}/manifest.json`;
      const manifestContent = await fs.readTextFile(manifestPath);
      const manifest: BundleManifest = JSON.parse(manifestContent);

      // Update manifest with new information
      manifest.id = newBundleId;
      manifest.name = newBundleName || `${manifest.name} (Copy)`;
      manifest.createdAt = new Date().toISOString();
      
      // Write updated manifest
      await fs.writeTextFile(manifestPath, JSON.stringify(manifest, null, 2));

      return newDirName;
    } catch (error) {
      throw new Error(`Failed to duplicate bundle: ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Export bundle as ZIP to Documents folder
   */
  public static async exportBundle(dirName: string): Promise<string> {
    if (!dirName || dirName.includes('..') || dirName.includes('/')) {
      throw new Error('Invalid bundle directory name');
    }

    try {
      const bundlePath = `${this.APP_DATA_PATH}/${this.CONTENT_ROOT}/${dirName}`;
      const fs = await fsPlugin();
      
      // Check if bundle exists
      const exists = await fs.exists(bundlePath);
      if (!exists) {
        throw new Error(`Bundle directory ${dirName} does not exist`);
      }

      // Get bundle manifest for naming
      const manifestPath = `${bundlePath}/manifest.json`;
      const manifestContent = await fs.readTextFile(manifestPath);
      const manifest: BundleManifest = JSON.parse(manifestContent);

      // Create export filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const exportName = `${manifest.id}-${manifest.version}-${timestamp}.zip`;
      const documentsPath = "/Users/montysharma/Documents";
      const exportPath = `${documentsPath}/${exportName}`;

      // Use Tauri IPC to create ZIP (we'll need to add this command)
      await safeInvoke("create_bundle_zip", {
        sourcePath: bundlePath,
        targetPath: exportPath
      });

      return exportPath;
    } catch (error) {
      throw new Error(`Failed to export bundle: ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Get bundle statistics
   */
  public static async getBundleStats(dirName: string): Promise<{
    totalFiles: number;
    totalSize: number;
    contentCounts: {
      arcs: number;
      storylets: number;
      clues: number;
      minigames: number;
    };
  }> {
    try {
      const bundlePath = `${this.APP_DATA_PATH}/${this.CONTENT_ROOT}/${dirName}`;
      const fs = await fsPlugin();
      
      // Read all files in bundle
      const entries = await fs.readDir(bundlePath);
      let totalFiles = 0;
      let totalSize = 0;
      
      const contentCounts = {
        arcs: 0,
        storylets: 0,
        clues: 0,
        minigames: 0
      };

      for (const entry of entries) {
        if (!entry.isDirectory) {
          totalFiles++;
          const filePath = `${bundlePath}/${entry.name}`;
          const stats = await fs.stat(filePath);
          totalSize += stats.size || 0;

          // Count content items
          if (entry.name.endsWith('.json') && entry.name !== 'manifest.json' && entry.name !== 'checksums.json') {
            try {
              const content = await fs.readTextFile(filePath);
              const items = JSON.parse(content);
              if (Array.isArray(items)) {
                switch (entry.name) {
                  case 'arcs.json':
                    contentCounts.arcs = items.length;
                    break;
                  case 'storylets.json':
                    contentCounts.storylets = items.length;
                    break;
                  case 'clues.json':
                    contentCounts.clues = items.length;
                    break;
                  case 'minigames.json':
                    contentCounts.minigames = items.length;
                    break;
                }
              }
            } catch (error) {
              console.warn(`Failed to parse ${entry.name}:`, error);
            }
          }
        }
      }

      return { totalFiles, totalSize, contentCounts };
    } catch (error) {
      throw new Error(`Failed to get bundle stats: ${error instanceof Error ? error.message : error}`);
    }
  }
}