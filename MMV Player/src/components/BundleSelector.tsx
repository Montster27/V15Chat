import React, { useState } from 'react';
import { useBundles } from '../hooks/useBundles';
import type { PlayerBundleInfo } from '../services/BundleService';

interface BundleSelectorProps {
  onBundleSelect?: (bundle: PlayerBundleInfo) => void;
  className?: string;
  showActiveIndicator?: boolean;
  showDescription?: boolean;
  compact?: boolean;
}

const BundleSelector: React.FC<BundleSelectorProps> = ({
  onBundleSelect,
  className = '',
  showActiveIndicator = true,
  showDescription = true,
  compact = false,
}) => {
  const {
    bundles,
    activeBundleDirName,
    loading,
    error,
    selectBundle,
    getBundleDisplayName,
    getBundleDescription,
    getBundleAuthor,
    getBundleVersion,
    clearError,
  } = useBundles();

  const [selecting, setSelecting] = useState<string | null>(null);

  const handleBundleSelect = async (bundle: PlayerBundleInfo) => {
    if (selecting || bundle.dirName === activeBundleDirName) return;

    setSelecting(bundle.dirName);
    
    try {
      await selectBundle(bundle.dirName);
      onBundleSelect?.(bundle);
    } catch (error) {
      console.error('Failed to select bundle:', error);
      // Error is handled by the hook
    } finally {
      setSelecting(null);
    }
  };

  if (loading) {
    return (
      <div className={`bundle-selector loading ${className}`}>
        <div className="bundle-selector-loading" role="status" aria-live="polite">
          <div className="loading-spinner" aria-hidden="true"></div>
          <span>Loading story bundles...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bundle-selector error ${className}`}>
        <div className="bundle-selector-error" role="alert">
          <span className="error-icon" aria-hidden="true">⚠️</span>
          <span className="error-text">{error}</span>
          <button 
            className="error-dismiss"
            onClick={clearError}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      </div>
    );
  }

  if (bundles.length === 0) {
    return (
      <div className={`bundle-selector empty ${className}`}>
        <div className="bundle-selector-empty">
          <div className="empty-icon" aria-hidden="true">📚</div>
          <h3>No Story Bundles Found</h3>
          <p>No story bundles are available. Import some bundles to get started.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bundle-selector ${compact ? 'compact' : ''} ${className}`}>
      <div className="bundle-selector-header">
        <h3>Available Stories</h3>
        <span className="bundle-count">{bundles.length} bundle{bundles.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="bundle-list" role="list">
        {bundles.map((bundle) => {
          const isActive = bundle.dirName === activeBundleDirName;
          const isSelecting = selecting === bundle.dirName;
          const displayName = getBundleDisplayName(bundle);
          const description = getBundleDescription(bundle);
          const author = getBundleAuthor(bundle);
          const version = getBundleVersion(bundle);

          return (
            <div
              key={bundle.dirName}
              className={`bundle-item ${isActive ? 'active' : ''} ${isSelecting ? 'selecting' : ''}`}
              role="listitem"
            >
              <button
                className="bundle-button"
                onClick={() => handleBundleSelect(bundle)}
                disabled={isActive || isSelecting}
                aria-describedby={`bundle-desc-${bundle.dirName}`}
                aria-pressed={isActive}
              >
                <div className="bundle-main">
                  <div className="bundle-header">
                    <h4 className="bundle-name">{displayName}</h4>
                    <div className="bundle-meta">
                      {showActiveIndicator && isActive && (
                        <span className="bundle-active-badge" aria-label="Currently active">
                          ✅ Active
                        </span>
                      )}
                      {isSelecting && (
                        <span className="bundle-selecting-spinner" aria-label="Selecting bundle">
                          ⏳
                        </span>
                      )}
                      {!compact && (
                        <span className="bundle-version">v{version}</span>
                      )}
                    </div>
                  </div>

                  {!compact && (
                    <div className="bundle-author">by {author}</div>
                  )}

                  {showDescription && !compact && description && description !== 'No description available' && (
                    <div className="bundle-description">
                      {description.length > 120 ? `${description.substring(0, 120)}...` : description}
                    </div>
                  )}
                </div>

                {!isActive && !isSelecting && (
                  <div className="bundle-select-hint" aria-hidden="true">
                    Click to select
                  </div>
                )}
              </button>

              <div id={`bundle-desc-${bundle.dirName}`} className="sr-only">
                Story bundle: {displayName} by {author}, version {version}.
                {description && ` Description: ${description}`}
                {isActive ? ' Currently active.' : ' Click to make this the active story bundle.'}
              </div>
            </div>
          );
        })}
      </div>

      {compact && activeBundleDirName && (
        <div className="bundle-selector-active-info">
          <span className="active-label">Active:</span>
          <span className="active-bundle">
            {getBundleDisplayName(bundles.find(b => b.dirName === activeBundleDirName) || {} as PlayerBundleInfo)}
          </span>
        </div>
      )}
    </div>
  );
};

export default BundleSelector;