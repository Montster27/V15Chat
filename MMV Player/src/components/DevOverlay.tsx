import React from 'react';

interface DevOverlayProps {
  bundleId?: string | null;
  entryArcId?: string | null;
  initialStoryletId?: string | null;
  currentStoryletId?: string | null;
}

const DevOverlay: React.FC<DevOverlayProps> = ({ bundleId, entryArcId, initialStoryletId, currentStoryletId }) => {
  // Only render in dev mode
  if (!(import.meta.env && import.meta.env.DEV)) return null;

  const styles: React.CSSProperties = {
    position: 'fixed',
    bottom: 12,
    right: 12,
    zIndex: 9999,
    background: 'var(--panel)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    boxShadow: 'var(--shadow)',
    fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
    fontSize: 12,
    color: 'var(--ink)',
    padding: '10px 12px',
    minWidth: 220,
    maxWidth: 320,
    lineHeight: 1.3,
    opacity: 0.95,
  };

  const label: React.CSSProperties = { fontWeight: 600, opacity: 0.8 };
  const value: React.CSSProperties = { fontFamily: 'ui-monospace, Menlo, Monaco, Consolas, monospace' };

  return (
    <aside style={styles} aria-label="Developer info overlay">
      <div style={{ marginBottom: 6, fontWeight: 700 }}>Dev Info</div>
      <div><span style={label}>Bundle</span>: <span style={value}>{bundleId || '—'}</span></div>
      <div><span style={label}>Entry Arc</span>: <span style={value}>{entryArcId || '—'}</span></div>
      <div><span style={label}>Initial Storylet</span>: <span style={value}>{initialStoryletId || '—'}</span></div>
      <div><span style={label}>Current Storylet</span>: <span style={value}>{currentStoryletId || '—'}</span></div>
      <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
        <button
          onClick={() => location.reload()}
          style={{ padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--panel)', cursor: 'pointer' }}
        >Reload</button>
        <button
          onClick={() => console.clear()}
          style={{ padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--panel)', cursor: 'pointer' }}
        >Clear Console</button>
      </div>
    </aside>
  );
};

export default DevOverlay;