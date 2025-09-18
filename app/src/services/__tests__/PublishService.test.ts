import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PublishService } from '../PublishService';
import type { BundleCreateOptions, BundleCreateResult } from '../PublishService';
import { mockInvoke } from '../../test/setup';

// Mock the database
const mockDb = {
  arcs: { toArray: vi.fn() },
  storylets: { toArray: vi.fn() },
  clues: { toArray: vi.fn() },
  minigames: { toArray: vi.fn() }
};

vi.mock('../../db/dexie', () => ({
  db: mockDb
}));

// Mock validation
vi.mock('../../content-schema/validation', () => ({
  validateBundlePayload: vi.fn().mockReturnValue({ ok: true, errors: [] })
}));

// Mock BundleService
vi.mock('../BundleService', () => ({
  prepareBundleDirs: vi.fn(),
  writeJsonToFile: vi.fn(),
  finalizeBundle: vi.fn(),
  setActiveBundle: vi.fn()
}));

// Mock BundleBuilder
vi.mock('../BundleBuilder', () => ({
  BundleBuilder: vi.fn().mockImplementation(() => ({
    buildBundleFiles: vi.fn().mockResolvedValue({
      files: {
        'arcs.json': '[]',
        'storylets.json': '[]',
        'clues.json': '[]',
        'minigames.json': '[]',
        'manifest.json': '{"id":"test","name":"Test","version":"1.0.0","engineVersion":"1.0.0","schemaVersion":"1.0.0","createdAt":"2023-01-01T00:00:00.000Z","files":["arcs.json","storylets.json","clues.json","minigames.json"]}',
        'checksums.json': '{}'
      },
      manifest: {
        id: 'test',
        name: 'Test',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '1.0.0',
        createdAt: '2023-01-01T00:00:00.000Z',
        files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
      },
      stats: {
        arcs: 0,
        storylets: 0,
        clues: 0,
        minigames: 0,
        totalChoices: 0,
        totalFiles: 6,
        totalSize: 100
      }
    })
  }))
}));

import { prepareBundleDirs, writeJsonToFile, finalizeBundle, setActiveBundle } from '../BundleService';
import { validateBundlePayload } from '../../content-schema/validation';

describe('PublishService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Reset database mocks
    mockDb.arcs.toArray.mockResolvedValue([]);
    mockDb.storylets.toArray.mockResolvedValue([]);
    mockDb.clues.toArray.mockResolvedValue([]);
    mockDb.minigames.toArray.mockResolvedValue([]);
    
    // Reset service mocks
    (prepareBundleDirs as any).mockResolvedValue({
      temp_dir: '/mock/temp',
      final_dir: '/mock/final',
      bundle_dir_name: 'test-bundle'
    });
    (writeJsonToFile as any).mockResolvedValue(undefined);
    (finalizeBundle as any).mockResolvedValue(undefined);
    (setActiveBundle as any).mockResolvedValue(undefined);
    (validateBundlePayload as any).mockReturnValue({ ok: true, errors: [] });
    
    mockInvoke.mockResolvedValue(undefined);
    window.__TAURI__ = true;
  });

  describe('createBundle', () => {
    const validOptions: BundleCreateOptions = {
      bundleId: 'test-bundle',
      name: 'Test Bundle',
      version: '1.0.0',
      author: 'Test Author',
      description: 'A test bundle',
      dryRun: false
    };

    it('should create bundle successfully with valid options', async () => {
      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(true);
      expect(result.bundleId).toBe('test-bundle');
      expect(result.errors).toEqual([]);
      expect(result.bundleDir).toBe('/mock/final');
    });

    it('should perform dry run without creating files', async () => {
      const dryRunOptions = { ...validOptions, dryRun: true };
      
      const result = await PublishService.createBundle(dryRunOptions);

      expect(result.success).toBe(true);
      expect(result.bundleId).toBe('test-bundle');
      expect(result.warnings).toContainEqual({
        category: 'Validation',
        message: 'Dry run - no files were created'
      });
      
      // Should not call file operations
      expect(prepareBundleDirs).not.toHaveBeenCalled();
      expect(writeJsonToFile).not.toHaveBeenCalled();
      expect(finalizeBundle).not.toHaveBeenCalled();
    });

    it('should handle validation errors gracefully', async () => {
      (validateBundlePayload as any).mockReturnValue({
        ok: false,
        errors: ['Arc arc-1 missing entry storylet']
      });

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Content Validation',
        items: ['Arc arc-1 missing entry storylet']
      });
    });

    it('should handle empty content gracefully', async () => {
      // All database queries return empty arrays (already mocked)
      
      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(true);
      expect(result.warnings).toContainEqual({
        category: 'Content',
        message: 'Bundle contains no arcs'
      });
      expect(result.warnings).toContainEqual({
        category: 'Content', 
        message: 'Bundle contains no storylets'
      });
    });

    it('should handle database collection errors', async () => {
      mockDb.arcs.toArray.mockRejectedValue(new Error('Database error'));

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Database',
        items: ['Failed to collect content: Database error']
      });
    });

    it('should handle bundle preparation errors', async () => {
      (prepareBundleDirs as any).mockRejectedValue(new Error('Failed to prepare directories'));

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'File System',
        items: ['Failed to prepare bundle directories: Failed to prepare directories']
      });
    });

    it('should handle file write errors', async () => {
      (writeJsonToFile as any).mockRejectedValue(new Error('Permission denied'));

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'File System',
        items: ['Failed to write bundle files: Permission denied']
      });
    });

    it('should handle bundle finalization errors', async () => {
      (finalizeBundle as any).mockRejectedValue(new Error('Target exists'));

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'File System',
        items: ['Failed to finalize bundle: Target exists']
      });
    });

    it('should handle set active bundle errors', async () => {
      (setActiveBundle as any).mockRejectedValue(new Error('Failed to set active'));

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Bundle Management',
        items: ['Failed to set active bundle: Failed to set active']
      });
    });

    it('should validate required fields', async () => {
      const invalidOptions = {
        bundleId: '', // Empty bundle ID
        name: 'Test Bundle',
        version: '1.0.0'
      } as BundleCreateOptions;

      const result = await PublishService.createBundle(invalidOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Validation',
        items: ['Bundle ID is required']
      });
    });

    it('should validate bundle ID format', async () => {
      const invalidOptions = {
        ...validOptions,
        bundleId: 'invalid bundle id!' // Invalid characters
      };

      const result = await PublishService.createBundle(invalidOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Validation',
        items: ['Bundle ID must only contain letters, numbers, hyphens, and underscores']
      });
    });

    it('should validate version format', async () => {
      const invalidOptions = {
        ...validOptions,
        version: 'not-a-version'
      };

      const result = await PublishService.createBundle(invalidOptions);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual({
        category: 'Validation',
        items: ['Version must follow semver format (e.g., 1.0.0)']
      });
    });

    it('should handle web environment gracefully', async () => {
      window.__TAURI__ = false;

      const result = await PublishService.createBundle(validOptions);

      expect(result.success).toBe(true);
      expect(result.warnings).toContainEqual({
        category: 'Platform',
        message: 'Running in web mode - bundle created but not written to disk'
      });
    });
  });

  describe('error handling utilities', () => {
    it('should convert Error objects to strings', () => {
      const error = new Error('Test error');
      expect(PublishService.toMessage(error)).toBe('Test error');
    });

    it('should handle string errors', () => {
      expect(PublishService.toMessage('String error')).toBe('String error');
    });

    it('should handle unknown error types', () => {
      const unknownError = { custom: 'error', code: 123 };
      expect(PublishService.toMessage(unknownError)).toBe('{"custom":"error","code":123}');
    });

    it('should handle null/undefined errors', () => {
      expect(PublishService.toMessage(null)).toBe('null');
      expect(PublishService.toMessage(undefined)).toBe('undefined');
    });

    it('should handle circular references in error objects', () => {
      const circularError: any = { message: 'test' };
      circularError.self = circularError;
      
      expect(PublishService.toMessage(circularError)).toBe('[object Object]');
    });
  });
});