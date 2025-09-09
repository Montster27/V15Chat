import { useState } from 'react';
import BundleExportDialog from './BundleExportDialog';

export default function TopBar(){
  const [showExportDialog, setShowExportDialog] = useState(false);

  const handlePublishClick = () => {
    setShowExportDialog(true);
  };

  const handleCloseExportDialog = () => {
    setShowExportDialog(false);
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
          onClick={handlePublishClick}
          style={{
            background: 'var(--ok)',
            color: 'white',
            border: 'none',
            padding: '6px 12px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}
        >
          📦 Export Bundle
        </button>
      </div>

      {/* Bundle Export Dialog */}
      <BundleExportDialog 
        isOpen={showExportDialog}
        onClose={handleCloseExportDialog}
      />
    </div>
  );
}