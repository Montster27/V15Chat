import { describe, it, expect, beforeEach } from 'vitest';
import { useBundle, type BundleStatus } from '../bundle';

describe('Bundle Store', () => {
  beforeEach(() => {
    // Reset store to initial state
    useBundle.getState().reset();
  });

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const state = useBundle.getState();
      
      expect(state.activeDirName).toBeNull();
      expect(state.lastLoadedAt).toBeUndefined();
      expect(state.status).toBe('idle');
      expect(state.error).toBeUndefined();
    });
  });

  describe('core actions', () => {
    it('should set active directory name', () => {
      const { setActive } = useBundle.getState();
      
      setActive('test-bundle');
      
      expect(useBundle.getState().activeDirName).toBe('test-bundle');
    });

    it('should set active to null', () => {
      const { setActive } = useBundle.getState();
      
      setActive('test-bundle');
      setActive(null);
      
      expect(useBundle.getState().activeDirName).toBeNull();
    });

    it('should set status', () => {
      const { setStatus } = useBundle.getState();
      
      setStatus('loading');
      expect(useBundle.getState().status).toBe('loading');
      
      setStatus('ready');
      expect(useBundle.getState().status).toBe('ready');
      
      setStatus('error');
      expect(useBundle.getState().status).toBe('error');
    });

    it('should set error message', () => {
      const { setError } = useBundle.getState();
      
      setError('Test error');
      expect(useBundle.getState().error).toBe('Test error');
      
      setError(undefined);
      expect(useBundle.getState().error).toBeUndefined();
    });

    it('should set last loaded timestamp', () => {
      const { setLastLoaded } = useBundle.getState();
      const testTime = '2023-01-01T00:00:00.000Z';
      
      setLastLoaded(testTime);
      expect(useBundle.getState().lastLoadedAt).toBe(testTime);
    });

    it('should set last loaded to current time when no timestamp provided', () => {
      const { setLastLoaded } = useBundle.getState();
      const beforeTime = Date.now();
      
      setLastLoaded();
      
      const afterTime = Date.now();
      const timestamp = useBundle.getState().lastLoadedAt;
      
      expect(timestamp).toBeDefined();
      if (timestamp) {
        const parsedTime = new Date(timestamp).getTime();
        expect(parsedTime).toBeGreaterThanOrEqual(beforeTime);
        expect(parsedTime).toBeLessThanOrEqual(afterTime);
      }
    });
  });

  describe('convenience actions', () => {
    it('should set loading state', () => {
      // Set some initial state to verify it gets cleared
      useBundle.getState().setError('Previous error');
      
      const { setLoading } = useBundle.getState();
      setLoading();
      
      const state = useBundle.getState();
      expect(state.status).toBe('loading');
      expect(state.error).toBeUndefined();
    });

    it('should set ready state with timestamp', () => {
      const { setReady } = useBundle.getState();
      const beforeTime = Date.now();
      
      setReady();
      
      const afterTime = Date.now();
      const state = useBundle.getState();
      
      expect(state.status).toBe('ready');
      expect(state.error).toBeUndefined();
      expect(state.lastLoadedAt).toBeDefined();
      
      if (state.lastLoadedAt) {
        const timestamp = new Date(state.lastLoadedAt).getTime();
        expect(timestamp).toBeGreaterThanOrEqual(beforeTime);
        expect(timestamp).toBeLessThanOrEqual(afterTime);
      }
    });

    it('should set error state with message', () => {
      const { setErrorWithMessage } = useBundle.getState();
      
      setErrorWithMessage('Test error message');
      
      const state = useBundle.getState();
      expect(state.status).toBe('error');
      expect(state.error).toBe('Test error message');
    });

    it('should reset to initial state', () => {
      const { setActive, setStatus, setError, setLastLoaded, reset } = useBundle.getState();
      
      // Set some state
      setActive('test-bundle');
      setStatus('ready');
      setError('Test error');
      setLastLoaded('2023-01-01T00:00:00.000Z');
      
      // Reset
      reset();
      
      // Verify back to initial state
      const state = useBundle.getState();
      expect(state.activeDirName).toBeNull();
      expect(state.lastLoadedAt).toBeUndefined();
      expect(state.status).toBe('idle');
      expect(state.error).toBeUndefined();
    });
  });

  describe('state transitions', () => {
    it('should handle typical loading flow', () => {
      const { setLoading, setActive, setReady } = useBundle.getState();
      
      // Start loading
      setLoading();
      expect(useBundle.getState().status).toBe('loading');
      expect(useBundle.getState().error).toBeUndefined();
      
      // Set active bundle
      setActive('my-bundle');
      expect(useBundle.getState().activeDirName).toBe('my-bundle');
      expect(useBundle.getState().status).toBe('loading'); // Still loading
      
      // Complete loading
      setReady();
      expect(useBundle.getState().status).toBe('ready');
      expect(useBundle.getState().error).toBeUndefined();
      expect(useBundle.getState().lastLoadedAt).toBeDefined();
    });

    it('should handle error flow', () => {
      const { setLoading, setErrorWithMessage } = useBundle.getState();
      
      // Start loading
      setLoading();
      expect(useBundle.getState().status).toBe('loading');
      
      // Encounter error
      setErrorWithMessage('Loading failed');
      expect(useBundle.getState().status).toBe('error');
      expect(useBundle.getState().error).toBe('Loading failed');
    });

    it('should handle recovery from error', () => {
      const { setErrorWithMessage, setLoading, setReady } = useBundle.getState();
      
      // Set error state
      setErrorWithMessage('Previous error');
      expect(useBundle.getState().status).toBe('error');
      expect(useBundle.getState().error).toBe('Previous error');
      
      // Retry loading
      setLoading();
      expect(useBundle.getState().status).toBe('loading');
      expect(useBundle.getState().error).toBeUndefined();
      
      // Success
      setReady();
      expect(useBundle.getState().status).toBe('ready');
      expect(useBundle.getState().error).toBeUndefined();
    });
  });

  describe('type safety', () => {
    it('should accept valid status values', () => {
      const { setStatus } = useBundle.getState();
      const validStatuses: BundleStatus[] = ['idle', 'loading', 'ready', 'error'];
      
      validStatuses.forEach(status => {
        setStatus(status);
        expect(useBundle.getState().status).toBe(status);
      });
    });
  });

  describe('immutability', () => {
    it('should not mutate state directly', () => {
      const initialState = useBundle.getState();
      const stateCopy = { ...initialState };
      
      // Try to mutate (this should not work in practice due to Zustand's design)
      const { setActive } = useBundle.getState();
      setActive('new-bundle');
      
      // Original state copy should remain unchanged
      expect(stateCopy.activeDirName).toBeNull();
      expect(useBundle.getState().activeDirName).toBe('new-bundle');
    });
  });
});