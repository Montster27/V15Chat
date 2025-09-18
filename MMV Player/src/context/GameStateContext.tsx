import React, { createContext, useContext, PropsWithChildren } from 'react';
import { useGameState as createGameState } from '../hooks/useGameState';

// Context holding the shared game state store for the entire app
export const GameStateContext = createContext<ReturnType<typeof createGameState> | null>(null);

export const GameStateProvider: React.FC<PropsWithChildren> = ({ children }) => {
  // Create a single store instance and provide it to all consumers
  const store = createGameState();
  return <GameStateContext.Provider value={store}>{children}</GameStateContext.Provider>;
};

// Consumer hook
export const useGameState = () => {
  const ctx = useContext(GameStateContext);
  if (!ctx) throw new Error('useGameState must be used within GameStateProvider');
  return ctx;
};
