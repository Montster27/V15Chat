import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BundleBuilder } from '../BundleBuilder';
import type { Arc, Storylet, Clue, MiniGame } from '../../types';

// Mock data for testing
const mockArcs: Arc[] = [
  {
    id: 'arc-1',
    name: 'Test Arc',
    description: 'A test arc',
    version: '1.0.0',
    entryStoryletId: 'storylet-1',
    exitStoryletIds: ['storylet-2'],
    createdAt: 1234567890,
    updatedAt: 1234567890
  }
];

const mockStorylets: Storylet[] = [
  {
    id: 'storylet-1',
    arcId: 'arc-1',
    title: 'Test Storylet',
    text: 'This is a test storylet',
    start: true,
    choices: [
      {
        id: 'choice-1',
        text: 'Continue',
        kind: 'Link',
        toId: 'storylet-2'
      }
    ],
    clueIds: ['clue-1']
  },
  {
    id: 'storylet-2',
    arcId: 'arc-1',
    title: 'End Storylet',
    text: 'The end',
    end: true,
    choices: []
  }
];

const mockClues: Clue[] = [
  {
    id: 'clue-1',
    title: 'Test Clue',
    writeup: 'A test clue',
    keywords: ['test', 'clue']
  }
];

const mockMinigames: MiniGame[] = [
  {
    id: 'minigame-1',
    name: 'Test Minigame',
    template: 'memory-tile-flip',
    params: { difficulty: 'easy' },
    successStoryletId: 'storylet-2'
  }
];

describe('BundleBuilder', () => {
  let builder: BundleBuilder;

  beforeEach(() => {
    builder = new BundleBuilder();
    vi.clearAllMocks();
  });

  describe('buildBundle', () => {
    it('should build a complete bundle with all content types', async () => {
      const bundleInfo = {
        bundleId: 'test-bundle',
        name: 'Test Bundle',
        version: '1.0.0',
        author: 'Test Author',
        description: 'A test bundle'
      };

      const content = {
        arcs: mockArcs,
        storylets: mockStorylets,
        clues: mockClues,
        minigames: mockMinigames
      };

      const result = await builder.buildBundle(bundleInfo, content);

      // Check bundle structure
      expect(result.files).toHaveProperty('arcs.json');
      expect(result.files).toHaveProperty('storylets.json');
      expect(result.files).toHaveProperty('clues.json');
      expect(result.files).toHaveProperty('minigames.json');
      expect(result.files).toHaveProperty('manifest.json');
      expect(result.files).toHaveProperty('checksums.json');

      // Check content is properly serialized
      const arcsData = JSON.parse(result.files['arcs.json']);
      expect(arcsData).toEqual(mockArcs);

      const storyletsData = JSON.parse(result.files['storylets.json']);
      expect(storyletsData).toEqual(mockStorylets);

      // Check manifest
      const manifest = JSON.parse(result.files['manifest.json']);
      expect(manifest.bundleId).toBe('test-bundle');
      expect(manifest.name).toBe('Test Bundle');
      expect(manifest.version).toBe('1.0.0');
      expect(manifest.author).toBe('Test Author');
      expect(manifest.description).toBe('A test bundle');
      expect(manifest.files).toEqual([
        'arcs.json',
        'storylets.json', 
        'clues.json',
        'minigames.json'
      ]);

      // Check checksums exist
      const checksums = JSON.parse(result.files['checksums.json']);
      expect(checksums).toHaveProperty('arcs.json');
      expect(checksums).toHaveProperty('storylets.json');
      expect(checksums).toHaveProperty('clues.json');
      expect(checksums).toHaveProperty('minigames.json');
      expect(checksums).toHaveProperty('manifest.json');
    });

    it('should handle empty content gracefully', async () => {
      const bundleInfo = {
        bundleId: 'empty-bundle',
        name: 'Empty Bundle',
        version: '1.0.0'
      };

      const content = {
        arcs: [],
        storylets: [],
        clues: [],
        minigames: []
      };

      const result = await builder.buildBundle(bundleInfo, content);

      // Should still create all required files
      expect(result.files).toHaveProperty('arcs.json');
      expect(result.files).toHaveProperty('storylets.json');
      expect(result.files).toHaveProperty('clues.json');
      expect(result.files).toHaveProperty('minigames.json');
      expect(result.files).toHaveProperty('manifest.json');
      expect(result.files).toHaveProperty('checksums.json');

      // Check empty arrays
      expect(JSON.parse(result.files['arcs.json'])).toEqual([]);
      expect(JSON.parse(result.files['storylets.json'])).toEqual([]);
    });

    it('should sort content deterministically', async () => {
      const bundleInfo = {
        bundleId: 'test-bundle',
        name: 'Test Bundle',
        version: '1.0.0'
      };

      // Create content with reversed IDs to test sorting
      const unsortedArcs: Arc[] = [
        { ...mockArcs[0], id: 'arc-z', name: 'Last Arc' },
        { ...mockArcs[0], id: 'arc-a', name: 'First Arc' }
      ];

      const content = {
        arcs: unsortedArcs,
        storylets: [],
        clues: [],
        minigames: []
      };

      const result = await builder.buildBundle(bundleInfo, content);
      const arcsData = JSON.parse(result.files['arcs.json']);

      // Should be sorted by ID
      expect(arcsData[0].id).toBe('arc-a');
      expect(arcsData[1].id).toBe('arc-z');
    });

    it('should generate consistent checksums', async () => {
      const bundleInfo = {
        bundleId: 'test-bundle',
        name: 'Test Bundle',
        version: '1.0.0'
      };

      const content = {
        arcs: mockArcs,
        storylets: mockStorylets,
        clues: mockClues,
        minigames: mockMinigames
      };

      // Build the same bundle twice
      const result1 = await builder.buildBundle(bundleInfo, content);
      const result2 = await builder.buildBundle(bundleInfo, content);

      // Checksums should be identical
      expect(result1.files['checksums.json']).toBe(result2.files['checksums.json']);
    });
  });

  describe('computeFileHash', () => {
    it('should compute consistent hashes for the same content', async () => {
      const content = 'test content';
      
      const hash1 = await builder.computeFileHash(content);
      const hash2 = await builder.computeFileHash(content);

      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/i); // Should be 64-char hex
    });

    it('should compute different hashes for different content', async () => {
      const content1 = 'test content 1';
      const content2 = 'test content 2';
      
      const hash1 = await builder.computeFileHash(content1);
      const hash2 = await builder.computeFileHash(content2);

      expect(hash1).not.toBe(hash2);
    });

    it('should handle empty content', async () => {
      const hash = await builder.computeFileHash('');
      expect(hash).toMatch(/^[a-f0-9]{64}$/i);
    });
  });

  describe('error handling', () => {
    it('should handle hash computation errors', async () => {
      // Mock crypto.subtle.digest to throw an error
      const originalCrypto = global.crypto;
      global.crypto = {
        ...originalCrypto,
        subtle: {
          ...originalCrypto.subtle,
          digest: vi.fn().mockRejectedValue(new Error('Crypto error'))
        }
      };

      await expect(builder.computeFileHash('test')).rejects.toThrow(
        'Hash computation failed: Crypto error'
      );

      // Restore crypto
      global.crypto = originalCrypto;
    });

    it('should validate required bundle info fields', async () => {
      const incompleteBundleInfo = {
        bundleId: '',  // Missing required field
        name: 'Test Bundle',
        version: '1.0.0'
      };

      const content = {
        arcs: [],
        storylets: [],
        clues: [],
        minigames: []
      };

      await expect(builder.buildBundle(incompleteBundleInfo, content)).rejects.toThrow();
    });
  });
});