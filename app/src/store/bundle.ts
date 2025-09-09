import { create } from 'zustand';

export type BundleStatus = 'idle' | 'loading' | 'ready' | 'error';

interface BundleState {
  activeDirName: string | null;
  lastLoadedAt?: string;
  status: BundleStatus;
  error?: string;
  
  // Actions
  setActive: (dirName: string | null) => void;
  setStatus: (status: BundleStatus) => void;
  setError: (error: string | undefined) => void;
  setLastLoaded: (timestamp?: string) => void;
  
  // Convenience actions
  setLoading: () => void;
  setReady: () => void;
  setErrorWithMessage: (error: string) => void;
  reset: () => void;
}

export const useBundle = create<BundleState>((set, get) => ({
  activeDirName: null,
  lastLoadedAt: undefined,
  status: 'idle',
  error: undefined,

  // Core actions
  setActive: (dirName: string | null) => {
    set({ activeDirName: dirName });
  },

  setStatus: (status: BundleStatus) => {
    set({ status });
  },

  setError: (error: string | undefined) => {
    set({ error });
  },

  setLastLoaded: (timestamp?: string) => {
    set({ lastLoadedAt: timestamp || new Date().toISOString() });
  },

  // Convenience actions
  setLoading: () => {
    set({ status: 'loading', error: undefined });
  },

  setReady: () => {
    set({ 
      status: 'ready', 
      error: undefined,
      lastLoadedAt: new Date().toISOString()
    });
  },

  setErrorWithMessage: (error: string) => {
    set({ status: 'error', error });
  },

  reset: () => {
    set({
      activeDirName: null,
      lastLoadedAt: undefined,
      status: 'idle',
      error: undefined
    });
  },
}));