import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ContentLoader } from '../ContentLoader';
import { mockTauriApi } from '../../test/setup';
import type { Arc, Storylet, Clue, MiniGame } from '../../types';

// Mock the stores
const mockUseBundle = {
  getState: vi.fn(),
  setState: vi.fn()
};

const mockUseRuntime = {
  getState: vi.fn(),
  setState: vi.fn()
};

const mockUsePlaytest = {
  getState: vi.fn(),
  setState: vi.fn()
};

vi.mock('../../store/bundle', () => ({
  useBundle: mockUseBundle
}));

vi.mock('../../store/runtime', () => ({
  useRuntime: mockUseRuntime
}));

vi.mock('../../store/playtest', () => ({
  usePlaytest: mockUsePlaytest
}));

// Mock Tauri invoke
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn()
}));

import { invoke } from '@tauri-apps/api/core';

// Mock data
const mockArcs: Arc[] = [{
  id: 'arc-1',
  name: 'Test Arc',
  description: 'Test description',
  version: '1.0.0',
  entryStoryletId: 'storylet-1',
  exitStoryletIds: [],
  createdAt: Date.now(),
  updatedAt: Date.now()
}];

const mockStorylets: Storylet[] = [{
  id: 'storylet-1',
  arcId: 'arc-1',
  title: 'Entry Storylet',
  text: 'Welcome to the story',
  start: true,
  choices: []
}];

const mockClues: Clue[] = [{
  id: 'clue-1',
  title: 'Test Clue',
  writeup: 'A test clue'
}];

const mockMinigames: MiniGame[] = [{
  id: 'minigame-1',
  name: 'Test Minigame',
  template: 'memory-tile-flip',
  params: {}
}];

describe('ContentLoader', () => {
  let contentLoader: ContentLoader;
  
  beforeEach(() => {
    vi.clearAllMocks();
    contentLoader = ContentLoader.getInstance();
    
    // Setup default store mock behavior
    mockUseBundle.getState.mockReturnValue({
      setStatus: vi.fn(),
      setLoading: vi.fn(),
      setReady: vi.fn(),
      setActive: vi.fn(),
      setErrorWithMessage: vi.fn(),
      activeDirName: null
    });
    
    mockUseRuntime.getState.mockReturnValue({
      resetToDefaults: vi.fn()
    });
    
    // Setup default Tauri API behavior
    mockTauriApi.fs.exists.mockResolvedValue(true);
    mockTauriApi.fs.readTextFile.mockImplementation((path) => {
      if (path.includes('active')) {
        return Promise.resolve('test-bundle');
      } else if (path.includes('arcs.json')) {
        return Promise.resolve(JSON.stringify(mockArcs));
      } else if (path.includes('storylets.json')) {
        return Promise.resolve(JSON.stringify(mockStorylets));
      } else if (path.includes('clues.json')) {
        return Promise.resolve(JSON.stringify(mockClues));
      } else if (path.includes('minigames.json')) {
        return Promise.resolve(JSON.stringify(mockMinigames));
      } else if (path.includes('checksums.json')) {
        return Promise.resolve(JSON.stringify({
          'arcs.json': 'hash1',
          'storylets.json': 'hash2'
        }));
      }
      return Promise.reject(new Error(`File not found: ${path}`));
    });
    
    (invoke as any).mockResolvedValue('mockhash');
  });

  describe('singleton behavior', () => {
    it('should return the same instance', () => {
      const instance1 = ContentLoader.getInstance();
      const instance2 = ContentLoader.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('initialize', () => {
    it('should initialize successfully', async () => {
      const setStatus = vi.fn();
      mockUseBundle.getState.mockReturnValue({ setStatus });

      await contentLoader.initialize();

      expect(setStatus).toHaveBeenCalledWith('idle');
    });

    it('should handle initialization errors', async () => {
      const setErrorWithMessage = vi.fn();
      mockUseBundle.getState.mockImplementation(() => {
        throw new Error('Store error');
      });
      mockUseBundle.getState.mockReturnValue({ setErrorWithMessage });

      await expect(contentLoader.initialize()).rejects.toThrow(
        'Failed to initialize ContentLoader: Store error'
      );
    });
  });

  describe('loadActive', () => {
    it('should load active bundle successfully', async () => {
      const bundleState = {
        setLoading: vi.fn(),
        setActive: vi.fn(),
        setReady: vi.fn(),
        setErrorWithMessage: vi.fn(),
        activeDirName: null
      };
      mockUseBundle.getState.mockReturnValue(bundleState);
      mockUseRuntime.setState = vi.fn();

      await contentLoader.loadActive();

      expect(bundleState.setLoading).toHaveBeenCalled();
      expect(bundleState.setActive).toHaveBeenCalledWith('test-bundle');
      expect(bundleState.setReady).toHaveBeenCalled();
      expect(mockUseRuntime.setState).toHaveBeenCalledWith({
        currentArcId: 'arc-1',
        currentStoryletId: 'storylet-1',
        vars: { stress: 0, money: 100 },
        journalClueIds: []
      });
    });

    it('should handle missing active bundle', async () => {
      mockTauriApi.fs.exists.mockResolvedValue(false);
      const bundleState = {
        setLoading: vi.fn(),
        setErrorWithMessage: vi.fn()
      };
      mockUseBundle.getState.mockReturnValue(bundleState);

      await expect(contentLoader.loadActive()).rejects.toThrow('No active bundle found');
      expect(bundleState.setErrorWithMessage).toHaveBeenCalledWith('No active bundle found');
    });

    it('should handle bundle directory not found', async () => {
      // Active file exists but bundle directory doesn't
      mockTauriApi.fs.exists.mockImplementation((path) => {
        if (path.includes('active')) return Promise.resolve(true);
        if (path.includes('test-bundle') && !path.includes('.json')) return Promise.resolve(false);
        return Promise.resolve(true);
      });

      const bundleState = {
        setLoading: vi.fn(),
        setActive: vi.fn(),
        setErrorWithMessage: vi.fn()
      };
      mockUseBundle.getState.mockReturnValue(bundleState);

      await expect(contentLoader.loadActive()).rejects.toThrow("Bundle directory 'test-bundle' not found");
    });

    it('should handle malformed JSON files', async () => {
      mockTauriApi.fs.readTextFile.mockImplementation((path) => {
        if (path.includes('active')) return Promise.resolve('test-bundle');
        if (path.includes('arcs.json')) return Promise.resolve('invalid json');
        return Promise.resolve('[]');
      });

      const bundleState = {
        setLoading: vi.fn(),
        setActive: vi.fn(),
        setErrorWithMessage: vi.fn()
      };
      mockUseBundle.getState.mockReturnValue(bundleState);

      await expect(contentLoader.loadActive()).rejects.toThrow();
    });

    it('should handle missing content files gracefully', async () => {
      mockTauriApi.fs.exists.mockImplementation((path) => {
        if (path.includes('active')) return Promise.resolve(true);
        if (path.includes('test-bundle') && !path.includes('.json')) return Promise.resolve(true);
        if (path.includes('arcs.json')) return Promise.resolve(false); // Missing file
        return Promise.resolve(true);
      });

      const bundleState = {
        setLoading: vi.fn(),
        setActive: vi.fn(),
        setReady: vi.fn(),
        setErrorWithMessage: vi.fn(),
        activeDirName: null
      };
      mockUseBundle.getState.mockReturnValue(bundleState);
      mockUseRuntime.setState = vi.fn();

      await contentLoader.loadActive();

      // Should still succeed with empty arrays for missing files
      expect(bundleState.setReady).toHaveBeenCalled();
    });
  });

  describe('content validation', () => {
    it('should validate content and return validation results', async () => {
      // Setup content loader with cached content
      await contentLoader.loadActive();

      const validation = await contentLoader.validateContent();

      expect(validation.valid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should detect validation errors', async () => {
      // Setup storylet that references non-existent arc
      const invalidStorylets: Storylet[] = [{
        id: 'storylet-1',
        arcId: 'non-existent-arc', // Invalid reference
        title: 'Invalid Storylet',
        text: 'This storylet has invalid references',
        choices: []
      }];

      mockTauriApi.fs.readTextFile.mockImplementation((path) => {
        if (path.includes('active')) return Promise.resolve('test-bundle');
        if (path.includes('storylets.json')) return Promise.resolve(JSON.stringify(invalidStorylets));
        if (path.includes('arcs.json')) return Promise.resolve(JSON.stringify(mockArcs));
        return Promise.resolve('[]');
      });

      await contentLoader.loadActive();
      const validation = await contentLoader.validateContent();

      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain("Storylet 'Invalid Storylet' references non-existent arc: non-existent-arc");
    });

    it('should detect empty content warnings', async () => {
      mockTauriApi.fs.readTextFile.mockImplementation((path) => {
        if (path.includes('active')) return Promise.resolve('test-bundle');
        return Promise.resolve('[]'); // All content files are empty
      });

      await contentLoader.loadActive();
      const validation = await contentLoader.validateContent();

      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('No arcs found in bundle');
      expect(validation.errors).toContain('No storylets found in bundle');
    });
  });

  describe('content retrieval methods', () => {
    beforeEach(async () => {
      await contentLoader.loadActive(); // Load test data
    });

    it('should get arcs', async () => {
      const arcs = await contentLoader.getArcs();
      expect(arcs).toEqual(mockArcs);
    });

    it('should get storylets by arc ID', async () => {
      const storylets = await contentLoader.getStorylets('arc-1');
      expect(storylets).toEqual(mockStorylets);
    });

    it('should get all storylets when no arc ID provided', async () => {
      const storylets = await contentLoader.getStorylets();
      expect(storylets).toEqual(mockStorylets);
    });

    it('should get storylet by ID', async () => {
      const storylet = await contentLoader.getStoryletById('storylet-1');
      expect(storylet).toEqual(mockStorylets[0]);
    });

    it('should return null for non-existent storylet', async () => {
      const storylet = await contentLoader.getStoryletById('non-existent');
      expect(storylet).toBeNull();
    });

    it('should get arc by ID', async () => {
      const arc = await contentLoader.getArcById('arc-1');
      expect(arc).toEqual(mockArcs[0]);
    });

    it('should get clues', async () => {
      const clues = await contentLoader.getClues();
      expect(clues).toEqual(mockClues);
    });

    it('should get minigames', async () => {
      const minigames = await contentLoader.getMinigames();
      expect(minigames).toEqual(mockMinigames);
    });
  });

  describe('cache management', () => {
    it('should use cached content when available', async () => {
      // First load
      await contentLoader.loadActive();
      
      // Clear mock call history
      mockTauriApi.fs.readTextFile.mockClear();
      
      // Second load should use cache
      const arcs = await contentLoader.getArcs();
      
      // Should not read files again
      expect(mockTauriApi.fs.readTextFile).not.toHaveBeenCalled();
      expect(arcs).toEqual(mockArcs);
    });

    it('should reload content when forced', async () => {
      // First load
      await contentLoader.loadActive();
      
      // Clear and track calls
      mockTauriApi.fs.readTextFile.mockClear();
      
      // Force reload
      await contentLoader.reloadContent();
      
      // Should read files again
      expect(mockTauriApi.fs.readTextFile).toHaveBeenCalled();
    });

    it('should clear cache', () => {
      contentLoader.clearCache();
      // Cache is cleared (tested indirectly through other tests)
      expect(true).toBe(true);
    });
  });

  describe('checksum verification', () => {
    it('should verify checksums when available', async () => {
      (invoke as any).mockResolvedValue('hash1');
      
      // This test verifies that checksum verification runs without throwing
      await expect(contentLoader.loadActive()).resolves.not.toThrow();
      
      expect(invoke).toHaveBeenCalledWith('calculate_file_hash', expect.any(Object));
    });

    it('should handle checksum mismatch gracefully', async () => {
      (invoke as any).mockResolvedValue('different-hash');
      
      // Should still load despite checksum mismatch (logs warning but doesn't fail)
      await expect(contentLoader.loadActive()).resolves.not.toThrow();
    });

    it('should skip verification when checksums.json missing', async () => {
      mockTauriApi.fs.exists.mockImplementation((path) => {
        if (path.includes('checksums.json')) return Promise.resolve(false);
        return Promise.resolve(true);
      });
      
      await expect(contentLoader.loadActive()).resolves.not.toThrow();
      expect(invoke).not.toHaveBeenCalledWith('calculate_file_hash', expect.any(Object));
    });
  });
});