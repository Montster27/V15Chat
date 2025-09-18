import { useState, useCallback } from 'react';
import { useBundleManager } from '../hooks/useBundleManager';
import { isTauri } from '../tauri/bridge';

interface BundleManagerDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface BundleStatsState {
  [dirName: string]: {
    totalFiles: number;
    totalSize: number;
    contentCounts: {
      arcs: number;
      storylets: number;
      clues: number;
      minigames: number;
    };
  } | null;
}

export default function BundleManagerDialog({ isOpen, onClose }: BundleManagerDialogProps) {
  const {
    bundles,
    activeDir,
    isLoading,
    error,
    refresh,
    setActive,
    deleteBundle,
    duplicateBundle,
    exportBundle,
    getBundleStats
  } = useBundleManager();

  const [bundleStats, setBundleStats] = useState<BundleStatsState>({});
  const [loadingStats, setLoadingStats] = useState<string | null>(null);
  const [operationInProgress, setOperationInProgress] = useState<string | null>(null);
  const [duplicateForm, setDuplicateForm] = useState<{
    sourceDirName: string;
    newId: string;
    newName: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const isTauriEnv = isTauri();

  // Format file size
  const formatFileSize = (bytes: number): string => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
  };

  // Format date
  const formatDate = (dateString: string): string => {
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return dateString;
    }
  };

  // Load bundle statistics
  const loadBundleStats = useCallback(async (dirName: string) => {
    if (bundleStats[dirName] !== undefined) return; // Already loaded or loading
    
    setBundleStats(prev => ({ ...prev, [dirName]: null }));
    setLoadingStats(dirName);
    
    try {
      const stats = await getBundleStats(dirName);
      setBundleStats(prev => ({ ...prev, [dirName]: stats }));
    } catch (error) {
      console.error(`Failed to load stats for ${dirName}:`, error);
      setBundleStats(prev => ({ ...prev, [dirName]: null }));
    } finally {
      setLoadingStats(null);
    }
  }, [getBundleStats, bundleStats]);

  // Handle set active
  const handleSetActive = async (dirName: string) => {
    if (!isTauriEnv) {
      alert('Set Active is only available in the desktop application');
      return;
    }

    setOperationInProgress(`setActive-${dirName}`);
    try {
      await setActive(dirName);
      // Success feedback could be added here
    } catch (error) {
      alert(`Failed to set active bundle: ${error instanceof Error ? error.message : error}`);
    } finally {
      setOperationInProgress(null);
    }
  };

  // Handle export
  const handleExport = async (dirName: string) => {
    if (!isTauriEnv) {
      alert('Export is only available in the desktop application');
      return;
    }

    setOperationInProgress(`export-${dirName}`);
    try {
      const exportPath = await exportBundle(dirName);
      alert(`Bundle exported successfully to:\n${exportPath}`);
    } catch (error) {
      alert(`Failed to export bundle: ${error instanceof Error ? error.message : error}`);
    } finally {
      setOperationInProgress(null);
    }
  };

  // Handle delete
  const handleDelete = async (dirName: string) => {
    if (!isTauriEnv) {
      alert('Delete is only available in the desktop application');
      return;
    }

    setOperationInProgress(`delete-${dirName}`);
    try {
      await deleteBundle(dirName);
      setConfirmDelete(null);
      // Success feedback could be added here
    } catch (error) {
      alert(`Failed to delete bundle: ${error instanceof Error ? error.message : error}`);
    } finally {
      setOperationInProgress(null);
    }
  };

  // Handle duplicate
  const handleDuplicate = async () => {
    if (!duplicateForm || !isTauriEnv) return;

    setOperationInProgress(`duplicate-${duplicateForm.sourceDirName}`);
    try {
      const newDirName = await duplicateBundle(
        duplicateForm.sourceDirName,
        duplicateForm.newId,
        duplicateForm.newName
      );
      setDuplicateForm(null);
      alert(`Bundle duplicated successfully as: ${newDirName}`);
    } catch (error) {
      alert(`Failed to duplicate bundle: ${error instanceof Error ? error.message : error}`);
    } finally {
      setOperationInProgress(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.4)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div className="panel" style={{
        padding: 24,
        minWidth: 800,
        maxWidth: 1000,
        maxHeight: '90vh',
        background: 'white',
        border: '2px solid var(--accent)',
        borderRadius: '8px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20
        }}>
          <h2 style={{ margin: 0 }}>📦 Bundle Manager</h2>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button 
              className="button"
              onClick={refresh}
              disabled={isLoading}
              style={{
                background: 'var(--accent)',
                color: 'white',
                fontSize: '14px'
              }}
            >
              {isLoading ? '🔄 Refreshing...' : '🔄 Refresh'}
            </button>
            <button 
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '18px',
                cursor: 'pointer',
                padding: '4px 8px'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div style={{
            background: 'var(--warn)',
            color: 'white',
            padding: '8px 12px',
            borderRadius: '4px',
            marginBottom: 16
          }}>
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Platform Warning */}
        {!isTauriEnv && (
          <div style={{
            background: '#fff9c4',
            border: '1px solid #f59e0b',
            borderRadius: '4px',
            padding: 12,
            marginBottom: 16,
            fontSize: '14px'
          }}>
            ⚠️ <strong>Web Mode:</strong> Bundle management features are limited. 
            Use the desktop application for full functionality.
          </div>
        )}

        {/* Bundle List */}
        <div style={{ 
          flex: 1, 
          overflow: 'auto',
          border: '1px solid var(--border)',
          borderRadius: '6px'
        }}>
          {bundles.length === 0 ? (
            <div style={{
              padding: 40,
              textAlign: 'center',
              color: 'var(--text-muted)'
            }}>
              {isLoading ? '🔄 Loading bundles...' : '📂 No bundles found'}
            </div>
          ) : (
            <div>
              {bundles.map((bundle, index) => (
                <div key={bundle.dirName} style={{
                  padding: 16,
                  borderBottom: index < bundles.length - 1 ? '1px solid var(--border-light)' : 'none',
                  background: bundle.isActive ? 'var(--bg-light)' : 'white'
                }}>
                  {/* Bundle Header */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    marginBottom: 12
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <h4 style={{ margin: 0, fontSize: '16px' }}>
                          {bundle.manifest.name}
                        </h4>
                        {bundle.isActive && (
                          <span style={{
                            background: 'var(--ok)',
                            color: 'white',
                            padding: '2px 6px',
                            borderRadius: '3px',
                            fontSize: '11px',
                            fontWeight: 'bold'
                          }}>
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div style={{
                        fontSize: '14px',
                        color: 'var(--text-muted)',
                        marginBottom: 4
                      }}>
                        ID: <code>{bundle.manifest.id}</code> • Version: <strong>{bundle.manifest.version}</strong>
                        {bundle.manifest.author && <> • Author: {bundle.manifest.author}</>}
                      </div>
                      {bundle.manifest.description && (
                        <div style={{
                          fontSize: '14px',
                          color: 'var(--text)',
                          marginBottom: 4
                        }}>
                          {bundle.manifest.description}
                        </div>
                      )}
                      <div style={{
                        fontSize: '12px',
                        color: 'var(--text-muted)'
                      }}>
                        Created: {formatDate(bundle.manifest.createdAt)} • 
                        Directory: <code>{bundle.dirName}</code>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                      {!bundle.isActive && (
                        <button
                          className="button"
                          onClick={() => handleSetActive(bundle.dirName)}
                          disabled={operationInProgress === `setActive-${bundle.dirName}` || !isTauriEnv}
                          title={!isTauriEnv ? 'Set Active is only available in desktop app' : 'Set as active bundle'}
                          style={{
                            background: 'var(--ok)',
                            color: 'white',
                            fontSize: '12px'
                          }}
                        >
                          {operationInProgress === `setActive-${bundle.dirName}` ? '⏳' : '✅'} Set Active
                        </button>
                      )}
                      
                      <button
                        className="button"
                        onClick={() => handleExport(bundle.dirName)}
                        disabled={operationInProgress === `export-${bundle.dirName}` || !isTauriEnv}
                        title={!isTauriEnv ? 'Export is only available in desktop app' : 'Export bundle as ZIP'}
                        style={{
                          background: 'var(--accent)',
                          color: 'white',
                          fontSize: '12px'
                        }}
                      >
                        {operationInProgress === `export-${bundle.dirName}` ? '⏳' : '📤'} Export
                      </button>

                      <button
                        className="button"
                        onClick={() => setDuplicateForm({
                          sourceDirName: bundle.dirName,
                          newId: `${bundle.manifest.id}-copy`,
                          newName: `${bundle.manifest.name} (Copy)`
                        })}
                        disabled={!isTauriEnv}
                        title={!isTauriEnv ? 'Duplicate is only available in desktop app' : 'Duplicate bundle'}
                        style={{
                          background: 'var(--border)',
                          color: 'white',
                          fontSize: '12px'
                        }}
                      >
                        📋 Duplicate
                      </button>

                      {!bundle.isActive && (
                        <button
                          className="button"
                          onClick={() => setConfirmDelete(bundle.dirName)}
                          disabled={!isTauriEnv}
                          title={!isTauriEnv ? 'Delete is only available in desktop app' : 'Delete bundle'}
                          style={{
                            background: 'var(--warn)',
                            color: 'white',
                            fontSize: '12px'
                          }}
                        >
                          🗑️ Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bundle Stats */}
                  <div style={{
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                    background: 'var(--bg-light)',
                    padding: 8,
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }} onClick={() => loadBundleStats(bundle.dirName)}>
                    {loadingStats === bundle.dirName ? (
                      '⏳ Loading statistics...'
                    ) : bundleStats[bundle.dirName] ? (
                      <div style={{ display: 'flex', gap: 16 }}>
                        <span>📁 {bundleStats[bundle.dirName]!.totalFiles} files</span>
                        <span>💾 {formatFileSize(bundleStats[bundle.dirName]!.totalSize)}</span>
                        <span>📖 {bundleStats[bundle.dirName]!.contentCounts.arcs} arcs</span>
                        <span>📝 {bundleStats[bundle.dirName]!.contentCounts.storylets} storylets</span>
                        <span>🔍 {bundleStats[bundle.dirName]!.contentCounts.clues} clues</span>
                        <span>🎮 {bundleStats[bundle.dirName]!.contentCounts.minigames} minigames</span>
                      </div>
                    ) : (
                      '📊 Click to load statistics...'
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Duplicate Bundle Modal */}
      {duplicateForm && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1001
        }}>
          <div className="panel" style={{
            padding: 20,
            minWidth: 400,
            background: 'white',
            border: '2px solid var(--accent)',
            borderRadius: '8px'
          }}>
            <h3 style={{ margin: '0 0 16px 0' }}>Duplicate Bundle</h3>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                New Bundle ID
              </label>
              <input
                type="text"
                value={duplicateForm.newId}
                onChange={(e) => setDuplicateForm({ ...duplicateForm, newId: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid var(--border)',
                  borderRadius: '4px'
                }}
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                New Bundle Name
              </label>
              <input
                type="text"
                value={duplicateForm.newName}
                onChange={(e) => setDuplicateForm({ ...duplicateForm, newName: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid var(--border)',
                  borderRadius: '4px'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button
                className="button"
                onClick={() => setDuplicateForm(null)}
                style={{ background: 'var(--border)', color: 'white' }}
              >
                Cancel
              </button>
              <button
                className="button"
                onClick={handleDuplicate}
                disabled={!duplicateForm.newId || !duplicateForm.newName || operationInProgress?.startsWith('duplicate')}
                style={{ background: 'var(--ok)', color: 'white' }}
              >
                {operationInProgress?.startsWith('duplicate') ? 'Duplicating...' : 'Duplicate'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1001
        }}>
          <div className="panel" style={{
            padding: 20,
            minWidth: 400,
            background: 'white',
            border: '2px solid var(--warn)',
            borderRadius: '8px'
          }}>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--warn)' }}>⚠️ Delete Bundle</h3>
            <p style={{ margin: '0 0 16px 0' }}>
              Are you sure you want to delete the bundle <strong>{confirmDelete}</strong>?
              This action cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button
                className="button"
                onClick={() => setConfirmDelete(null)}
                style={{ background: 'var(--border)', color: 'white' }}
              >
                Cancel
              </button>
              <button
                className="button"
                onClick={() => handleDelete(confirmDelete)}
                disabled={operationInProgress === `delete-${confirmDelete}`}
                style={{ background: 'var(--warn)', color: 'white' }}
              >
                {operationInProgress === `delete-${confirmDelete}` ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}