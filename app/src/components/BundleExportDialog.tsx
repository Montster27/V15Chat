import { useState, useEffect } from 'react';
import { PublishService, type BundleCreateOptions, type BundleCreateResult } from '../services/PublishService';
import { ValidationFixer, type ValidationReport, type FixReport } from '../services/ValidationFixer';
import { isTauri } from '../tauri/bridge';
import { shellPlugin } from '../tauri/bridge';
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
  const [options, setOptions] = useState<BundleCreateOptions>({
    bundleId: 'story-bundle',
    name: 'Story Bundle',
    version: '1.0.0',
    description: '',
    author: ''
  });
  const [operation, setOperation] = useState<OperationType>('none');
  const [result, setResult] = useState<BundleCreateResult | null>(null);
  const [errorGroups, setErrorGroups] = useState<ErrorGroup[]>([]);
  const [validationReport, setValidationReport] = useState<ValidationReport | null>(null);
  const [isCheckingValidation, setIsCheckingValidation] = useState(false);
  const [isFixingErrors, setIsFixingErrors] = useState(false);
  const [fixReport, setFixReport] = useState<FixReport | null>(null);
  const isTauriEnv = isTauri();

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (isOpen) {
      setOperation('none');
      setResult(null);
      setErrorGroups([]);
      setValidationReport(null);
      setFixReport(null);
    }
  }, [isOpen]);
  
  // Automatically check validation when dialog opens
  useEffect(() => {
    if (isOpen && !validationReport) {
      const checkValidation = async () => {
        setIsCheckingValidation(true);
        try {
          const report = await ValidationFixer.checkValidationErrors();
          setValidationReport(report);
        } catch (error) {
          console.error('Failed to check validation:', error);
        } finally {
          setIsCheckingValidation(false);
        }
      };
      checkValidation();
    }
  }, [isOpen, validationReport]);

  const handleDryRun = async () => {
    setOperation('dryRun');
    setResult(null);
    setErrorGroups([]);

    try {
      const bundleResult = await PublishService.createBundle({
        ...options,
        dryRun: true
      });
      setResult(bundleResult);
      
      if (!bundleResult.success) {
        setErrorGroups(groupBundleErrors(bundleResult.errors));
      }
    } catch (error) {
      const errorResult: BundleCreateResult = {
        success: false,
        bundleId: options.bundleId,
        errors: [{
          category: 'System',
          items: [error instanceof Error ? error.message : 'Unknown error']
        }],
        warnings: []
      };
      setResult(errorResult);
      setErrorGroups(groupBundleErrors(errorResult.errors));
    } finally {
      setOperation('none');
    }
  };

  const handlePublish = async () => {
    if (!isTauriEnv) {
      alert('Publishing is only available in the desktop application');
      return;
    }

    setOperation('publish');
    setResult(null);
    setErrorGroups([]);

    try {
      const bundleResult = await PublishService.createBundle(options);
      setResult(bundleResult);
      
      if (!bundleResult.success) {
        setErrorGroups(groupBundleErrors(bundleResult.errors));
      }
    } catch (error) {
      const errorResult: BundleCreateResult = {
        success: false,
        bundleId: options.bundleId,
        errors: [{
          category: 'System',
          items: [error instanceof Error ? error.message : 'Unknown error']
        }],
        warnings: []
      };
      setResult(errorResult);
      setErrorGroups(groupBundleErrors(errorResult.errors));
    } finally {
      setOperation('none');
    }
  };

  const groupBundleErrors = (errors: Array<{ category: string; items: string[] }>): ErrorGroup[] => {
    return errors.map(errorGroup => ({
      category: errorGroup.category,
      errors: errorGroup.items.map(item => {
        let itemId: string | undefined;
        let itemType: 'arc' | 'storylet' | 'clue' | 'minigame' | undefined;

        // Parse error messages to extract item references
        if (item.includes('references non-existent')) {
          // Extract item IDs from error messages
          const arcMatch = item.match(/Arc '([^']+)'/);
          const storyletMatch = item.match(/Storylet '([^']+)'/);
          const clueMatch = item.match(/Clue '([^']+)'/);
          const minigameMatch = item.match(/MiniGame '([^']+)'/);
          
          if (arcMatch) { itemId = arcMatch[1]; itemType = 'arc'; }
          else if (storyletMatch) { itemId = storyletMatch[1]; itemType = 'storylet'; }
          else if (clueMatch) { itemId = clueMatch[1]; itemType = 'clue'; }
          else if (minigameMatch) { itemId = minigameMatch[1]; itemType = 'minigame'; }
        }

        return {
          message: item,
          itemId,
          itemType
        };
      })
    }));
  };

  const handleCheckValidation = async () => {
    setIsCheckingValidation(true);
    setValidationReport(null);
    setFixReport(null);
    
    try {
      const report = await ValidationFixer.checkValidationErrors();
      setValidationReport(report);
    } catch (error) {
      console.error('Failed to check validation:', error);
      alert('Failed to check validation: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsCheckingValidation(false);
    }
  };

  const handleFixErrors = async () => {
    setIsFixingErrors(true);
    setFixReport(null);
    
    try {
      const report = await ValidationFixer.fixAllErrors();
      setFixReport(report);
      
      // Re-check validation after fixing
      if (report.fixed > 0) {
        await handleCheckValidation();
      }
    } catch (error) {
      console.error('Failed to fix errors:', error);
      alert('Failed to fix errors: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsFixingErrors(false);
    }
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
    if (!result?.success || !result.bundleDir) return;

    try {
      const shell = await shellPlugin();
      await shell.open(result.bundleDir);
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
      zIndex: 10000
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

        {/* Validation Check Section */}
        {validationReport && (
          <div style={{
            marginBottom: 24,
            padding: 16,
            background: validationReport.summary.total === 0 ? 'var(--pastel-mint)' : 'var(--pastel-peach)',
            borderRadius: '8px',
            border: `2px solid ${validationReport.summary.total === 0 ? 'var(--ok)' : 'var(--warn)'}`
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>
                {validationReport.summary.total === 0 ? '✅ Validation Passed' : '⚠️ Validation Issues Found'}
              </h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="button"
                  onClick={handleCheckValidation}
                  disabled={isCheckingValidation}
                  style={{
                    padding: '6px 12px',
                    fontSize: '14px',
                    background: 'white',
                    border: '1px solid var(--border)'
                  }}
                >
                  {isCheckingValidation ? '🔄 Checking...' : '🔄 Re-check'}
                </button>
                {validationReport.summary.fixable > 0 && (
                  <button
                    className="button"
                    onClick={handleFixErrors}
                    disabled={isFixingErrors}
                    style={{
                      padding: '6px 12px',
                      fontSize: '14px',
                      background: 'var(--ok)',
                      color: 'white'
                    }}
                  >
                    {isFixingErrors ? '🔧 Fixing...' : `🔧 Fix ${validationReport.summary.fixable} Error${validationReport.summary.fixable !== 1 ? 's' : ''}`}
                  </button>
                )}
              </div>
            </div>
            
            {validationReport.summary.total > 0 && (
              <>
                <div style={{ marginBottom: 12, fontSize: '14px' }}>
                  <strong>Summary:</strong> {validationReport.summary.total} total issues • 
                  {validationReport.summary.fixable} auto-fixable • 
                  {validationReport.summary.needsManualReview} needs manual review
                </div>
                
                {/* Minigame Errors */}
                {validationReport.errors.minigame.length > 0 && (
                  <details style={{ marginBottom: 8 }}>
                    <summary style={{ cursor: 'pointer', fontWeight: 500, marginBottom: 4 }}>
                      🎮 Minigame Errors ({validationReport.errors.minigame.length})
                    </summary>
                    <div style={{ paddingLeft: 20, fontSize: '13px' }}>
                      {validationReport.errors.minigame.map((error, idx) => (
                        <div key={idx} style={{ marginBottom: 4 }}>
                          • {error.message}
                          {error.canAutoFix && <span style={{ color: 'green', marginLeft: 8 }}>(auto-fixable)</span>}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                
                {/* Storylet Errors */}
                {validationReport.errors.storylet.length > 0 && (
                  <details style={{ marginBottom: 8 }}>
                    <summary style={{ cursor: 'pointer', fontWeight: 500, marginBottom: 4 }}>
                      📖 Storylet Errors ({validationReport.errors.storylet.length})
                    </summary>
                    <div style={{ paddingLeft: 20, fontSize: '13px' }}>
                      {validationReport.errors.storylet.map((error, idx) => (
                        <div key={idx} style={{ marginBottom: 4 }}>
                          • {error.message}
                          {error.canAutoFix ? 
                            <span style={{ color: 'green', marginLeft: 8 }}>(auto-fixable)</span> :
                            <span style={{ color: 'red', marginLeft: 8 }}>(manual fix needed)</span>
                          }
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                
                {/* Clue Errors */}
                {validationReport.errors.clue.length > 0 && (
                  <details style={{ marginBottom: 8 }}>
                    <summary style={{ cursor: 'pointer', fontWeight: 500, marginBottom: 4 }}>
                      🔍 Clue Errors ({validationReport.errors.clue.length})
                    </summary>
                    <div style={{ paddingLeft: 20, fontSize: '13px' }}>
                      {validationReport.errors.clue.map((error, idx) => (
                        <div key={idx} style={{ marginBottom: 4 }}>
                          • {error.message}
                          {error.canAutoFix && <span style={{ color: 'green', marginLeft: 8 }}>(auto-fixable)</span>}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </>
            )}
            
            {/* Fix Report */}
            {fixReport && fixReport.fixed > 0 && (
              <div style={{
                marginTop: 12,
                padding: 12,
                background: 'white',
                borderRadius: '4px',
                fontSize: '13px'
              }}>
                <strong>✅ Fixed {fixReport.fixed} issue{fixReport.fixed !== 1 ? 's' : ''}:</strong>
                <details style={{ marginTop: 8 }}>
                  <summary style={{ cursor: 'pointer' }}>View details</summary>
                  <div style={{ marginTop: 8, paddingLeft: 12, fontSize: '12px', maxHeight: '150px', overflow: 'auto' }}>
                    {fixReport.details.map((detail, idx) => (
                      <div key={idx} style={{ marginBottom: 2 }}>• {detail}</div>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </div>
        )}

        {/* Loading validation indicator */}
        {isCheckingValidation && !validationReport && (
          <div style={{
            marginBottom: 24,
            padding: 16,
            background: 'var(--pastel-sea)',
            borderRadius: '8px',
            textAlign: 'center'
          }}>
            🔍 Checking content validation...
          </div>
        )}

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
                value={options.name}
                onChange={(e) => setOptions({ ...options, name: e.target.value })}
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
            disabled={operation !== 'none' || !options.bundleId || !options.name || !options.version}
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
            disabled={operation !== 'none' || !options.bundleId || !options.name || !options.version || !isTauriEnv}
            title={!isTauriEnv ? 'Publishing is only available in the desktop application' : ''}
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
        {result && (
          <div style={{
            border: '1px solid var(--border)',
            borderRadius: '6px',
            padding: 16,
            background: 'var(--bg-light)'
          }}>
            <h3 style={{ margin: '0 0 12px 0' }}>Results</h3>
            
            {/* Current Step Display */}
            {result.step && (
              <div style={{
                background: 'var(--border)',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '3px',
                fontSize: '12px',
                marginBottom: 12,
                display: 'inline-block'
              }}>
                Step: {result.step}
              </div>
            )}
            
            {/* Success Results */}
            {result.success && (
              <div>
                <div style={{
                  background: 'var(--ok)',
                  color: 'white',
                  padding: '8px 12px',
                  borderRadius: '4px',
                  marginBottom: 16
                }}>
                  <strong>✅ {operation === 'publish' ? 'Bundle Published Successfully!' : 'Validation Passed!'}</strong>
                </div>

                {/* File List */}
                {result.files && result.files.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ margin: '0 0 8px 0' }}>Generated Files:</h4>
                    <div style={{ background: 'white', border: '1px solid var(--border)', borderRadius: '4px' }}>
                      {result.files.map((file, index) => (
                        <div key={index} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          borderBottom: index < result.files!.length - 1 ? '1px solid var(--border-light)' : 'none',
                          fontSize: '14px'
                        }}>
                          <span>📄 {file.name}</span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {formatFileSize(file.size)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bundle Path and Actions */}
                {result.success && result.bundleDir && isTauriEnv && (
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
                      marginBottom: 8,
                      wordBreak: 'break-all'
                    }}>
                      {result.bundleDir}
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
            {!result.success && (
              <div>
                <div style={{
                  background: 'var(--warn)',
                  color: 'white',
                  padding: '8px 12px',
                  borderRadius: '4px',
                  marginBottom: 16
                }}>
                  <strong>❌ {operation === 'publish' ? 'Publishing Failed' : 'Validation Failed'}</strong>
                  {result.step && (
                    <div style={{ fontSize: '14px', marginTop: 4, opacity: 0.9 }}>
                      Failed at step: {result.step}
                    </div>
                  )}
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
            {result.warnings && result.warnings.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h4 style={{ margin: '0 0 8px 0', color: 'var(--warn)' }}>
                  ⚠️ Warnings ({result.warnings.length})
                </h4>
                <div style={{
                  background: '#fff9c4',
                  border: '1px solid #f59e0b',
                  borderRadius: '4px',
                  padding: 8
                }}>
                  {result.warnings.map((warning, index) => (
                    <div key={index} style={{
                      fontSize: '14px',
                      marginBottom: index < result.warnings!.length - 1 ? 4 : 0
                    }}>
                      • {warning.category}: {warning.message}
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