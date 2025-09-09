import React, { useState, useEffect } from 'react';
import { bundleService, BundleInfo, ImportResult } from '../services/BundleService';
import { open } from '@tauri-apps/plugin-dialog';

interface BundleManagerProps {
  onBundleChanged?: () => void;
}

export const BundleManager: React.FC<BundleManagerProps> = ({ onBundleChanged }) => {
  const [bundles, setBundles] = useState<BundleInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadBundles = async () => {
    try {
      setLoading(true);
      await bundleService.initialize();
      const bundleList = await bundleService.listBundles();
      setBundles(bundleList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bundles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBundles();
  }, []);

  const handleImportBundle = async () => {
    try {
      const selected = await open({
        title: 'Import Story Bundle',
        filters: [{
          name: 'ZIP files',
          extensions: ['zip']
        }],
        multiple: false
      });

      if (!selected) return;

      setImporting(true);
      setError(null);
      setMessage('Importing bundle...');

      const result: ImportResult = await bundleService.importBundle(selected as string);
      
      if (result.success) {
        setMessage(result.message);
        await loadBundles();
        onBundleChanged?.();
      } else {
        setError(result.error || result.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleSwitchBundle = async (folderName: string) => {
    try {
      setError(null);
      await bundleService.switchBundle(folderName);
      await loadBundles();
      setMessage('Bundle activated');
      onBundleChanged?.();
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch bundle');
    }
  };

  const handleDeleteBundle = async (folderName: string, bundleName: string) => {
    if (!confirm(`Are you sure you want to delete "${bundleName}"? This cannot be undone.`)) {
      return;
    }

    try {
      setError(null);
      await bundleService.deleteBundle(folderName);
      await loadBundles();
      setMessage('Bundle deleted');
      onBundleChanged?.();
      setTimeout(() => setMessage(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete bundle');
    }
  };

  if (loading) {
    return (
      <div className="bundle-manager">
        <div className="loading">Loading bundles...</div>
      </div>
    );
  }

  return (
    <div className="bundle-manager">
      <div className="bundle-header">
        <h3>Story Bundles</h3>
        <button 
          onClick={handleImportBundle} 
          disabled={importing}
          className="import-btn"
        >
          {importing ? 'Importing...' : 'Import Bundle'}
        </button>
      </div>

      {error && (
        <div className="error-message">
          ❌ {error}
        </div>
      )}

      {message && (
        <div className="success-message">
          ✅ {message}
        </div>
      )}

      <div className="bundle-list">
        {bundles.length === 0 ? (
          <div className="no-bundles">
            No bundles installed. Import a story bundle to get started.
          </div>
        ) : (
          bundles.map((bundle) => (
            <div 
              key={bundle.folderName} 
              className={`bundle-item ${bundle.isActive ? 'active' : ''}`}
            >
              <div className="bundle-info">
                <div className="bundle-name">
                  {bundle.manifest.name}
                  {bundle.isActive && <span className="active-badge">ACTIVE</span>}
                </div>
                <div className="bundle-details">
                  <span>v{bundle.manifest.version}</span>
                  {bundle.manifest.author && <span>by {bundle.manifest.author}</span>}
                </div>
                {bundle.manifest.description && (
                  <div className="bundle-description">
                    {bundle.manifest.description}
                  </div>
                )}
                <div className="bundle-meta">
                  Created: {new Date(bundle.manifest.createdAt).toLocaleDateString()}
                </div>
              </div>
              <div className="bundle-actions">
                {!bundle.isActive && (
                  <button 
                    onClick={() => handleSwitchBundle(bundle.folderName)}
                    className="activate-btn"
                  >
                    Activate
                  </button>
                )}
                <button 
                  onClick={() => handleDeleteBundle(bundle.folderName, bundle.manifest.name)}
                  className="delete-btn"
                  disabled={bundle.isActive}
                  title={bundle.isActive ? "Cannot delete active bundle" : "Delete bundle"}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        .bundle-manager {
          padding: 20px;
          max-width: 800px;
          margin: 0 auto;
        }

        .bundle-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .bundle-header h3 {
          margin: 0;
          color: #333;
        }

        .import-btn {
          background: #007acc;
          color: white;
          border: none;
          padding: 10px 16px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }

        .import-btn:hover {
          background: #005a9e;
        }

        .import-btn:disabled {
          background: #ccc;
          cursor: not-allowed;
        }

        .error-message {
          background: #fee;
          color: #c33;
          padding: 12px;
          border-radius: 6px;
          margin-bottom: 16px;
          border-left: 4px solid #e66;
        }

        .success-message {
          background: #efe;
          color: #3a3;
          padding: 12px;
          border-radius: 6px;
          margin-bottom: 16px;
          border-left: 4px solid #6e6;
        }

        .loading {
          text-align: center;
          color: #666;
          padding: 40px;
        }

        .no-bundles {
          text-align: center;
          color: #666;
          padding: 40px;
          background: #f9f9f9;
          border-radius: 8px;
          border: 2px dashed #ddd;
        }

        .bundle-list {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .bundle-item {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding: 16px;
          border: 1px solid #ddd;
          border-radius: 8px;
          background: white;
          transition: all 0.2s;
        }

        .bundle-item:hover {
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .bundle-item.active {
          border-color: #007acc;
          background: #f0f8ff;
        }

        .bundle-info {
          flex: 1;
        }

        .bundle-name {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 18px;
          font-weight: 600;
          color: #333;
          margin-bottom: 8px;
        }

        .active-badge {
          background: #007acc;
          color: white;
          font-size: 12px;
          padding: 4px 8px;
          border-radius: 12px;
          font-weight: 500;
        }

        .bundle-details {
          display: flex;
          gap: 16px;
          font-size: 14px;
          color: #666;
          margin-bottom: 8px;
        }

        .bundle-description {
          font-size: 14px;
          color: #555;
          margin-bottom: 8px;
          line-height: 1.4;
        }

        .bundle-meta {
          font-size: 12px;
          color: #999;
        }

        .bundle-actions {
          display: flex;
          gap: 8px;
          flex-shrink: 0;
        }

        .activate-btn {
          background: #28a745;
          color: white;
          border: none;
          padding: 8px 12px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }

        .activate-btn:hover {
          background: #218838;
        }

        .delete-btn {
          background: #dc3545;
          color: white;
          border: none;
          padding: 8px 12px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }

        .delete-btn:hover {
          background: #c82333;
        }

        .delete-btn:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};