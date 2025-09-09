import { useState, useEffect } from 'react';
import { publishService, type PublishResult, type DryRunResult, type BundleExportOptions } from '../services/PublishService';
import { open } from '@tauri-apps/plugin-shell';
import { appDataDir, join } from '@tauri-apps/api/path';

interface BundleExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type OperationType = 'none' | 'dryRun' | 'publish';

interface ErrorGroup {
  category: string;
  errors: Array<{
    message: string;
    itemId?: string;
    itemType?: 'arc' | 'storylet' | 'clue' | 'minigame';
  }>;
}

export default function BundleExportDialog({ isOpen, onClose }: BundleExportDialogProps) {
  const [options, setOptions] = useState<BundleExportOptions>({
    bundleId: 'story-bundle',
    bundleName: 'Story Bundle',
    version: '1.0.0',
    description: '',
    author: ''
  });
  const [operation, setOperation] = useState<OperationType>('none');
  const [dryRunResult, setDryRunResult] = useState<DryRunResult | null>(null);
  const [publishResult, setPublishResult] = useState<PublishResult | null>(null);
  const [errorGroups, setErrorGroups] = useState<ErrorGroup[]>([]);

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (isOpen) {
      setOperation('none');
      setDryRunResult(null);
      setPublishResult(null);
      setErrorGroups([]);
    }
  }, [isOpen]);

  const handleDryRun = async () => {
    setOperation('dryRun');
    setDryRunResult(null);
    setPublishResult(null);
    setErrorGroups([]);

    try {
      const result = await publishService.dryRun(options);
      setDryRunResult(result);
      
      if (!result.ok && result.errors) {
        setErrorGroups(groupErrors(result.errors));
      }
    } catch (error) {
      setDryRunResult({
        ok: false,
        errors: [error instanceof Error ? error.message : 'Unknown error']
      });
      setErrorGroups(groupErrors([error instanceof Error ? error.message : 'Unknown error']));
    } finally {
      setOperation('none');
    }
  };

  const handlePublish = async () => {
    setOperation('publish');
    setDryRunResult(null);
    setPublishResult(null);
    setErrorGroups([]);

    try {
      const result = await publishService.publish(options);
      setPublishResult(result);
      
      if (!result.ok && result.errors) {
        setErrorGroups(groupErrors(result.errors));
      }
    } catch (error) {
      setPublishResult({
        ok: false,
        errors: [error instanceof Error ? error.message : 'Unknown error']
      });
      setErrorGroups(groupErrors([error instanceof Error ? error.message : 'Unknown error']));
    } finally {
      setOperation('none');
    }
  };

  const groupErrors = (errors: string[]): ErrorGroup[] => {
    const groups: Record<string, ErrorGroup> = {};

    errors.forEach(error => {
      let category = 'General Errors';
      let itemId: string | undefined;
      let itemType: 'arc' | 'storylet' | 'clue' | 'minigame' | undefined;

      // Parse error messages to extract item references and categorize
      if (error.includes('references non-existent')) {
        category = 'Broken References';
        
        // Extract item IDs from error messages
        const arcMatch = error.match(/Arc '([^']+)'/);
        const storyletMatch = error.match(/Storylet '([^']+)'/);
        const clueMatch = error.match(/Clue '([^']+)'/);
        const minigameMatch = error.match(/MiniGame '([^']+)'/);
        
        if (arcMatch) { itemId = arcMatch[1]; itemType = 'arc'; }
        else if (storyletMatch) { itemId = storyletMatch[1]; itemType = 'storylet'; }
        else if (clueMatch) { itemId = clueMatch[1]; itemType = 'clue'; }
        else if (minigameMatch) { itemId = minigameMatch[1]; itemType = 'minigame'; }
      } else if (error.includes('cannot be empty') || error.includes('required')) {
        category = 'Missing Required Fields';
      } else if (error.includes('Failed to') || error.includes('directory') || error.includes('file')) {
        category = 'File System Errors';
      }

      if (!groups[category]) {
        groups[category] = { category, errors: [] };
      }

      groups[category].errors.push({
        message: error,
        itemId,
        itemType
      });
    });

    return Object.values(groups);
  };

  const handleJumpToItem = (itemId: string, itemType: string) => {
    // Import stores dynamically to avoid circular dependencies
    const jumpToItem = async () => {
      try {
        switch (itemType) {
          case 'arc':
            const { useArcs } = await import('../store/arcs');
            useArcs.getState().setCurrent(itemId);
            break;
          case 'storylet':
            const { useStorylets } = await import('../store/storylets');
            useStorylets.getState().setSelected(itemId);
            break;
          case 'clue':
            // Clue store doesn't have a setSelected method, so just log for now
            console.log(`Navigate to clue: ${itemId}`);
            alert(`Jump to clue: ${itemId}\n\nThis would open the clues panel and highlight the item.`);
            return;
          case 'minigame':
            // MiniGame store doesn't have selection methods, so just log for now
            console.log(`Navigate to minigame: ${itemId}`);
            alert(`Jump to minigame: ${itemId}\n\nThis would open the minigames panel and highlight the item.`);
            return;
        }
        
        // Close the dialog to let user see the selected item
        onClose();
        
        // Show a brief success message
        setTimeout(() => {
          alert(`Navigated to ${itemType}: ${itemId}`);
        }, 100);
        
      } catch (error) {
        console.error('Failed to jump to item:', error);
        alert(`Failed to navigate to ${itemType}: ${itemId}`);
      }
    };
    
    jumpToItem();
  };

  const handleOpenBundleFolder = async () => {
    if (!publishResult?.ok || !publishResult.bundleDir) return;

    try {
      const appDir = await appDataDir();
      const bundlePath = await join(appDir, 'content', publishResult.bundleDir);
      await open(bundlePath);
    } catch (error) {
      console.error('Failed to open bundle folder:', error);
      alert('Failed to open bundle folder');
    }
  };

  const formatFileSize = (sizeBytes: number): string => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = sizeBytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`;
  };

  const getFileSize = (content: string): number => {
    return new Blob([content]).size;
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
        minWidth: 600,
        maxWidth: 800,
        maxHeight: '80vh',
        background: 'white',
        border: '2px solid var(--accent)',
        borderRadius: '8px',
        overflow: 'auto'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20
        }}>
          <h2 style={{ margin: 0 }}>📦 Export Bundle</h2>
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

        {/* Bundle Options */}
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 12px 0' }}>Bundle Configuration</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                Bundle ID *
              </label>
              <input
                type="text"
                value={options.bundleId}
                onChange={(e) => setOptions({ ...options, bundleId: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid var(--border)',
                  borderRadius: '4px'
                }}
                placeholder="story-bundle"
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                Bundle Name *
              </label>
              <input
                type="text"
                value={options.bundleName}
                onChange={(e) => setOptions({ ...options, bundleName: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid var(--border)',
                  borderRadius: '4px'
                }}
                placeholder="My Story Bundle"
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                Version *
              </label>
              <input
                type="text"
                value={options.version}
                onChange={(e) => setOptions({ ...options, version: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid var(--border)',
                  borderRadius: '4px'
                }}
                placeholder="1.0.0"
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
                Author
              </label>
              <input
                type="text"
                value={options.author}
                onChange={(e) => setOptions({ ...options, author: e.target.value })}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid var(--border)',
                  borderRadius: '4px'
                }}
                placeholder="Author Name"
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label style={{ display: 'block', marginBottom: 4, fontWeight: 500 }}>
              Description
            </label>
            <textarea
              value={options.description}
              onChange={(e) => setOptions({ ...options, description: e.target.value })}
              style={{
                width: '100%',
                padding: '8px',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                resize: 'vertical',
                minHeight: '60px'
              }}
              placeholder="Brief description of your story bundle"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{
          display: 'flex',
          gap: 12,
          marginBottom: 24
        }}>
          <button 
            className="button"
            onClick={handleDryRun}
            disabled={operation !== 'none' || !options.bundleId || !options.bundleName || !options.version}
            style={{
              background: operation === 'dryRun' ? 'var(--border)' : 'var(--accent)',
              color: 'white',
              flex: 1
            }}
          >
            {operation === 'dryRun' ? '🔍 Validating...' : '🔍 Dry Run (Validate Only)'}
          </button>
          <button 
            className="button"
            onClick={handlePublish}
            disabled={operation !== 'none' || !options.bundleId || !options.bundleName || !options.version}
            style={{
              background: operation === 'publish' ? 'var(--border)' : 'var(--ok)',
              color: 'white',
              flex: 1
            }}
          >
            {operation === 'publish' ? '📤 Publishing...' : '📤 Publish Bundle'}
          </button>
        </div>

        {/* Results Panel */}
        {(dryRunResult || publishResult) && (
          <div style={{
            border: '1px solid var(--border)',
            borderRadius: '6px',
            padding: 16,
            background: 'var(--bg-light)'
          }}>
            <h3 style={{ margin: '0 0 12px 0' }}>Results</h3>
            
            {/* Success Results */}
            {((dryRunResult?.ok) || (publishResult?.ok)) && (
              <div>
                <div style={{
                  background: 'var(--ok)',
                  color: 'white',
                  padding: '8px 12px',
                  borderRadius: '4px',
                  marginBottom: 16
                }}>
                  <strong>✅ {publishResult?.ok ? 'Bundle Published Successfully!' : 'Validation Passed!'}</strong>
                  {publishResult?.message && (
                    <div style={{ fontSize: '14px', marginTop: 4, opacity: 0.9 }}>
                      {publishResult.message}
                    </div>
                  )}
                </div>

                {/* File List */}
                {(dryRunResult?.files || publishResult?.manifest) && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ margin: '0 0 8px 0' }}>Generated Files:</h4>
                    <div style={{ background: 'white', border: '1px solid var(--border)', borderRadius: '4px' }}>
                      {dryRunResult?.files && Object.entries(dryRunResult.files).map(([filename, content]) => (
                        <div key={filename} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          borderBottom: '1px solid var(--border-light)',
                          fontSize: '14px'
                        }}>
                          <span>📄 {filename}</span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {formatFileSize(getFileSize(content))}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bundle Path and Actions */}
                {publishResult?.ok && publishResult.bundleDir && (
                  <div style={{
                    background: 'white',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    padding: 12
                  }}>
                    <div style={{ marginBottom: 8 }}>
                      <strong>Bundle Location:</strong>
                    </div>
                    <code style={{
                      background: 'var(--bg-light)',
                      padding: '4px 8px',
                      borderRadius: '3px',
                      fontSize: '12px',
                      display: 'block',
                      marginBottom: 8
                    }}>
                      {publishResult.bundleDir}
                    </code>
                    <button
                      className="button"
                      onClick={handleOpenBundleFolder}
                      style={{
                        background: 'var(--accent)',
                        color: 'white',
                        fontSize: '14px'
                      }}
                    >
                      📂 Open Bundle Folder
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Error Results */}
            {((!dryRunResult?.ok && dryRunResult) || (!publishResult?.ok && publishResult)) && (
              <div>
                <div style={{
                  background: 'var(--warn)',
                  color: 'white',
                  padding: '8px 12px',
                  borderRadius: '4px',
                  marginBottom: 16
                }}>
                  <strong>❌ {publishResult ? 'Publishing Failed' : 'Validation Failed'}</strong>
                </div>

                {/* Grouped Errors */}
                {errorGroups.length > 0 && (
                  <div>
                    {errorGroups.map((group, groupIndex) => (
                      <div key={groupIndex} style={{ marginBottom: 16 }}>
                        <h4 style={{
                          margin: '0 0 8px 0',
                          color: 'var(--warn)',
                          fontSize: '16px'
                        }}>
                          {group.category} ({group.errors.length})
                        </h4>
                        <div style={{
                          background: 'white',
                          border: '1px solid var(--warn)',
                          borderRadius: '4px',
                          overflow: 'hidden'
                        }}>
                          {group.errors.map((error, errorIndex) => (
                            <div key={errorIndex} style={{
                              padding: '8px 12px',
                              borderBottom: errorIndex < group.errors.length - 1 ? '1px solid var(--border-light)' : 'none',
                              fontSize: '14px'
                            }}>
                              <div style={{ marginBottom: error.itemId ? 4 : 0 }}>
                                {error.message}
                              </div>
                              {error.itemId && error.itemType && (
                                <button
                                  onClick={() => handleJumpToItem(error.itemId!, error.itemType!)}
                                  style={{
                                    background: 'var(--accent)',
                                    color: 'white',
                                    border: 'none',
                                    padding: '4px 8px',
                                    borderRadius: '3px',
                                    fontSize: '12px',
                                    cursor: 'pointer'
                                  }}
                                >
                                  🎯 Jump to {error.itemType}: {error.itemId}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Validation Warnings */}
            {(dryRunResult?.validation?.warnings && dryRunResult.validation.warnings.length > 0) && (
              <div style={{ marginTop: 16 }}>
                <h4 style={{ margin: '0 0 8px 0', color: 'var(--warn)' }}>
                  ⚠️ Warnings ({dryRunResult.validation.warnings.length})
                </h4>
                <div style={{
                  background: '#fff9c4',
                  border: '1px solid #f59e0b',
                  borderRadius: '4px',
                  padding: 8
                }}>
                  {dryRunResult.validation.warnings.map((warning, index) => (
                    <div key={index} style={{
                      fontSize: '14px',
                      marginBottom: index < dryRunResult.validation!.warnings!.length - 1 ? 4 : 0
                    }}>
                      • {warning}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}