// src/services/BundleService.ts
import { isTauri, safeInvoke } from "../tauri/bridge";
import type { BundleFiles } from "../content-schema/types";

const CONTENT_ROOT = "content"; // resolved under APP_DATA_DIR on the Rust side

// Re-export from content-schema for compatibility
export type { BundleFiles } from "../content-schema/types";

export interface PrepareDirsResponse {
  temp_dir: string;
  final_dir: string;
  bundle_dir_name: string;
}

/**
 * Step 1: Prepare bundle directories
 * Creates temp directory for atomic operations
 */
export async function prepareBundleDirs(
  bundleId: string,
): Promise<PrepareDirsResponse> {
  if (!isTauri()) {
    // Web mock for development
    return {
      temp_dir: `/mock/web/temp/${bundleId}`,
      final_dir: `/mock/web/final/${bundleId}`,
      bundle_dir_name: bundleId,
    };
  }

  try {
    return await safeInvoke<PrepareDirsResponse>("prepare_bundle_dirs", {
      contentRoot: CONTENT_ROOT,
      bundleId: bundleId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`IPC command 'prepare_bundle_dirs' failed: ${message}`);
  }
}

/**
 * Step 2: Write JSON files to temp directory
 * Uses absolute paths returned from prepareBundleDirs
 */
export async function writeJsonToFile(
  filePath: string,
  data: any,
): Promise<void> {
  if (!isTauri()) {
    // Web mock - just log for development
    console.log(`[WEB MOCK] Would write to ${filePath}:`, data);
    return;
  }

  try {
    const jsonContent = JSON.stringify(data, null, 2);
    await safeInvoke("write_json_file", {
      path: filePath,
      content: jsonContent,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`IPC command 'write_json_file' failed: ${message}`);
  }
}

/**
 * Step 3: Atomically move temp directory to final location
 * Only call this after all files are successfully written
 */
export async function finalizeBundle(
  sourcePath: string,
  targetPath: string,
): Promise<void> {
  if (!isTauri()) {
    console.log(`[WEB MOCK] Would move ${sourcePath} to ${targetPath}`);
    return;
  }

  try {
    await safeInvoke("atomic_move_dir", {
      sourcePath: sourcePath,
      targetPath: targetPath,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`IPC command 'finalize_bundle' failed: ${message}`);
  }
}

/**
 * Step 4: Set the bundle as active
 * Only call this after finalizeBundle succeeds
 */
export async function setActiveBundle(bundleDirName: string): Promise<void> {
  if (!isTauri()) {
    console.log(`[WEB MOCK] Would set active bundle to ${bundleDirName}`);
    return;
  }

  try {
    await safeInvoke("set_active_bundle", {
      contentRoot: CONTENT_ROOT,
      bundleDirName: bundleDirName,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`IPC command 'set_active_bundle' failed: ${message}`);
  }
}

// Legacy compatibility exports for BundleManager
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

// Legacy bundleService stub for BundleManager compatibility
export const bundleService = {
  async initialize() {
    console.warn("bundleService.initialize() is deprecated");
  },
  async listBundles(): Promise<BundleInfo[]> {
    console.warn(
      "bundleService.listBundles() is deprecated - returns empty array",
    );
    return [];
  },
  async importBundle(zipPath: string): Promise<ImportResult> {
    console.warn("bundleService.importBundle() is deprecated");
    return {
      success: false,
      message: "Import not implemented in new bundle system",
    };
  },
  async deleteBundle(folderName: string): Promise<void> {
    console.warn("bundleService.deleteBundle() is deprecated");
  },
  async switchBundle(folderName: string): Promise<void> {
    console.warn("bundleService.switchBundle() is deprecated");
  },
};
