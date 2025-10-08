import { useEffect, useState } from 'react';
import Shell from './components/Shell';
import { contentLoader } from './services/ContentLoader';
import { bundleEventEmitter } from './services/PublishService';
import { useBundle } from './store/bundle';
import { safeInvoke, isTauri } from './tauri/bridge';

export default function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const { status } = useBundle();

  useEffect(() => {
    async function initializeApp() {
      try {
        // Initialize ContentLoader (sets up bundle service)
        await contentLoader.initialize();

        // Check if we have an active bundle
        const activeBundle = await contentLoader.getActiveBundle();

        if (!activeBundle && isTauri()) {
          console.log('No active bundle found, installing default...');
          try {
            // Install default bundle if none exists
            await safeInvoke('install_default_bundle');
            console.log('✅ Default bundle installed');

            // Try to load the newly installed bundle
            await contentLoader.loadActive();
          } catch (installError) {
            console.warn('⚠️ Could not install default bundle:', installError);
            console.log('📝 Running in authoring mode (IndexedDB only)');
            useBundle.getState().setStatus('idle');
          }
        } else if (!activeBundle && !isTauri()) {
          console.log('📝 No bundle found - running in authoring mode (IndexedDB)');
          useBundle.getState().setStatus('idle');
        } else if (activeBundle) {
          // Load active bundle content and hydrate stores
          await contentLoader.loadActive();
        }

        setIsInitialized(true);
        console.log('✅ App initialization complete');

      } catch (error) {
        console.error('⚠️ App initialization issue:', error);
        // Don't treat as fatal - allow authoring mode
        console.log('📝 Falling back to authoring mode (IndexedDB)');
        useBundle.getState().setStatus('idle');
        setIsInitialized(true);
      }
    }

    initializeApp();
  }, []);

  useEffect(() => {
    // Listen for bundle changes and reload content
    const unsubscribe = bundleEventEmitter.onBundleChanged(async () => {
      try {
        console.log('📦 Bundle changed, reloading content...');
        await contentLoader.loadActive();
        console.log('✅ Content reloaded after bundle change');
      } catch (error) {
        console.error('❌ Failed to reload content after bundle change:', error);
        useBundle.getState().setErrorWithMessage(
          error instanceof Error ? error.message : 'Failed to reload content'
        );
      }
    });

    return unsubscribe;
  }, []);

  // Show loading state while initializing
  if (!isInitialized) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontFamily: 'system-ui',
        color: '#666'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '18px', marginBottom: '8px' }}>
            {status === 'loading' ? '📦 Loading content...' : '🚀 Initializing...'}
          </div>
          {status === 'error' && (
            <div style={{ fontSize: '14px', color: '#dc3545', marginTop: '8px' }}>
              Failed to load content. Check console for details.
            </div>
          )}
        </div>
      </div>
    );
  }

  return <Shell />;
}