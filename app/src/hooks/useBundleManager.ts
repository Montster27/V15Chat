import { useState, useCallback, useEffect } from 'react';
import { BundleManager, type BundleInfo, type BundleListResult } from '../services/BundleManager';

export interface UseBundleManagerState {
  bundles: BundleInfo[];
  activeDir: string | null;
  isLoading: boolean;
  error: string | null;
  lastRefresh: number;
}

export interface UseBundleManagerActions {
  refresh: () => Promise<void>;
  setActive: (dirName: string) => Promise<void>;
  deleteBundle: (dirName: string) => Promise<void>;
  duplicateBundle: (sourceDirName: string, newBundleId: string, newBundleName?: string) => Promise<string>;
  exportBundle: (dirName: string) => Promise<string>;
  getBundleStats: (dirName: string) => ReturnType<typeof BundleManager.getBundleStats>;
}

export interface UseBundleManagerReturn extends UseBundleManagerState, UseBundleManagerActions {}

/**
 * React hook for managing bundles in the Studio
 * Provides state management and actions for bundle operations
 */
export function useBundleManager(): UseBundleManagerReturn {
  const [state, setState] = useState<UseBundleManagerState>({
    bundles: [],
    activeDir: null,
    isLoading: false,
    error: null,
    lastRefresh: 0
  });

  /**
   * Refresh the bundle list from the file system
   */
  const refresh = useCallback(async () => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));
    
    try {
      const result: BundleListResult = await BundleManager.listBundles();
      
      setState(prev => ({
        ...prev,
        bundles: result.bundles,
        activeDir: result.activeDir,
        error: result.error || null,
        isLoading: false,
        lastRefresh: Date.now()
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to refresh bundles',
        isLoading: false
      }));
    }
  }, []);

  /**
   * Set a bundle as active (syncs with Player)
   */
  const setActive = useCallback(async (dirName: string) => {
    try {
      await BundleManager.setActiveBundle(dirName);
      
      // Update local state immediately for better UX
      setState(prev => ({
        ...prev,
        activeDir: dirName,
        bundles: prev.bundles.map(bundle => ({
          ...bundle,
          isActive: bundle.dirName === dirName
        }))
      }));
      
      // Refresh to ensure consistency
      await refresh();
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to set active bundle'
      }));
      throw error;
    }
  }, [refresh]);

  /**
   * Delete a bundle
   */
  const deleteBundle = useCallback(async (dirName: string) => {
    try {
      await BundleManager.deleteBundle(dirName);
      
      // Remove from local state immediately
      setState(prev => ({
        ...prev,
        bundles: prev.bundles.filter(bundle => bundle.dirName !== dirName),
        // If we deleted the active bundle, clear active state
        activeDir: prev.activeDir === dirName ? null : prev.activeDir
      }));
      
      // Refresh to ensure consistency
      await refresh();
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to delete bundle'
      }));
      throw error;
    }
  }, [refresh]);

  /**
   * Duplicate a bundle
   */
  const duplicateBundle = useCallback(async (sourceDirName: string, newBundleId: string, newBundleName?: string) => {
    try {
      const newDirName = await BundleManager.duplicateBundle(sourceDirName, newBundleId, newBundleName);
      
      // Refresh to show the new bundle
      await refresh();
      
      return newDirName;
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to duplicate bundle'
      }));
      throw error;
    }
  }, [refresh]);

  /**
   * Export a bundle as ZIP
   */
  const exportBundle = useCallback(async (dirName: string) => {
    try {
      const exportPath = await BundleManager.exportBundle(dirName);
      return exportPath;
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to export bundle'
      }));
      throw error;
    }
  }, []);

  /**
   * Get bundle statistics
   */
  const getBundleStats = useCallback(async (dirName: string) => {
    try {
      return await BundleManager.getBundleStats(dirName);
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to get bundle stats'
      }));
      throw error;
    }
  }, []);

  /**
   * Auto-refresh on mount
   */
  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    ...state,
    refresh,
    setActive,
    deleteBundle,
    duplicateBundle,
    exportBundle,
    getBundleStats
  };
}

export default useBundleManager;