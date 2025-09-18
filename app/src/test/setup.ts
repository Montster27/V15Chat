/**
 * Vitest test setup file
 * Configures global test environment and mocks
 */

import { vi } from 'vitest';

// Mock Tauri APIs for test environment
const mockInvoke = vi.fn();
const mockTauriApi = {
  core: {
    invoke: mockInvoke,
  },
  path: {
    appDataDir: vi.fn().mockResolvedValue('/mock/app/data'),
    join: vi.fn().mockImplementation((...paths) => paths.join('/')),
  },
  fs: {
    exists: vi.fn().mockResolvedValue(true),
    readTextFile: vi.fn(),
    writeTextFile: vi.fn(),
    createDir: vi.fn(),
    readDir: vi.fn().mockResolvedValue([]),
  }
};

// Mock Tauri modules
vi.mock('@tauri-apps/api/core', () => ({
  invoke: mockInvoke,
}));

vi.mock('@tauri-apps/api/path', () => mockTauriApi.path);

vi.mock('@tauri-apps/plugin-fs', () => mockTauriApi.fs);

// Mock Web Crypto API for Node.js environment
Object.defineProperty(global, 'crypto', {
  value: {
    subtle: {
      digest: vi.fn().mockImplementation(async (algorithm, data) => {
        // Simple mock hash for testing
        const encoder = new TextEncoder();
        const decoder = new TextDecoder();
        const text = typeof data === 'string' ? data : decoder.decode(data);
        const hash = Array.from(text)
          .map((char, i) => char.charCodeAt(0) + i)
          .join('')
          .slice(0, 64)
          .padEnd(64, '0');
        return encoder.encode(hash);
      }),
    },
  },
});

// Export mocks for use in tests
export { mockInvoke, mockTauriApi };

// Global test utilities
declare global {
  interface Window {
    __TAURI__?: boolean;
  }
}

// Mock window for Tauri detection
Object.defineProperty(window, '__TAURI__', {
  value: false,
  writable: true,
});

// Console suppression for cleaner test output (optional)
const originalWarn = console.warn;
const originalError = console.error;

beforeEach(() => {
  // Reset all mocks
  vi.clearAllMocks();
  
  // Reset Tauri state
  mockInvoke.mockReset();
  window.__TAURI__ = false;
});

afterAll(() => {
  // Restore console methods
  console.warn = originalWarn;
  console.error = originalError;
});