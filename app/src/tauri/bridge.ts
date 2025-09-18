// src/tauri/bridge.ts
let _isReady = false;
let _invokeFunction: ((cmd: string, args?: Record<string, any>) => Promise<any>) | null = null;

export function isTauri(): boolean {
  return typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__;
}

// Resolve when Tauri is available; resolve immediately if not tauri so callers don't hang.
// Callers can still check isTauri() after await to decide what to do.
export async function ensureTauriReady(): Promise<void> {
  if (_isReady || isTauri()) { 
    if (!_invokeFunction && isTauri()) {
      // Load Tauri v2 invoke function
      try {
        const tauriCore = await import('@tauri-apps/api/core');
        _invokeFunction = tauriCore.invoke;
      } catch (error) {
        throw new Error(`Failed to load Tauri API: ${error}`);
      }
    }
    _isReady = true; 
    return; 
  }
  // We're likely in web dev (vite) — don't wait forever. Short poll for hydration, then give up.
  const start = performance.now();
  while (performance.now() - start < 1500) {
    if (isTauri()) { _isReady = true; return; }
    await new Promise(r => setTimeout(r, 50));
  }
}

// Lazy import wrappers so dynamic plugin imports don't execute during module init
export async function safeInvoke<T = unknown>(cmd: string, args?: Record<string, any>): Promise<T> {
  await ensureTauriReady();
  if (!isTauri()) throw new Error(`Tauri not available; tried to invoke "${cmd}" in web context`);
  
  if (!_invokeFunction) {
    throw new Error('Tauri invoke function not available');
  }

  try {
    return await _invokeFunction(cmd, args);
  } catch (error: any) {
    // Enhance error messages for debugging
    const message = error?.message || String(error);
    throw new Error(`IPC command '${cmd}' failed: ${message}`);
  }
}

export async function fsPlugin() {
  await ensureTauriReady();
  if (!isTauri()) throw new Error('Tauri FS plugin not available in web context');
  // Tauri v2 plugins:
  return await import('@tauri-apps/plugin-fs');
}

export async function shellPlugin() {
  await ensureTauriReady();
  if (!isTauri()) throw new Error('Tauri Shell plugin not available in web context');
  return await import('@tauri-apps/plugin-shell');
}

/**
 * Web-safe version of safeInvoke that returns mock data for development
 */
export async function safeInvokeOrMock<T = any>(
  command: string,
  args?: Record<string, any>,
  mockData?: T
): Promise<T> {
  if (!isTauri()) {
    if (mockData !== undefined) {
      console.log(`Mock invoke '${command}' with args:`, args);
      return mockData;
    }
    throw new Error(`Cannot invoke '${command}': Not running in Tauri environment (no mock provided)`);
  }

  return safeInvoke<T>(command, args);
}

/**
 * Bundle-specific IPC commands with proper typing
 */
export interface PrepareDirsResponse {
  temp_dir: string;
  final_dir: string;
  bundle_dir_name: string;
}

export const BundleCommands = {
  async prepareDirs(contentRoot: string, bundleId: string): Promise<PrepareDirsResponse> {
    return safeInvoke('prepare_bundle_dirs', { content_root: contentRoot, bundle_id: bundleId });
  },

  async atomicMove(sourcePath: string, targetPath: string): Promise<void> {
    return safeInvoke('atomic_move_dir', { source_path: sourcePath, target_path: targetPath });
  },

  async setActiveBundle(contentRoot: string, bundleDirName: string): Promise<void> {
    return safeInvoke('set_active_bundle', { content_root: contentRoot, bundle_dir_name: bundleDirName });
  },

  async calculateFileHash(filePath: string): Promise<string> {
    return safeInvoke('calculate_file_hash', { file_path: filePath });
  },

  async installDefaultBundle(): Promise<void> {
    return safeInvoke('install_default_bundle');
  }
};