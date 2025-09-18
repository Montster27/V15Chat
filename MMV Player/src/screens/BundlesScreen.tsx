import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'wouter';
import { useGameState } from '../context/GameStateContext';
import BundleService, { type BundleInfo, type BundleImportResult } from '../services/BundleService';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (result: BundleImportResult) => void;
}

const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onImport }) => {
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');

  const handleFileImport = async () => {
    setIsImporting(true);
    setImportProgress('Opening file dialog...');

    try {
      const bundleService = BundleService.getInstance();
      setImportProgress('Importing bundle...');
      const result = await bundleService.importBundle();
      
      onImport(result);
      if (result.success) {
        onClose();
      }
    } catch (error) {
      onImport({
        success: false,
        errors: [`Import failed: ${error}`],
        warnings: []
      });
    } finally {
      setIsImporting(false);
      setImportProgress('');
    }
  };

  const handleIOSShare = async () => {
    setIsImporting(true);
    setImportProgress('Handling shared file...');

    try {
      const bundleService = BundleService.getInstance();
      const result = await bundleService.importBundle({ fromShare: true });
      onImport(result);
      if (result.success) {
        onClose();
      }
    } catch (error) {
      onImport({
        success: false,
        errors: [`iOS share import failed: ${error}`],
        warnings: []
      });
    } finally {
      setIsImporting(false);
      setImportProgress('');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="import-modal-title">
      <div className="modal-container">
        <header className="modal-header">
          <h2 id="import-modal-title" className="modal-title">Import Story Bundle</h2>
          <button 
            className="modal-close"
            onClick={onClose}
            disabled={isImporting}
            aria-label="Close import dialog"
          >
            ✕
          </button>
        </header>

        <div className="modal-content">
          <p className="import-instructions">
            Select a story bundle (.zip file) to import. The bundle will be verified and added to your collection.
          </p>

          {importProgress && (
            <div className="import-progress" role="status" aria-live="polite">
              <div className="progress-spinner" aria-hidden="true"></div>
              <span>{importProgress}</span>
            </div>
          )}

          <div className="import-actions">
            <button
              className="btn btn-primary"
              onClick={handleFileImport}
              disabled={isImporting}
              aria-describedby="file-import-desc"
            >
              📁 Choose File
            </button>
            <div id="file-import-desc" className="sr-only">
              Open file dialog to select a .zip bundle file
            </div>

            {/* iOS-specific share option */}
            <button
              className="btn btn-secondary ios-only"
              onClick={handleIOSShare}
              disabled={isImporting}
              aria-describedby="share-import-desc"
            >
              📤 From Share
            </button>
            <div id="share-import-desc" className="sr-only">
              Import from iOS share sheet or files app
            </div>

            <button
              className="btn btn-tertiary"
              onClick={onClose}
              disabled={isImporting}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SwitchModalProps {
  isOpen: boolean;
  bundle: BundleInfo | null;
  onClose: () => void;
  onConfirm: () => void;
}

const SwitchModal: React.FC<SwitchModalProps> = ({ isOpen, bundle, onClose, onConfirm }) => {
  if (!isOpen || !bundle) return null;

  const hasVersionMismatch = bundle.engineVersion !== '1.0.0'; // Current engine version

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="switch-modal-title">
      <div className="modal-container">
        <header className="modal-header">
          <h2 id="switch-modal-title" className="modal-title">Switch Story Bundle</h2>
          <button 
            className="modal-close"
            onClick={onClose}
            aria-label="Close switch dialog"
          >
            ✕
          </button>
        </header>

        <div className="modal-content">
          <div className="bundle-switch-info">
            <h3>Switching to: {bundle.name}</h3>
            <div className="bundle-details">
              <p><strong>Version:</strong> {bundle.version}</p>
              <p><strong>Author:</strong> {bundle.author}</p>
              <p><strong>Engine Version:</strong> {bundle.engineVersion}</p>
            </div>
          </div>

          {hasVersionMismatch && (
            <div className="version-warning" role="alert">
              <h4>⚠️ Version Compatibility Warning</h4>
              <p>
                This bundle was created for engine version {bundle.engineVersion}, but you're running version 1.0.0.
                The bundle may not work correctly.
              </p>
              <details>
                <summary>What this means</summary>
                <ul>
                  <li>Some features may not work as expected</li>
                  <li>You may experience crashes or errors</li>
                  <li>Save files might not be compatible</li>
                </ul>
              </details>
            </div>
          )}

          <div className="switch-warning">
            <h4>Before switching:</h4>
            <ul>
              <li>Your current game progress will be preserved</li>
              <li>You can switch back to other bundles at any time</li>
              <li>New game saves will be associated with this bundle</li>
            </ul>
          </div>

          <div className="switch-actions">
            <button
              className="btn btn-primary"
              onClick={onConfirm}
              aria-describedby="confirm-switch-desc"
            >
              {hasVersionMismatch ? 'Switch Anyway' : 'Switch Bundle'}
            </button>
            <div id="confirm-switch-desc" className="sr-only">
              Confirm switching to {bundle.name}
            </div>

            <button
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const BundlesScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const { loadContent } = useGameState();
  
  const [bundles, setBundles] = useState<BundleInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<BundleImportResult | null>(null);
  
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [bundleToSwitch, setBundleToSwitch] = useState<BundleInfo | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);

  const loadBundles = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const bundleService = BundleService.getInstance();
      const bundleList = await bundleService.listBundles();
      setBundles(bundleList);
    } catch (err) {
      setError(`Failed to load bundles: ${err}`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBundles();
  }, [loadBundles]);

  const switchToBundle = useCallback(async (bundle: BundleInfo) => {
    setIsSwitching(true);
    setError(null);
    try {
      const bundleService = BundleService.getInstance();
      await bundleService.switchBundle(bundle.folderName);

      // Resolve path and load content
      let bundlePath = '';
      try {
        const { appDataDir, join } = await import('@tauri-apps/api/path');
        const appData = await appDataDir();
        bundlePath = await join(appData, 'content', bundle.folderName);
      } catch {
        bundlePath = `/data/content/${bundle.folderName}`;
      }
      await loadContent(bundlePath);

      await loadBundles();
      setShowSwitchModal(false);
      setBundleToSwitch(null);
      setLocation('/');
    } catch (err) {
      setError(`Failed to switch bundle: ${err}`);
    } finally {
      setIsSwitching(false);
    }
  }, [loadContent, loadBundles, setLocation]);

  const handleImportResult = (result: BundleImportResult) => {
    setImportResult(result);
    if (result.success) {
      loadBundles(); // Refresh the list
      if (result.bundleInfo) {
        // Immediately switch to the newly imported bundle
        switchToBundle(result.bundleInfo).catch(console.error);
      }
    }
  };

  const handleSwitchBundle = (bundle: BundleInfo) => {
    setBundleToSwitch(bundle);
    setShowSwitchModal(true);
  };

  const confirmSwitchBundle = async () => {
    if (!bundleToSwitch) return;
    await switchToBundle(bundleToSwitch);
  };

  const handleDeleteBundle = async (bundle: BundleInfo) => {
    if (!confirm(`Are you sure you want to delete "${bundle.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      const bundleService = BundleService.getInstance();
      await bundleService.deleteBundle(bundle.folderName);
      await loadBundles(); // Refresh the list
    } catch (err) {
      setError(`Failed to delete bundle: ${err}`);
    }
  };

  const handleBack = () => {
    setLocation('/');
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string): string => {
    if (dateString === 'unknown') return 'Unknown';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  return (
    <div className="screen bundles-screen">
      <header className="screen-header">
        <button 
          className="back-button"
          onClick={handleBack}
          aria-label="Go back to home screen"
        >
          ← Back
        </button>
        <div className="header-title">
          <h1>Story Bundles</h1>
          <p className="header-subtitle">
            Manage your interactive fiction collections
          </p>
        </div>
        <button
          className="btn btn-primary import-button"
          onClick={() => setShowImportModal(true)}
          aria-describedby="import-button-desc"
        >
          📥 Import Bundle
        </button>
        <div id="import-button-desc" className="sr-only">
          Import a new story bundle from a ZIP file
        </div>
      </header>

      <main className="bundles-content">
        {error && (
          <div className="error-banner" role="alert" aria-live="polite">
            <span className="error-icon" aria-hidden="true">⚠️</span>
            <span className="error-text">{error}</span>
            <button 
              className="error-dismiss"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}

        {importResult && (
          <div className={`import-result ${importResult.success ? 'success' : 'error'}`} role="status">
            {importResult.success ? (
              <div>
                <h3>✅ Bundle Imported Successfully</h3>
                <p>"{importResult.bundleInfo?.name}" has been added to your collection.</p>
                {importResult.bundleInfo && (
                  <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary"
                      onClick={() => switchToBundle(importResult.bundleInfo!)}
                      disabled={isSwitching}
                      aria-describedby="use-now-desc"
                    >
                      {isSwitching ? 'Switching...' : 'Use This Bundle Now'}
                    </button>
                    <div id="use-now-desc" className="sr-only">
                      Switch to the newly imported bundle and return to the home screen
                    </div>
                    <button
                      className="btn btn-secondary"
                      onClick={() => setLocation('/')}
                      aria-describedby="continue-home-desc"
                    >
                      Continue
                    </button>
                    <div id="continue-home-desc" className="sr-only">
                      Return to the home screen without switching bundles
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <h3>❌ Import Failed</h3>
                <ul>
                  {importResult.errors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
            )}
            <button 
              className="result-dismiss"
              onClick={() => setImportResult(null)}
              aria-label="Dismiss import result"
            >
              ✕
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <div className="loading-spinner" aria-hidden="true"></div>
            <p>Loading bundles...</p>
          </div>
        ) : bundles.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">📚</div>
            <h2>No Story Bundles</h2>
            <p>You don't have any story bundles installed yet.</p>
            <button
              className="btn btn-primary"
              onClick={() => setShowImportModal(true)}
            >
              Import Your First Bundle
            </button>
          </div>
        ) : (
          <div className="bundles-grid">
            {bundles.map((bundle) => (
              <article 
                key={bundle.folderName}
                className={`bundle-card ${bundle.isActive ? 'active' : ''} ${!bundle.isValid ? 'invalid' : ''}`}
                aria-labelledby={`bundle-title-${bundle.id}`}
              >
                <header className="bundle-card-header">
                  <div className="bundle-title-area">
                    <h3 id={`bundle-title-${bundle.id}`} className="bundle-title">
                      {bundle.name}
                    </h3>
                    <div className="bundle-badges">
                      {bundle.isActive && (
                        <span className="badge active-badge" aria-label="Currently active bundle">
                          Active
                        </span>
                      )}
                      {!bundle.isValid && (
                        <span className="badge error-badge" aria-label="Bundle has errors">
                          Invalid
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="bundle-meta">
                    <span className="bundle-version">v{bundle.version}</span>
                    <span className="bundle-author">by {bundle.author}</span>
                  </div>
                </header>

                <div className="bundle-description">
                  {bundle.description}
                </div>

                <div className="bundle-details">
                  <div className="detail-item">
                    <span className="detail-label">Engine:</span>
                    <span className="detail-value">{bundle.engineVersion}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Installed:</span>
                    <span className="detail-value">{formatDate(bundle.installDate)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Size:</span>
                    <span className="detail-value">{formatFileSize(bundle.size)}</span>
                  </div>
                </div>

                {!bundle.isValid && (
                  <div className="bundle-errors">
                    <h4>Errors:</h4>
                    <ul>
                      {bundle.errors.map((error, index) => (
                        <li key={index}>{error}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <footer className="bundle-actions">
                  {bundle.isValid && !bundle.isActive && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleSwitchBundle(bundle)}
                      disabled={isSwitching}
                      aria-describedby={`switch-desc-${bundle.id}`}
                    >
                      {isSwitching ? 'Switching...' : 'Switch To'}
                    </button>
                  )}
                  <div id={`switch-desc-${bundle.id}`} className="sr-only">
                    Switch to using {bundle.name} as your active story bundle
                  </div>

                  {bundle.isActive && (
                    <span className="active-indicator">
                      ✅ Currently Active
                    </span>
                  )}

                  <button
                    className="btn btn-danger btn-small"
                    onClick={() => handleDeleteBundle(bundle)}
                    disabled={bundle.isActive}
                    aria-describedby={`delete-desc-${bundle.id}`}
                  >
                    🗑️ Delete
                  </button>
                  <div id={`delete-desc-${bundle.id}`} className="sr-only">
                    Delete {bundle.name} from your collection
                  </div>
                </footer>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Import Modal */}
      <ImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImportResult}
      />

      {/* Switch Confirmation Modal */}
      <SwitchModal
        isOpen={showSwitchModal}
        bundle={bundleToSwitch}
        onClose={() => {
          setShowSwitchModal(false);
          setBundleToSwitch(null);
        }}
        onConfirm={confirmSwitchBundle}
      />
    </div>
  );
};

export default BundlesScreen;