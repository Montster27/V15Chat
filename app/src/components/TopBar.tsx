import { useState } from 'react';
import BundleExportDialog from './BundleExportDialog';
import BundleManagerDialog from './BundleManagerDialog';
import OrphanedContentCleaner from './OrphanedContentCleaner';

export default function TopBar(){
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showBundleManager, setShowBundleManager] = useState(false);
  const [showOrphanCleaner, setShowOrphanCleaner] = useState(false);

  const handlePublishClick = () => {
    setShowExportDialog(true);
  };

  const handleCloseExportDialog = () => {
    setShowExportDialog(false);
  };

  const handleBundleManagerClick = () => {
    setShowBundleManager(true);
  };

  const handleCloseBundleManager = () => {
    setShowBundleManager(false);
  };

  const handleOrphanCleanerClick = () => {
    setShowOrphanCleaner(true);
  };

  const handleCloseOrphanCleaner = () => {
    setShowOrphanCleaner(false);
  };

  return (
    <div style={{
      height:48,
      display:'flex',
      alignItems:'center',
      justifyContent:'space-between',
      gap:12,
      padding:'0 12px',
      background:'var(--pastel-lav)',
      borderBottom:'1px solid var(--border)'
    }}>
      <strong>IF Content Studio</strong>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button 
          className="button"
          onClick={handleBundleManagerClick}
          style={{
            background: 'var(--accent)',
            color: 'white',
            border: 'none',
            padding: '6px 12px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}
        >
          📚 Manage Bundles
        </button>
        <button 
          className="button"
          onClick={handleOrphanCleanerClick}
          style={{
            background: '#dc3545',
            color: 'white',
            border: 'none',
            padding: '6px 12px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}
        >
          🧹 Clean Content
        </button>
        <button 
          className="button"
          onClick={handlePublishClick}
          style={{
            background: 'var(--ok)',
            color: 'white',
            border: 'none',
            padding: '6px 12px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '500',
            position: 'relative',
            zIndex: 1
          }}
        >
          📦 Export Bundle
        </button>
      </div>

      {/* Bundle Manager Dialog */}
      <BundleManagerDialog 
        isOpen={showBundleManager}
        onClose={handleCloseBundleManager}
      />

      {/* Bundle Export Dialog */}
      <BundleExportDialog 
        isOpen={showExportDialog}
        onClose={handleCloseExportDialog}
      />

      {/* Orphaned Storylets Cleaner Modal */}
      {showOrphanCleaner && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'white',
            borderRadius: '8px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '80vh',
            overflow: 'auto',
            position: 'relative'
          }}>
            <div style={{
              position: 'sticky',
              top: 0,
              background: 'white',
              borderBottom: '1px solid var(--border)',
              padding: '16px 20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0 }}>🧹 Content Cleaner</h2>
              <button
                onClick={handleCloseOrphanCleaner}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: '4px'
                }}
              >
                ×
              </button>
            </div>
            <OrphanedContentCleaner />
          </div>
        </div>
      )}
    </div>
  );
}