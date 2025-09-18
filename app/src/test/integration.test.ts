import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PublishService } from '../services/PublishService';
import { BundleBuilder } from '../services/BundleBuilder';
import { prepareBundleDirs, writeJsonToFile, finalizeBundle } from '../services/BundleService';
import { validateGameContent } from '../content-schema/validation';
import type { Arc, Storylet, Clue, MiniGame } from '../types';

// Mock external dependencies
vi.mock('../db/dexie', () => ({
  db: {
    arcs: { toArray: vi.fn() },
    storylets: { toArray: vi.fn() },
    clues: { toArray: vi.fn() },
    minigames: { toArray: vi.fn() }
  }
}));

vi.mock('../services/BundleService', () => ({
  prepareBundleDirs: vi.fn(),
  writeJsonToFile: vi.fn(),
  finalizeBundle: vi.fn()
}));

vi.mock('../content-schema/validation', () => ({
  validateGameContent: vi.fn()
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn()
}));

import { db } from '../db/dexie';
import { invoke } from '@tauri-apps/api/core';

// Test content
const mockArcs: Arc[] = [{
  id: 'test-arc',
  name: 'Integration Test Arc',
  description: 'Arc for integration testing',
  version: '1.0.0',
  entryStoryletId: 'start-storylet',
  exitStoryletIds: ['end-storylet'],
  createdAt: Date.now(),
  updatedAt: Date.now()
}];

const mockStorylets: Storylet[] = [
  {
    id: 'start-storylet',
    arcId: 'test-arc',
    title: 'Start',
    text: 'Beginning of integration test',
    start: true,
    choices: [{
      id: 'choice-1',
      text: 'Continue',
      kind: 'Link',
      toId: 'end-storylet'
    }]
  },
  {
    id: 'end-storylet',
    arcId: 'test-arc',
    title: 'End',
    text: 'End of integration test',
    end: true,
    choices: []
  }
];

const mockClues: Clue[] = [{
  id: 'test-clue',
  title: 'Test Clue',
  writeup: 'A clue for integration testing',
  keywords: ['test', 'integration']
}];

const mockMinigames: MiniGame[] = [{
  id: 'test-minigame',
  name: 'Test Minigame',
  template: 'memory-tile-flip',
  params: { difficulty: 'easy' }
}];

describe('Integration Tests - Full Bundle Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup database mocks
    (db.arcs.toArray as any).mockResolvedValue(mockArcs);
    (db.storylets.toArray as any).mockResolvedValue(mockStorylets);
    (db.clues.toArray as any).mockResolvedValue(mockClues);
    (db.minigames.toArray as any).mockResolvedValue(mockMinigames);
    
    // Setup service mocks
    (prepareBundleDirs as any).mockResolvedValue({
      temp_dir: '/mock/temp/integration-test',
      final_dir: '/mock/final/integration-test',
      bundle_dir_name: 'integration-test'
    });
    (writeJsonToFile as any).mockResolvedValue(undefined);
    (finalizeBundle as any).mockResolvedValue(undefined);
    (validateGameContent as any).mockResolvedValue({ valid: true, errors: [] });
    (invoke as any).mockResolvedValue(undefined);
    
    window.__TAURI__ = true;
  });

  describe('End-to-End Bundle Creation', () => {
    it('should create bundle through complete workflow', async () => {
      const result = await PublishService.createBundle({
        bundleId: 'integration-test-bundle',
        name: 'Integration Test Bundle',
        version: '2.1.0',
        author: 'Test Suite',
        description: 'Full workflow integration test',
        dryRun: false
      });

      // Verify success
      expect(result.success).toBe(true);
      expect(result.bundleId).toBe('integration-test-bundle');
      expect(result.errors).toEqual([]);

      // Verify workflow steps were called
      expect(db.arcs.toArray).toHaveBeenCalled();
      expect(db.storylets.toArray).toHaveBeenCalled();
      expect(db.clues.toArray).toHaveBeenCalled();
      expect(db.minigames.toArray).toHaveBeenCalled();
      expect(validateGameContent).toHaveBeenCalled();
      expect(prepareBundleDirs).toHaveBeenCalledWith('integration-test-bundle');
      expect(finalizeBundle).toHaveBeenCalled();
      expect(invoke).toHaveBeenCalledWith('set_active_bundle', {
        bundle_dir_name: 'integration-test'
      });

      // Verify file writes (should be called for each content type + manifest + checksums)
      expect(writeJsonToFile).toHaveBeenCalledTimes(6);
      
      // Verify specific file writes
      const writeJsonCalls = (writeJsonToFile as any).mock.calls;
      const fileNames = writeJsonCalls.map((call: any) => call[0].split('/').pop());
      expect(fileNames).toContain('arcs.json');
      expect(fileNames).toContain('storylets.json');
      expect(fileNames).toContain('clues.json');
      expect(fileNames).toContain('minigames.json');
      expect(fileNames).toContain('manifest.json');
      expect(fileNames).toContain('checksums.json');
    });

    it('should handle validation errors in workflow', async () => {
      // Mock validation failure
      (validateGameContent as any).mockResolvedValue({
        valid: false,
        errors: [
          {
            category: 'Broken References',
            items: ['Storylet start-storylet references non-existent arc']
          }
        ]
      });

      const result = await PublishService.createBundle({
        bundleId: 'failing-test-bundle',
        name: 'Failing Test Bundle',
        version: '1.0.0',
        dryRun: false
      });

      // Should fail due to validation errors
      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Broken References',
        items: ['Storylet start-storylet references non-existent arc']
      });

      // Should not proceed to file operations
      expect(prepareBundleDirs).not.toHaveBeenCalled();
      expect(writeJsonToFile).not.toHaveBeenCalled();
    });

    it('should handle database collection errors', async () => {
      // Mock database error
      (db.arcs.toArray as any).mockRejectedValue(new Error('Database connection failed'));

      const result = await PublishService.createBundle({
        bundleId: 'db-error-bundle',
        name: 'Database Error Bundle',
        version: '1.0.0',
        dryRun: false
      });

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Database',
        items: ['Failed to collect content: Database connection failed']
      });
    });

    it('should handle filesystem errors during bundle creation', async () => {
      // Mock filesystem error
      (prepareBundleDirs as any).mockRejectedValue(new Error('Permission denied'));

      const result = await PublishService.createBundle({
        bundleId: 'fs-error-bundle',
        name: 'Filesystem Error Bundle', 
        version: '1.0.0',
        dryRun: false
      });

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'File System',
        items: ['Failed to prepare bundle directories: Permission denied']
      });
    });

    it('should rollback gracefully on finalization failure', async () => {
      // Mock finalization failure
      (finalizeBundle as any).mockRejectedValue(new Error('Target directory exists'));

      const result = await PublishService.createBundle({
        bundleId: 'finalization-error-bundle',
        name: 'Finalization Error Bundle',
        version: '1.0.0', 
        dryRun: false
      });

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'File System',
        items: ['Failed to finalize bundle: Target directory exists']
      });

      // Temp files should have been written but finalization failed
      expect(writeJsonToFile).toHaveBeenCalled();
    });

    it('should handle set active bundle failure', async () => {
      // Mock set active failure
      (invoke as any).mockRejectedValue(new Error('Failed to update active bundle'));

      const result = await PublishService.createBundle({
        bundleId: 'set-active-error-bundle',
        name: 'Set Active Error Bundle',
        version: '1.0.0',
        dryRun: false
      });

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Bundle Management', 
        items: ['Failed to set active bundle: Failed to update active bundle']
      });

      // Bundle should have been created but not activated
      expect(prepareBundleDirs).toHaveBeenCalled();
      expect(writeJsonToFile).toHaveBeenCalled();
      expect(finalizeBundle).toHaveBeenCalled();
    });
  });

  describe('Dry Run Integration', () => {
    it('should perform complete validation without file operations', async () => {
      const result = await PublishService.createBundle({
        bundleId: 'dry-run-test',
        name: 'Dry Run Test',
        version: '1.0.0',
        dryRun: true
      });

      expect(result.success).toBe(true);
      expect(result.warnings).toContainEqual({
        category: 'Validation',
        message: 'Dry run - no files were created'
      });

      // Should collect and validate content
      expect(db.arcs.toArray).toHaveBeenCalled();
      expect(validateGameContent).toHaveBeenCalled();

      // Should NOT perform file operations
      expect(prepareBundleDirs).not.toHaveBeenCalled();
      expect(writeJsonToFile).not.toHaveBeenCalled();
      expect(finalizeBundle).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
    });
  });

  describe('Bundle Builder Integration', () => {
    it('should create consistent bundle output', async () => {
      const builder = new BundleBuilder();
      const bundleInfo = {
        bundleId: 'consistency-test',
        name: 'Consistency Test',
        version: '1.0.0',
        author: 'Test Suite',
        description: 'Testing bundle consistency'
      };

      const content = {
        arcs: mockArcs,
        storylets: mockStorylets,
        clues: mockClues,
        minigames: mockMinigames
      };

      // Build bundle twice
      const bundle1 = await builder.buildBundle(bundleInfo, content);
      const bundle2 = await builder.buildBundle(bundleInfo, content);

      // Content files should be identical
      expect(bundle1.files['arcs.json']).toBe(bundle2.files['arcs.json']);
      expect(bundle1.files['storylets.json']).toBe(bundle2.files['storylets.json']);
      expect(bundle1.files['clues.json']).toBe(bundle2.files['clues.json']);
      expect(bundle1.files['minigames.json']).toBe(bundle2.files['minigames.json']);

      // Verify sorted output
      const arcs = JSON.parse(bundle1.files['arcs.json']);
      const storylets = JSON.parse(bundle1.files['storylets.json']);
      
      expect(arcs).toEqual(mockArcs.slice().sort((a, b) => a.id.localeCompare(b.id)));
      expect(storylets).toEqual(mockStorylets.slice().sort((a, b) => a.id.localeCompare(b.id)));
    });

    it('should generate valid checksums for all files', async () => {
      const builder = new BundleBuilder();
      const bundle = await builder.buildBundle({
        bundleId: 'checksum-test',
        name: 'Checksum Test',
        version: '1.0.0'
      }, {
        arcs: mockArcs,
        storylets: mockStorylets,
        clues: mockClues,
        minigames: mockMinigames
      });

      const checksums = JSON.parse(bundle.files['checksums.json']);

      // Should have checksums for all content files + manifest
      expect(checksums).toHaveProperty('arcs.json');
      expect(checksums).toHaveProperty('storylets.json');
      expect(checksums).toHaveProperty('clues.json');
      expect(checksums).toHaveProperty('minigames.json');
      expect(checksums).toHaveProperty('manifest.json');

      // Each checksum should be a valid SHA-256 hash (64 hex chars with sha256- prefix)
      Object.values(checksums).forEach((hash: any) => {
        expect(hash).toMatch(/^sha256-[a-f0-9]{64}$/i);
      });
    });
  });
});