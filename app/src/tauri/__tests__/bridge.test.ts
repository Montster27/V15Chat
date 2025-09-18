import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isTauri, safeInvoke, safeInvokeOrMock } from '../bridge';

// Mock Tauri API
const mockInvoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: mockInvoke
}));

describe('Tauri Bridge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset window.__TAURI__ to default
    delete (window as any).__TAURI__;
  });

  describe('isTauri', () => {
    it('should return true when __TAURI__ is defined', () => {
      (window as any).__TAURI__ = {};
      expect(isTauri()).toBe(true);
    });

    it('should return false when __TAURI__ is undefined', () => {
      expect(isTauri()).toBe(false);
    });

    it('should return false when __TAURI__ is null', () => {
      (window as any).__TAURI__ = null;
      expect(isTauri()).toBe(false);
    });
  });

  describe('safeInvoke', () => {
    beforeEach(() => {
      (window as any).__TAURI__ = {}; // Set Tauri environment
    });

    it('should invoke Tauri command successfully', async () => {
      mockInvoke.mockResolvedValue('success result');
      
      const result = await safeInvoke('test_command', { param: 'value' });
      
      expect(mockInvoke).toHaveBeenCalledWith('test_command', { param: 'value' });
      expect(result).toBe('success result');
    });

    it('should invoke command without arguments', async () => {
      mockInvoke.mockResolvedValue('no args result');
      
      const result = await safeInvoke('no_args_command');
      
      expect(mockInvoke).toHaveBeenCalledWith('no_args_command', undefined);
      expect(result).toBe('no args result');
    });

    it('should handle Tauri v2 errors with detailed messages', async () => {
      const tauriError = {
        message: 'Command failed',
        code: 'COMMAND_ERROR',
        details: 'Additional error details'
      };
      mockInvoke.mockRejectedValue(tauriError);
      
      await expect(safeInvoke('failing_command')).rejects.toThrow(
        "IPC command 'failing_command' failed: Command failed"
      );
    });

    it('should handle Error objects', async () => {
      mockInvoke.mockRejectedValue(new Error('Standard error'));
      
      await expect(safeInvoke('error_command')).rejects.toThrow(
        "IPC command 'error_command' failed: Standard error"
      );
    });

    it('should handle string errors', async () => {
      mockInvoke.mockRejectedValue('String error message');
      
      await expect(safeInvoke('string_error_command')).rejects.toThrow(
        "IPC command 'string_error_command' failed: String error message"
      );
    });

    it('should handle unknown error types', async () => {
      const unknownError = { customError: true, code: 123 };
      mockInvoke.mockRejectedValue(unknownError);
      
      await expect(safeInvoke('unknown_error_command')).rejects.toThrow(
        "IPC command 'unknown_error_command' failed: {\"customError\":true,\"code\":123}"
      );
    });

    it('should handle circular reference errors', async () => {
      const circularError: any = { message: 'circular' };
      circularError.self = circularError;
      mockInvoke.mockRejectedValue(circularError);
      
      await expect(safeInvoke('circular_error_command')).rejects.toThrow(
        "IPC command 'circular_error_command' failed: [object Object]"
      );
    });

    it('should throw error in non-Tauri environment', async () => {
      delete (window as any).__TAURI__; // Remove Tauri environment
      
      await expect(safeInvoke('web_command')).rejects.toThrow(
        'Tauri invoke called in non-Tauri environment'
      );
    });
  });

  describe('safeInvokeOrMock', () => {
    it('should invoke Tauri command in Tauri environment', async () => {
      (window as any).__TAURI__ = {};
      mockInvoke.mockResolvedValue('tauri result');
      
      const result = await safeInvokeOrMock('tauri_command', { param: 'value' });
      
      expect(mockInvoke).toHaveBeenCalledWith('tauri_command', { param: 'value' });
      expect(result).toBe('tauri result');
    });

    it('should return mock data in web environment', async () => {
      delete (window as any).__TAURI__;
      
      const mockData = { mock: true };
      const result = await safeInvokeOrMock('web_command', {}, mockData);
      
      expect(mockInvoke).not.toHaveBeenCalled();
      expect(result).toEqual(mockData);
    });

    it('should return undefined mock when no mock data provided', async () => {
      delete (window as any).__TAURI__;
      
      const result = await safeInvokeOrMock('web_command');
      
      expect(mockInvoke).not.toHaveBeenCalled();
      expect(result).toBeUndefined();
    });

    it('should forward errors from Tauri environment', async () => {
      (window as any).__TAURI__ = {};
      mockInvoke.mockRejectedValue(new Error('Tauri error'));
      
      await expect(safeInvokeOrMock('error_command')).rejects.toThrow(
        "IPC command 'error_command' failed: Tauri error"
      );
    });
  });

  describe('type safety', () => {
    beforeEach(() => {
      (window as any).__TAURI__ = {};
    });

    it('should maintain type safety for return values', async () => {
      mockInvoke.mockResolvedValue('typed result');
      
      const result = await safeInvoke<string>('typed_command');
      
      // TypeScript should infer string type
      expect(typeof result).toBe('string');
      expect(result).toBe('typed result');
    });

    it('should handle complex return types', async () => {
      interface ComplexResult {
        id: string;
        data: { nested: number[] };
      }
      
      const mockResult: ComplexResult = {
        id: 'test-id',
        data: { nested: [1, 2, 3] }
      };
      
      mockInvoke.mockResolvedValue(mockResult);
      
      const result = await safeInvoke<ComplexResult>('complex_command');
      
      expect(result).toEqual(mockResult);
      expect(result.id).toBe('test-id');
      expect(result.data.nested).toEqual([1, 2, 3]);
    });
  });

  describe('integration scenarios', () => {
    it('should handle rapid successive calls', async () => {
      (window as any).__TAURI__ = {};
      mockInvoke.mockImplementation((cmd) => Promise.resolve(`result-${cmd}`));
      
      const promises = [
        safeInvoke('command1'),
        safeInvoke('command2'),
        safeInvoke('command3')
      ];
      
      const results = await Promise.all(promises);
      
      expect(results).toEqual([
        'result-command1',
        'result-command2', 
        'result-command3'
      ]);
      expect(mockInvoke).toHaveBeenCalledTimes(3);
    });

    it('should handle mixed success and failure', async () => {
      (window as any).__TAURI__ = {};
      mockInvoke.mockImplementation((cmd) => {
        if (cmd === 'failing_command') {
          return Promise.reject(new Error('Command failed'));
        }
        return Promise.resolve(`success-${cmd}`);
      });
      
      const results = await Promise.allSettled([
        safeInvoke('success_command'),
        safeInvoke('failing_command'),
        safeInvoke('another_success')
      ]);
      
      expect(results[0].status).toBe('fulfilled');
      expect((results[0] as any).value).toBe('success-success_command');
      
      expect(results[1].status).toBe('rejected');
      expect((results[1] as any).reason.message).toContain('failing_command');
      
      expect(results[2].status).toBe('fulfilled');
      expect((results[2] as any).value).toBe('success-another_success');
    });
  });
});