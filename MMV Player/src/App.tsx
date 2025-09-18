import { useEffect, useState } from 'react';
import { Router, Route, Switch } from 'wouter';
import SettingsService from './services/SettingsService';
import EnhancedSettingsService from './services/EnhancedSettingsService';
import { useGameState } from './context/GameStateContext';
import HomeScreen from './screens/HomeScreen';
import PlayScreen from './screens/PlayScreen';
import JournalScreen from './screens/JournalScreen';
import SettingsScreen from './screens/SettingsScreen';
import EnhancedSettingsScreen from './screens/EnhancedSettingsScreen';
import AccessibilityScreen from './screens/AccessibilityScreen';
import BundlesScreen from './screens/BundlesScreen';
import LoadingScreen from './components/LoadingScreen';
import ErrorScreen from './components/ErrorScreen';
import './App.css';
// Import theme after base styles so it can override tokens
import './theme/preppy.css';
import DevOverlay from './components/DevOverlay';
import SaveLoadScreen from './screens/SaveLoadScreen';
import ProfilesScreen from './screens/ProfilesScreen';

function App() {
  const { state } = useGameState();
  const [keyboardNavigation, setKeyboardNavigation] = useState(false);
  // Dev overlay toggle (dev only)
  // @ts-expect-error Vite provides import.meta.env
  const isDev = !!(import.meta.env && import.meta.env.DEV);
  const [devOverlayOn, setDevOverlayOn] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('mmv:devOverlay');
      return isDev && stored === 'on';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    // Initialize settings on app startup
    const settingsService = SettingsService.getInstance();
    const enhancedSettingsService = EnhancedSettingsService.getInstance();
    
    settingsService.initialize();
    enhancedSettingsService.initialize().catch(console.error);

    // Detect keyboard navigation
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        setKeyboardNavigation(true);
        document.body.classList.add('keyboard-navigation-active');
      }
    };

    const handleMouseDown = () => {
      setKeyboardNavigation(false);
      document.body.classList.remove('keyboard-navigation-active');
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);

    // Set up focus trap for modals
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Close any open modals
        const modals = document.querySelectorAll('.modal-overlay[aria-hidden="false"]');
        modals.forEach(modal => {
          const closeButton = modal.querySelector('.modal-close') as HTMLButtonElement;
          if (closeButton) closeButton.click();
        });
      }
    };

    document.addEventListener('keydown', handleEscape);

    // Dev overlay toggle: Cmd+Shift+D
    const handleDevToggle = (e: KeyboardEvent) => {
      if (!isDev) return;
      const isMac = navigator.platform.toUpperCase().includes('MAC');
      const meta = isMac ? e.metaKey : e.ctrlKey;
      if (meta && e.shiftKey && (e.code === 'KeyD' || e.key.toLowerCase() === 'd')) {
        e.preventDefault();
        setDevOverlayOn(prev => {
          const next = !prev;
          try { localStorage.setItem('mmv:devOverlay', next ? 'on' : 'off'); } catch {}
          return next;
        });
      }
    };
    document.addEventListener('keydown', handleDevToggle);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleEscape);
      // Remove dev toggle listener
      document.removeEventListener('keydown', handleDevToggle as any);
    };
  }, []);

  // Global loading state
  if (state.isLoading) {
    return <LoadingScreen />;
  }

  // Global error state
  if (state.error) {
    return <ErrorScreen error={state.error} />;
  }

  return (
    <div 
      className="app" 
      role="application" 
      aria-label="MMV Interactive Fiction Player"
      data-keyboard-navigation={keyboardNavigation}
    >
      {/* Skip links for accessibility */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      
      <Router>
        <main 
          id="main-content" 
          className="app-main" 
          role="main"
          tabIndex={-1}
        >
          <Switch>
            <Route path="/" component={HomeScreen} />
            <Route path="/play" component={PlayScreen} />
            <Route path="/journal" component={JournalScreen} />
            <Route path="/settings" component={EnhancedSettingsScreen} />
            <Route path="/settings/original" component={SettingsScreen} />
            <Route path="/accessibility" component={AccessibilityScreen} />
            <Route path="/bundles" component={BundlesScreen} />
            <Route path="/saves" component={SaveLoadScreen} />
            <Route path="/profiles" component={ProfilesScreen} />
            <Route>
              <ErrorScreen error="Page not found" />
            </Route>
          </Switch>
        </main>
      </Router>

      {/* Dev overlay (dev only) */}
      {isDev && devOverlayOn && (
        <DevOverlay
          bundleId={state.contentBundle?.manifest?.id || null}
          entryArcId={state.contentBundle?.manifest?.entryArc || null}
          initialStoryletId={state.currentArc ? state.contentBundle?.arcs.find(a => a.id === state.currentArc)?.initialStorylet || null : null}
          currentStoryletId={state.currentStorylet}
        />
      )}

      {/* Live regions for announcements */}
      <div 
        id="aria-live-polite" 
        className="status-region" 
        aria-live="polite" 
        aria-atomic="false"
        role="status"
      ></div>
      
      <div 
        id="aria-live-assertive" 
        className="status-region" 
        aria-live="assertive" 
        aria-atomic="true"
        role="alert"
      ></div>
    </div>
  );
}

export default App;