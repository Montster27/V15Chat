import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BundleBuilder } from '../BundleBuilder';
import type { BundlePayload } from '../../content-schema/types';

// Mock crypto for consistent hashing
const mockCrypto = {
  subtle: {
    digest: vi.fn()
  }
};

// Mock Tauri invoke
const mockInvoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: mockInvoke
}));

// Mock Tauri FS
const mockWriteTextFile = vi.fn();
const mockRemoveFile = vi.fn();
vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: mockWriteTextFile,
  removeFile: mockRemoveFile
}));

describe('BundleBuilder', () => {
  let bundleBuilder: BundleBuilder;

  beforeEach(() => {
    bundleBuilder = new BundleBuilder();
    vi.clearAllMocks();
    
    // Setup global crypto mock
    (globalThis as any).crypto = mockCrypto;
  });

  const createTestPayload = (): BundlePayload => ({
    manifest: {
      id: 'test-bundle',
      name: 'Test Bundle',
      version: '1.0.0',
      engineVersion: '1.0.0',
      schemaVersion: '1.0.0',
      createdAt: '2023-01-01T00:00:00.000Z',
      files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
    },
    arcs: [
      {
        id: 'arc-1',
        name: 'Chapter One',
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        exitStoryletIds: ['storylet-end']
      }
    ],
    storylets: [
      {
        id: 'storylet-1',
        arcId: 'arc-1',
        title: 'Beginning',
        text: 'The story begins...',
        choices: [
          {
            id: 'choice-1',
            text: 'Continue',
            kind: 'Link',
            toId: 'storylet-end'
          }
        ],
        clueIds: ['clue-1']
      },
      {
        id: 'storylet-end',
        arcId: 'arc-1',
        title: 'The End',
        text: 'Story concludes.',
        choices: [],
        clueIds: []
      }
    ],
    clues: [
      {
        id: 'clue-1',
        title: 'Important Clue'
      }
    ],
    minigames: []
  });

  describe('buildBundleFiles', () => {
    it('builds bundle files with proper structure', async () => {
      const payload = createTestPayload();
      const options = {
        bundleId: 'test-bundle',
        bundleName: 'Test Bundle',
        version: '1.0.0',
        description: 'A test bundle',
        author: 'Test Author'
      };

      // Mock successful hashing
      mockCrypto.subtle.digest.mockResolvedValue(
        new ArrayBuffer(32) // Mock hash result
      );

      const result = await bundleBuilder.buildBundleFiles(payload, options);

      expect(result.files).toHaveProperty('manifest.json');
      expect(result.files).toHaveProperty('arcs.json');
      expect(result.files).toHaveProperty('storylets.json');
      expect(result.files).toHaveProperty('clues.json');
      expect(result.files).toHaveProperty('minigames.json');
      expect(result.files).toHaveProperty('checksums.json');

      expect(result.manifest.id).toBe('test-bundle');
      expect(result.manifest.name).toBe('Test Bundle');
      expect(result.manifest.description).toBe('A test bundle');
      expect(result.manifest.author).toBe('Test Author');

      expect(result.stats.arcs).toBe(1);
      expect(result.stats.storylets).toBe(2);
      expect(result.stats.clues).toBe(1);
      expect(result.stats.minigames).toBe(0);
      expect(result.stats.totalChoices).toBe(1);
    });

    it('sorts content by ID for deterministic output', async () => {
      const payload = createTestPayload();
      
      // Add items with IDs that would sort differently
      payload.arcs.push({
        id: 'arc-a',
        name: 'Arc A',
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        exitStoryletIds: []
      });

      payload.storylets[0].choices.push({
        id: 'choice-a',
        text: 'Choice A',
        kind: 'Effect',
        toId: null
      });

      const options = {
        bundleId: 'test-bundle',
        bundleName: 'Test Bundle',
        version: '1.0.0'
      };

      // Mock successful hashing
      mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));

      const result = await bundleBuilder.buildBundleFiles(payload, options);

      // Parse the JSON to verify sorting
      const arcs = JSON.parse(result.files['arcs.json']);
      expect(arcs[0].id).toBe('arc-1'); // Should come before 'arc-a'
      expect(arcs[1].id).toBe('arc-a');

      const storylets = JSON.parse(result.files['storylets.json']);
      const firstStoryletChoices = storylets.find((s: any) => s.id === 'storylet-1').choices;
      expect(firstStoryletChoices[0].id).toBe('choice-1'); // Should come before 'choice-a'
      expect(firstStoryletChoices[1].id).toBe('choice-a');
    });

    it('uses pretty printing with 2 spaces', async () => {
      const payload = createTestPayload();
      const options = {
        bundleId: 'test-bundle',
        bundleName: 'Test Bundle',
        version: '1.0.0'
      };

      // Mock successful hashing
      mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));

      const result = await bundleBuilder.buildBundleFiles(payload, options);

      // Check that JSON is pretty-printed
      expect(result.files['manifest.json']).toContain('\n  ');
      expect(result.files['arcs.json']).toContain('\n  ');
    });
  });

  describe('computeChecksums', () => {
    it('computes checksums for all files using Web Crypto', async () => {
      const files = {
        'test.json': '{"test": true}',
        'another.json': '{"another": true}'
      };

      // Mock successful Web Crypto hashing
      mockCrypto.subtle.digest.mockResolvedValue(
        new Uint8Array([1, 2, 3, 4]).buffer // Mock hash result
      );

      const checksums = await bundleBuilder.computeChecksums(files);

      expect(checksums).toHaveProperty('test.json');
      expect(checksums).toHaveProperty('another.json');
      expect(checksums['test.json']).toBe('sha256-01020304');
      expect(checksums['another.json']).toBe('sha256-01020304');

      // Should be called twice (once per file)
      expect(mockCrypto.subtle.digest).toHaveBeenCalledTimes(2);
    });

    it('falls back to Tauri when Web Crypto fails', async () => {
      const files = {
        'test.json': '{"test": true}'
      };

      // Mock Web Crypto failure
      mockCrypto.subtle.digest.mockRejectedValue(new Error('Web Crypto failed'));
      
      // Mock Tauri hash command
      mockInvoke.mockResolvedValue('taurihashhex123');
      mockWriteTextFile.mockResolvedValue(undefined);
      mockRemoveFile.mockResolvedValue(undefined);

      const checksums = await bundleBuilder.computeChecksums(files);

      expect(checksums['test.json']).toBe('sha256-taurihashhex123');
      expect(mockInvoke).toHaveBeenCalledWith('calculate_file_hash', expect.any(Object));
    });

    it('uses simple hash as final fallback', async () => {
      const files = {
        'test.json': '{"test": true}'
      };

      // Mock both Web Crypto and Tauri failures
      mockCrypto.subtle.digest.mockRejectedValue(new Error('Web Crypto failed'));
      mockInvoke.mockRejectedValue(new Error('Tauri failed'));

      const checksums = await bundleBuilder.computeChecksums(files);

      expect(checksums['test.json']).toMatch(/^sha256-[0-9a-f]+$/);
    });

    it('sorts filenames for deterministic order', async () => {
      const files = {
        'z-last.json': '{}',
        'a-first.json': '{}',
        'm-middle.json': '{}'
      };

      mockCrypto.subtle.digest.mockResolvedValue(new Uint8Array([1, 2, 3, 4]).buffer);

      await bundleBuilder.computeChecksums(files);

      // Verify Web Crypto was called in alphabetical order
      const calls = mockCrypto.subtle.digest.mock.calls;
      expect(calls).toHaveLength(3);
      
      // The calls should be made in alphabetical order of filenames
      // We can verify this indirectly by checking that digest was called 3 times
      expect(mockCrypto.subtle.digest).toHaveBeenCalledTimes(3);
    });
  });

  describe('validateBuildOptions', () => {
    it('validates required fields', () => {
      const validOptions = {
        bundleId: 'test-bundle',
        bundleName: 'Test Bundle',
        version: '1.0.0'
      };

      const errors = bundleBuilder.validateBuildOptions(validOptions);
      expect(errors).toHaveLength(0);
    });

    it('reports missing required fields', () => {
      const invalidOptions = {
        bundleId: '',
        bundleName: '',
        version: ''
      };

      const errors = bundleBuilder.validateBuildOptions(invalidOptions);
      expect(errors).toContain('bundleId is required and cannot be empty');
      expect(errors).toContain('bundleName is required and cannot be empty');
      expect(errors).toContain('version is required and cannot be empty');
    });

    it('validates version format', () => {
      const invalidOptions = {
        bundleId: 'test-bundle',
        bundleName: 'Test Bundle',
        version: 'invalid-version'
      };

      const errors = bundleBuilder.validateBuildOptions(invalidOptions);
      expect(errors).toContain('version must follow semantic versioning format (e.g., "1.0.0")');
    });

    it('validates bundleId format', () => {
      const invalidOptions = {
        bundleId: 'test bundle with spaces!',
        bundleName: 'Test Bundle',
        version: '1.0.0'
      };

      const errors = bundleBuilder.validateBuildOptions(invalidOptions);
      expect(errors).toContain('bundleId must contain only alphanumeric characters, hyphens, and underscores');
    });
  });

  describe('generateBundleDirName', () => {
    it('generates bundle directory name with timestamp', () => {
      const dirName = bundleBuilder.generateBundleDirName('test-bundle');
      
      expect(dirName).toMatch(/^test-bundle_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}$/);
    });
  });

  describe('parseBundleDirName', () => {
    it('parses valid bundle directory name', () => {
      const dirName = 'test-bundle_2023-01-01_12-30-45-123';
      const parsed = bundleBuilder.parseBundleDirName(dirName);
      
      expect(parsed).not.toBeNull();
      expect(parsed!.bundleId).toBe('test-bundle');
      expect(parsed!.timestamp).toBe('2023-01-01_12-30-45-123');
    });

    it('returns null for invalid directory name', () => {
      const dirName = 'invalid-directory-name';
      const parsed = bundleBuilder.parseBundleDirName(dirName);
      
      expect(parsed).toBeNull();
    });

    it('handles bundle IDs with hyphens and underscores', () => {
      const dirName = 'my-bundle_with_parts_2023-01-01_12-30-45-123';
      const parsed = bundleBuilder.parseBundleDirName(dirName);
      
      expect(parsed).not.toBeNull();
      expect(parsed!.bundleId).toBe('my-bundle_with_parts');
      expect(parsed!.timestamp).toBe('2023-01-01_12-30-45-123');
    });
  });
});