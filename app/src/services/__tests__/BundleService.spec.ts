import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BundleService } from '../BundleService';
import type { BundleFiles } from '../../content-schema/types';

// Mock Tauri API
const mockInvoke = vi.fn();
const mockAppDataDir = vi.fn();
const mockJoin = vi.fn();

// Mock Tauri FS
const mockMkdir = vi.fn();
const mockRemove = vi.fn();
const mockExists = vi.fn();
const mockReadTextFile = vi.fn();
const mockWriteTextFile = vi.fn();
const mockReadDir = vi.fn();

vi.mock('@tauri-apps/api/core', () => ({
  invoke: mockInvoke
}));

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: mockAppDataDir,
  join: mockJoin
}));

vi.mock('@tauri-apps/plugin-fs', () => ({
  mkdir: mockMkdir,
  remove: mockRemove,
  exists: mockExists,
  readTextFile: mockReadTextFile,
  writeTextFile: mockWriteTextFile,
  readDir: mockReadDir
}));

describe('BundleService', () => {
  let bundleService: BundleService;

  beforeEach(async () => {
    bundleService = BundleService.getInstance();
    vi.clearAllMocks();
    
    // Reset instance for clean state
    (bundleService as any).initialized = false;
    (bundleService as any).contentDir = null;

    // Setup default mocks
    mockAppDataDir.mockResolvedValue('/app/data');
    mockJoin.mockImplementation((...parts: string[]) => parts.join('/'));
    mockExists.mockResolvedValue(true);
    mockMkdir.mockResolvedValue(undefined);
  });

  describe('initialization', () => {
    it('initializes successfully', async () => {
      await bundleService.initialize();
      
      expect(mockAppDataDir).toHaveBeenCalled();
      expect(mockJoin).toHaveBeenCalledWith('/app/data', 'content');
      expect((bundleService as any).initialized).toBe(true);
    });

    it('creates content directory if it does not exist', async () => {
      mockExists.mockResolvedValue(false);
      
      await bundleService.initialize();
      
      expect(mockMkdir).toHaveBeenCalledWith('/app/data/content', { recursive: true });
    });

    it('throws error if initialization fails', async () => {
      mockAppDataDir.mockRejectedValue(new Error('Path error'));
      
      await expect(bundleService.initialize()).rejects.toThrow('Failed to initialize BundleService: Path error');
    });
  });

  describe('prepareBundleDirs', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('creates temporary and final directory paths', async () => {
      const result = await bundleService.prepareBundleDirs('test-bundle');
      
      expect(result.tempDir).toMatch(/\/app\/data\/content\/\.tmp\/test-bundle_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}/);
      expect(result.finalDir).toMatch(/\/app\/data\/content\/test-bundle_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}/);
      expect(result.finalDirName).toMatch(/^test-bundle_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-\d{3}$/);
      
      // Should create .tmp directory and temp bundle directory
      expect(mockMkdir).toHaveBeenCalledWith('/app/data/content/.tmp', { recursive: true });
      expect(mockMkdir).toHaveBeenCalledWith(result.tempDir, { recursive: true });
    });

    it('generates unique directory names with timestamp', async () => {
      const result1 = await bundleService.prepareBundleDirs('test-bundle');
      
      // Small delay to ensure different timestamp
      await new Promise(resolve => setTimeout(resolve, 1));
      
      const result2 = await bundleService.prepareBundleDirs('test-bundle');
      
      expect(result1.finalDirName).not.toBe(result2.finalDirName);
    });
  });

  describe('writeBundleFiles', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('writes all bundle files to temp directory', async () => {
      const tempDir = '/temp/bundle';
      const files: BundleFiles = {
        'manifest.json': '{"id":"test"}',
        'arcs.json': '[{"id":"arc1"}]',
        'storylets.json': '[{"id":"storylet1"}]',
        'clues.json': '[{"id":"clue1"}]',
        'minigames.json': '[]',
        'checksums.json': '{"manifest.json":"sha256-abc"}'
      };

      await bundleService.writeBundleFiles(tempDir, files);

      expect(mockWriteTextFile).toHaveBeenCalledTimes(6);
      expect(mockWriteTextFile).toHaveBeenCalledWith('/temp/bundle/manifest.json', '{"id":"test"}');
      expect(mockWriteTextFile).toHaveBeenCalledWith('/temp/bundle/arcs.json', '[{"id":"arc1"}]');
      expect(mockWriteTextFile).toHaveBeenCalledWith('/temp/bundle/storylets.json', '[{"id":"storylet1"}]');
      expect(mockWriteTextFile).toHaveBeenCalledWith('/temp/bundle/clues.json', '[{"id":"clue1"}]');
      expect(mockWriteTextFile).toHaveBeenCalledWith('/temp/bundle/minigames.json', '[]');
      expect(mockWriteTextFile).toHaveBeenCalledWith('/temp/bundle/checksums.json', '{"manifest.json":"sha256-abc"}');
    });
  });

  describe('finalizeBundle', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('calls atomic_move_dir command', async () => {
      const tempDir = '/temp/bundle';
      const finalDir = '/final/bundle';

      await bundleService.finalizeBundle(tempDir, finalDir);

      expect(mockInvoke).toHaveBeenCalledWith('atomic_move_dir', {
        sourcePath: tempDir,
        targetPath: finalDir
      });
    });
  });

  describe('setActive', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('calls set_active command', async () => {
      const bundleDirName = 'test-bundle_2023-01-01_12-30-45-123';

      await bundleService.setActive(bundleDirName);

      expect(mockInvoke).toHaveBeenCalledWith('set_active', {
        bundleDirName
      });
    });
  });

  describe('hashFile', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('calls calculate_file_hash command', async () => {
      const filePath = '/path/to/file.json';
      const expectedHash = 'abcdef123456';
      
      mockInvoke.mockResolvedValue(expectedHash);

      const result = await bundleService.hashFile(filePath);

      expect(result).toBe(expectedHash);
      expect(mockInvoke).toHaveBeenCalledWith('calculate_file_hash', {
        filePath
      });
    });
  });

  describe('readActive', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('returns active bundle name if file exists', async () => {
      mockExists.mockResolvedValue(true);
      mockReadTextFile.mockResolvedValue('test-bundle_2023-01-01_12-30-45-123');

      const result = await bundleService.readActive();

      expect(result).toBe('test-bundle_2023-01-01_12-30-45-123');
      expect(mockReadTextFile).toHaveBeenCalledWith('/app/data/content/active');
    });

    it('returns null if active file does not exist', async () => {
      mockExists.mockResolvedValue(false);

      const result = await bundleService.readActive();

      expect(result).toBeNull();
    });

    it('returns null if active bundle directory does not exist', async () => {
      mockExists
        .mockResolvedValueOnce(true) // active file exists
        .mockResolvedValueOnce(false); // but bundle directory doesn't exist
      mockReadTextFile.mockResolvedValue('test-bundle_2023-01-01_12-30-45-123');

      const result = await bundleService.readActive();

      expect(result).toBeNull();
    });

    it('returns null on read error', async () => {
      mockExists.mockResolvedValue(true);
      mockReadTextFile.mockRejectedValue(new Error('Read failed'));

      const result = await bundleService.readActive();

      expect(result).toBeNull();
    });
  });

  describe('listBundles', () => {
    beforeEach(async () => {
      await bundleService.initialize();
    });

    it('lists bundles with manifest information', async () => {
      const mockManifest = {
        id: 'test-bundle',
        name: 'Test Bundle',
        version: '1.0.0',
        engineVersion: '1.0.0',
        createdAt: '2023-01-01T00:00:00.000Z',
        files: ['arcs.json']
      };

      mockReadDir.mockResolvedValue([
        { name: 'bundle1_2023-01-01_12-30-45-123', isDirectory: true },
        { name: 'active', isDirectory: false },
        { name: 'bundle2_2023-01-02_12-30-45-123', isDirectory: true }
      ]);
      
      mockExists.mockResolvedValue(true);
      mockReadTextFile
        .mockResolvedValueOnce('bundle1_2023-01-01_12-30-45-123') // active file
        .mockResolvedValueOnce(JSON.stringify(mockManifest)) // bundle1 manifest
        .mockResolvedValueOnce(JSON.stringify({ ...mockManifest, id: 'bundle2', name: 'Bundle 2' })); // bundle2 manifest

      const bundles = await bundleService.listBundles();

      expect(bundles).toHaveLength(2);
      expect(bundles[0].folderName).toBe('bundle1_2023-01-01_12-30-45-123');
      expect(bundles[0].manifest.name).toBe('Test Bundle');
      expect(bundles[0].isActive).toBe(true);
      expect(bundles[1].isActive).toBe(false);
    });

    it('sorts bundles by name', async () => {
      mockReadDir.mockResolvedValue([
        { name: 'z-bundle_2023-01-01_12-30-45-123', isDirectory: true },
        { name: 'a-bundle_2023-01-02_12-30-45-123', isDirectory: true }
      ]);

      mockExists.mockResolvedValue(true);
      mockReadTextFile
        .mockResolvedValueOnce('') // no active bundle
        .mockResolvedValueOnce(JSON.stringify({ id: 'z', name: 'Z Bundle', version: '1.0.0', engineVersion: '1.0.0', createdAt: '2023-01-01T00:00:00.000Z', files: [] }))
        .mockResolvedValueOnce(JSON.stringify({ id: 'a', name: 'A Bundle', version: '1.0.0', engineVersion: '1.0.0', createdAt: '2023-01-01T00:00:00.000Z', files: [] }));

      const bundles = await bundleService.listBundles();

      expect(bundles[0].manifest.name).toBe('A Bundle');
      expect(bundles[1].manifest.name).toBe('Z Bundle');
    });

    it('skips directories without manifest', async () => {
      mockReadDir.mockResolvedValue([
        { name: 'bundle-no-manifest', isDirectory: true },
        { name: 'bundle-with-manifest', isDirectory: true }
      ]);

      mockExists
        .mockResolvedValueOnce(false) // no active bundle
        .mockResolvedValueOnce(false) // no manifest for first bundle
        .mockResolvedValueOnce(true); // manifest exists for second bundle

      mockReadTextFile.mockResolvedValueOnce(JSON.stringify({
        id: 'test',
        name: 'Test',
        version: '1.0.0',
        engineVersion: '1.0.0',
        createdAt: '2023-01-01T00:00:00.000Z',
        files: []
      }));

      const bundles = await bundleService.listBundles();

      expect(bundles).toHaveLength(1);
      expect(bundles[0].folderName).toBe('bundle-with-manifest');
    });
  });

  describe('error handling', () => {
    it('throws error when not initialized', async () => {
      // Don't initialize the service
      await expect(bundleService.prepareBundleDirs('test')).rejects.toThrow('BundleService not initialized');
    });

    it('handles Tauri command failures', async () => {
      await bundleService.initialize();
      mockInvoke.mockRejectedValue(new Error('Tauri command failed'));

      await expect(bundleService.setActive('test')).rejects.toThrow('Tauri command failed');
    });
  });

  describe('integration workflow', () => {
    it('can perform complete bundle creation workflow', async () => {
      await bundleService.initialize();

      // 1. Prepare directories
      const dirs = await bundleService.prepareBundleDirs('test-bundle');
      expect(dirs.tempDir).toBeDefined();
      expect(dirs.finalDir).toBeDefined();

      // 2. Write files
      const files: BundleFiles = {
        'manifest.json': '{"id":"test"}',
        'arcs.json': '[]',
        'storylets.json': '[]',
        'clues.json': '[]',
        'minigames.json': '[]'
      };
      await bundleService.writeBundleFiles(dirs.tempDir, files);
      expect(mockWriteTextFile).toHaveBeenCalledTimes(5);

      // 3. Finalize bundle
      await bundleService.finalizeBundle(dirs.tempDir, dirs.finalDir);
      expect(mockInvoke).toHaveBeenCalledWith('atomic_move_dir', {
        sourcePath: dirs.tempDir,
        targetPath: dirs.finalDir
      });

      // 4. Set as active
      await bundleService.setActive(dirs.finalDirName);
      expect(mockInvoke).toHaveBeenCalledWith('set_active', {
        bundleDirName: dirs.finalDirName
      });
    });
  });
});