import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prepareBundleDirs, writeJsonToFile, finalizeBundle } from '../BundleService';
import { mockInvoke, mockTauriApi } from '../../test/setup';

describe('BundleService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.__TAURI__ = true;
  });

  describe('prepareBundleDirs', () => {
    it('should prepare bundle directories successfully', async () => {
      const mockResponse = {
        temp_dir: '/mock/app/data/content/.tmp/test-bundle_123',
        final_dir: '/mock/app/data/content/test-bundle',
        bundle_dir_name: 'test-bundle'
      };
      
      mockInvoke.mockResolvedValue(mockResponse);

      const result = await prepareBundleDirs('test-bundle');

      expect(mockInvoke).toHaveBeenCalledWith('prepare_bundle_dirs', {
        content_root: 'content',
        bundle_id: 'test-bundle'
      });
      expect(result).toEqual(mockResponse);
    });

    it('should handle errors gracefully', async () => {
      mockInvoke.mockRejectedValue(new Error('Failed to create directories'));

      await expect(prepareBundleDirs('test-bundle')).rejects.toThrow(
        "IPC command 'prepare_bundle_dirs' failed: Failed to create directories"
      );
    });

    it('should return mock data in web environment', async () => {
      window.__TAURI__ = false;

      const result = await prepareBundleDirs('test-bundle');

      expect(result).toEqual({
        temp_dir: '/mock/web/temp/test-bundle',
        final_dir: '/mock/web/final/test-bundle',
        bundle_dir_name: 'test-bundle'
      });
      expect(mockInvoke).not.toHaveBeenCalled();
    });
  });

  describe('writeJsonToFile', () => {
    it('should write JSON data to file successfully', async () => {
      const testData = { test: 'data', nested: { value: 123 } };
      const filePath = '/mock/path/test.json';
      
      mockInvoke.mockResolvedValue(undefined);

      await writeJsonToFile(filePath, testData);

      expect(mockInvoke).toHaveBeenCalledWith('write_json_file', {
        path: filePath,
        content: JSON.stringify(testData, null, 2)
      });
    });

    it('should handle write errors', async () => {
      const testData = { test: 'data' };
      const filePath = '/mock/path/test.json';
      
      mockInvoke.mockRejectedValue(new Error('Permission denied'));

      await expect(writeJsonToFile(filePath, testData)).rejects.toThrow(
        "IPC command 'write_json_file' failed: Permission denied"
      );
    });

    it('should handle web environment gracefully', async () => {
      window.__TAURI__ = false;
      const testData = { test: 'data' };
      const filePath = '/mock/path/test.json';

      // Should not throw in web environment
      await expect(writeJsonToFile(filePath, testData)).resolves.toBeUndefined();
      expect(mockInvoke).not.toHaveBeenCalled();
    });
  });

  describe('finalizeBundle', () => {
    it('should finalize bundle successfully', async () => {
      const tempDir = '/mock/temp/bundle';
      const finalDir = '/mock/final/bundle';
      
      mockInvoke.mockResolvedValue(undefined);

      await finalizeBundle(tempDir, finalDir);

      expect(mockInvoke).toHaveBeenCalledWith('finalize_bundle', {
        source_path: tempDir,
        target_path: finalDir
      });
    });

    it('should handle finalization errors', async () => {
      const tempDir = '/mock/temp/bundle';
      const finalDir = '/mock/final/bundle';
      
      mockInvoke.mockRejectedValue(new Error('Target directory exists'));

      await expect(finalizeBundle(tempDir, finalDir)).rejects.toThrow(
        "IPC command 'finalize_bundle' failed: Target directory exists"
      );
    });

    it('should mock finalization in web environment', async () => {
      window.__TAURI__ = false;
      const tempDir = '/mock/temp/bundle';
      const finalDir = '/mock/final/bundle';

      await expect(finalizeBundle(tempDir, finalDir)).resolves.toBeUndefined();
      expect(mockInvoke).not.toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should provide consistent error messages', async () => {
      mockInvoke.mockRejectedValue(new Error('Test error'));

      await expect(prepareBundleDirs('test')).rejects.toThrow(
        "IPC command 'prepare_bundle_dirs' failed: Test error"
      );
    });

    it('should handle non-Error objects', async () => {
      mockInvoke.mockRejectedValue('String error');

      await expect(prepareBundleDirs('test')).rejects.toThrow(
        "IPC command 'prepare_bundle_dirs' failed: String error"
      );
    });

    it('should handle unknown error types', async () => {
      mockInvoke.mockRejectedValue({ custom: 'error' });

      await expect(prepareBundleDirs('test')).rejects.toThrow(
        "IPC command 'prepare_bundle_dirs' failed: {\"custom\":\"error\"}"
      );
    });
  });
});