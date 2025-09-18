import type { Arc, Storylet, Clue, MiniGame } from "../types";
import {
  prepareBundleDirs,
  writeJsonToFile,
  finalizeBundle,
  setActiveBundle,
  type PrepareDirsResponse,
} from "./BundleService";
import { BundleBuilder } from "./BundleBuilder";
import { db } from "../db/dexie";
import { validateBundlePayload } from "../content-schema/validation";
import { isTauri, safeInvoke } from "../tauri/bridge";

export interface BundleCreateOptions {
  bundleId: string;
  name: string;
  version: string;
  author?: string;
  description?: string;
  dryRun?: boolean;
}

export interface BundleCreateResult {
  success: boolean;
  bundleId: string;
  bundleDir?: string;
  step?: "prepare" | "validate" | "build" | "write" | "finalize" | "activate";
  errors: Array<{
    category: string;
    items: string[];
  }>;
  warnings: Array<{
    category: string;
    message: string;
  }>;
  files?: Array<{
    name: string;
    size: number;
  }>;
}

// Simple event emitter for bundle changes
class BundleEventEmitter {
  private listeners: Array<() => void> = [];

  public onBundleChanged(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public emit(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error("Bundle change listener error:", error);
      }
    });
  }
}

export const bundleEventEmitter = new BundleEventEmitter();

/**
 * Robust error message extractor as specified in the requirements
 */
export function toMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

/**
 * PublishService - The single entry point for all content publishing operations.
 * Implements the exact workflow: prepare_bundle_dirs → writeJsonToFile → atomic_move_dir → set_active_bundle
 */
export class PublishService {
  /**
   * Create a new story bundle with proper atomic operations
   * Returns detailed step information and clear error messages
   */
  public static async createBundle(
    options: BundleCreateOptions,
  ): Promise<BundleCreateResult> {
    const result: BundleCreateResult = {
      success: false,
      bundleId: options.bundleId,
      errors: [],
      warnings: [],
      files: [],
    };

    // Step 1: Validate options
    result.step = "prepare";
    try {
      this.validateBundleOptions(options);
    } catch (error) {
      result.errors.push({
        category: "Validation",
        items: [toMessage(error)],
      });
      return result;
    }

    // Step 2: Collect content from database
    let gameContent;
    try {
      gameContent = await this.collectContentFromDatabase();
    } catch (error) {
      result.errors.push({
        category: "Database",
        items: [`Failed to collect content: ${toMessage(error)}`],
      });
      return result;
    }

    // Add warnings for empty content
    if (gameContent.arcs.length === 0) {
      result.warnings.push({
        category: "Content",
        message: "Bundle contains no arcs",
      });
    }
    if (gameContent.storylets.length === 0) {
      result.warnings.push({
        category: "Content",
        message: "Bundle contains no storylets",
      });
    }

    // Step 3: Validate content integrity
    result.step = "validate";
    
    // Create a temporary manifest for validation
    const tempManifest = {
      id: options.bundleId,
      name: options.name,
      version: options.version,
      engineVersion: "1.0.0",
      schemaVersion: "1.0.0",
      createdAt: new Date().toISOString(),
      description: options.description,
      author: options.author,
      files: ["arcs.json", "storylets.json", "clues.json", "minigames.json"]
    };

    // Create BundlePayload for validation
    const bundlePayload = {
      manifest: tempManifest,
      ...gameContent
    };
    
    const validation = validateBundlePayload(bundlePayload);
    if (!validation.ok) {
      result.errors.push({
        category: "Content Validation",
        items: validation.errors,
      });
      return result;
    }

    // Step 4: Build bundle files
    result.step = "build";
    let bundleFiles;
    try {
      const builder = new BundleBuilder();
      const bundleData = await builder.buildBundleFiles(gameContent, {
        bundleId: options.bundleId,
        bundleName: options.name,
        version: options.version,
        author: options.author,
        description: options.description,
      });

      bundleFiles = bundleData.files;

      // Calculate file sizes for UI display
      result.files = Object.entries(bundleFiles).map(([name, content]) => ({
        name,
        size: new Blob([content]).size,
      }));
    } catch (error) {
      result.errors.push({
        category: "Bundle Builder",
        items: [`Failed to build bundle: ${toMessage(error)}`],
      });
      return result;
    }

    // If dry run, stop here with success
    if (options.dryRun) {
      result.warnings.push({
        category: "Validation",
        message: "Dry run - no files were created",
      });
      result.success = true;
      return result;
    }

    // Check if we're in a web environment
    if (!isTauri()) {
      result.warnings.push({
        category: "Platform",
        message: "Running in web mode - bundle created but not written to disk",
      });
      result.success = true;
      return result;
    }

    // Step 5: Prepare bundle directories
    result.step = "prepare";
    let dirs: PrepareDirsResponse;
    try {
      dirs = await prepareBundleDirs(options.bundleId);
    } catch (error) {
      result.errors.push({
        category: "File System",
        items: [`Failed to prepare bundle directories: ${toMessage(error)}`],
      });
      return result;
    }

    // Step 6: Write bundle files to temp directory
    result.step = "write";
    try {
      // Write each file to the temp directory using absolute paths
      const writePromises = Object.entries(bundleFiles).map(
        ([fileName, content]) => {
          const filePath = `${dirs.temp_dir}/${fileName}`;
          return writeJsonToFile(filePath, JSON.parse(content));
        },
      );

      await Promise.all(writePromises);
    } catch (error) {
      result.errors.push({
        category: "File System",
        items: [`Failed to write bundle files: ${toMessage(error)}`],
      });
      return result;
    }

    // Step 7: Atomically finalize bundle (temp → final)
    result.step = "finalize";
    try {
      await finalizeBundle(dirs.temp_dir, dirs.final_dir);
    } catch (error) {
      result.errors.push({
        category: "File System",
        items: [`Failed to finalize bundle: ${toMessage(error)}`],
      });
      return result;
    }

    // Step 8: Set bundle as active (only after atomic move succeeds)
    result.step = "activate";
    try {
      await setActiveBundle(dirs.bundle_dir_name);
    } catch (error) {
      result.errors.push({
        category: "Bundle Management",
        items: [`Failed to set active bundle: ${toMessage(error)}`],
      });
      return result;
    }

    // Success! Emit bundle changed event and return result
    bundleEventEmitter.emit();

    result.success = true;
    result.bundleDir = dirs.final_dir;
    return result;
  }

  /**
   * Validate bundle creation options
   */
  private static validateBundleOptions(options: BundleCreateOptions): void {
    if (!options.bundleId?.trim()) {
      throw new Error("Bundle ID is required");
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(options.bundleId)) {
      throw new Error(
        "Bundle ID must only contain letters, numbers, hyphens, and underscores",
      );
    }

    if (!options.name?.trim()) {
      throw new Error("Bundle name is required");
    }

    if (!options.version?.trim()) {
      throw new Error("Version is required");
    }

    // Simple semver validation
    if (
      !/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?(\+[a-zA-Z0-9.-]+)?$/.test(
        options.version,
      )
    ) {
      throw new Error("Version must follow semver format (e.g., 1.0.0)");
    }
  }

  /**
   * Collect content from database
   */
  private static async collectContentFromDatabase() {
    const [arcs, storylets, clues, minigames] = await Promise.all([
      db.arcs.toArray(),
      db.storylets.toArray(),
      db.clues.toArray(),
      db.minigames.toArray(),
    ]);

    return { arcs, storylets, clues, minigames };
  }

  // Export the toMessage utility for external use
  public static toMessage = toMessage;
}

// Export singleton instance
export const publishService = PublishService;
