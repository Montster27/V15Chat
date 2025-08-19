import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface PlaytestState {
  isPanelExpanded: boolean;
  isAutoRefreshEnabled: boolean;
  lastPlaytestArcId?: string;
  playtestHistory: Array<{
    timestamp: number;
    storyletId: string;
    storyletTitle: string;
    choiceText?: string;
  }>;
  
  // Actions
  togglePanel: () => void;
  expandPanel: () => void;
  collapsePanel: () => void;
  toggleAutoRefresh: () => void;
  addToHistory: (storyletId: string, storyletTitle: string, choiceText?: string) => void;
  clearHistory: () => void;
  setLastPlaytestArc: (arcId: string) => void;
}

export const usePlaytest = create<PlaytestState>()(
  persist(
    (set, get) => ({
      isPanelExpanded: false,
      isAutoRefreshEnabled: true,
      lastPlaytestArcId: undefined,
      playtestHistory: [],

      togglePanel: () => set((state) => ({ 
        isPanelExpanded: !state.isPanelExpanded 
      })),

      expandPanel: () => set({ isPanelExpanded: true }),

      collapsePanel: () => set({ isPanelExpanded: false }),

      toggleAutoRefresh: () => set((state) => ({ 
        isAutoRefreshEnabled: !state.isAutoRefreshEnabled 
      })),

      addToHistory: (storyletId, storyletTitle, choiceText) => {
        const entry = {
          timestamp: Date.now(),
          storyletId,
          storyletTitle,
          choiceText
        };
        
        set((state) => ({
          playtestHistory: [entry, ...state.playtestHistory].slice(0, 50) // Keep last 50 entries
        }));
      },

      clearHistory: () => set({ playtestHistory: [] }),

      setLastPlaytestArc: (arcId) => set({ lastPlaytestArcId: arcId })
    }),
    {
      name: 'playtest-storage', // unique name for localStorage
      partialize: (state) => ({ 
        isPanelExpanded: state.isPanelExpanded,
        isAutoRefreshEnabled: state.isAutoRefreshEnabled,
        lastPlaytestArcId: state.lastPlaytestArcId
      })
    }
  )
);