import { useState, useEffect, useCallback } from 'react';
import BundleService, { type PlayerBundleInfo } from '../services/BundleService';

interface BundlesState {
  bundles: PlayerBundleInfo[];
  activeBundleDirName: string | null;
  loading: boolean;
  error: string | null;
}

export const useBundles = () => {
  const [state, setState] = useState<BundlesState>({
    bundles: [],
    activeBundleDirName: null,
    loading: true,
    error: null,
  });

  const bundleService = BundleService.getInstance();

  // Load bundles from content directory
  const loadBundles = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const [bundles, activeBundle] = await Promise.all([
        bundleService.listPlayerBundles(),
        bundleService.getActiveBundle()
      ]);

      setState(prev => ({
        ...prev,
        bundles,
        activeBundleDirName: activeBundle?.folderName || null,
        loading: false,
        error: null,
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: `Failed to load bundles: ${error}`,
      }));
    }
  }, [bundleService]);

  // Select a bundle and make it active
  const selectBundle = useCallback(async (dirName: string): Promise<void> => {
    try {
      await bundleService.setActiveBundle(dirName);
      
      // Update state to reflect the change
      setState(prev => ({
        ...prev,
        activeBundleDirName: dirName,
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: `Failed to select bundle: ${error}`,
      }));
      throw error;
    }
  }, [bundleService]);

  // Get the currently active bundle info
  const getActiveBundle = useCallback((): PlayerBundleInfo | null => {
    if (!state.activeBundleDirName) return null;
    return state.bundles.find(bundle => bundle.dirName === state.activeBundleDirName) || null;
  }, [state.bundles, state.activeBundleDirName]);

  // Get bundle display name (from manifest or dirName fallback)
  const getBundleDisplayName = useCallback((bundle: PlayerBundleInfo): string => {
    if (bundle.manifest?.name) {
      return bundle.manifest.name;
    }
    // Clean up dirName for display
    return bundle.dirName.replace(/_\d{4}-\d{2}-\d{2}T.*$/, ''); // Remove timestamp suffix
  }, []);

  // Get bundle description
  const getBundleDescription = useCallback((bundle: PlayerBundleInfo): string => {
    return bundle.manifest?.description || 'No description available';
  }, []);

  // Get bundle author
  const getBundleAuthor = useCallback((bundle: PlayerBundleInfo): string => {
    return bundle.manifest?.author || 'Unknown';
  }, []);

  // Get bundle version
  const getBundleVersion = useCallback((bundle: PlayerBundleInfo): string => {
    return bundle.manifest?.version || 'Unknown';
  }, []);

  // Refresh bundles
  const refreshBundles = useCallback(() => {
    loadBundles();
  }, [loadBundles]);

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // Load bundles on mount
  useEffect(() => {
    loadBundles();
  }, [loadBundles]);

  return {
    bundles: state.bundles,
    activeBundleDirName: state.activeBundleDirName,
    loading: state.loading,
    error: state.error,
    selectBundle,
    getActiveBundle,
    getBundleDisplayName,
    getBundleDescription,
    getBundleAuthor,
    getBundleVersion,
    refreshBundles,
    clearError,
  };
};

export default useBundles;