import { useState } from 'react';
import { publishToGame, getExportStats, type PublishResult } from '../utils/publishUtils';

export default function TopBar(){
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<PublishResult | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const handlePublishClick = async () => {
    setShowConfirm(true);
  };

  const handleConfirmPublish = async () => {
    setShowConfirm(false);
    setIsPublishing(true);
    setPublishResult(null);

    try {
      const result = await publishToGame();
      setPublishResult(result);
      
      if (result.success) {
        // Auto-hide success message after 5 seconds
        setTimeout(() => setPublishResult(null), 5000);
      }
    } catch (error) {
      setPublishResult({
        success: false,
        message: 'Unexpected error during publish',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCancelPublish = () => {
    setShowConfirm(false);
  };

  const dismissResult = () => {
    setPublishResult(null);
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
          disabled={isPublishing}
          style={{
            background: isPublishing ? 'var(--border)' : 'var(--ok)',
            color: 'white',
            border: 'none',
            padding: '6px 12px',
            borderRadius: '4px',
            cursor: isPublishing ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}
        >
          {isPublishing ? '📤 Publishing...' : '📤 Publish to Game'}
        </button>
      </div>

      {/* Confirmation Dialog */}
      {showConfirm && (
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
            padding: 20,
            minWidth: 400,
            background: 'white',
            border: '2px solid var(--accent)'
          }}>
            <h3 style={{ margin: '0 0 16px 0' }}>📤 Publish Content</h3>
            <p style={{ margin: '0 0 16px 0', lineHeight: 1.4 }}>
              This will export all Interactive Fiction content (arcs, storylets, clues, and minigames) 
              to <code>~/v15chat/mmvgame/src-tauri/assets/data/</code> for the game to access.
            </p>
            <div style={{
              display: 'flex',
              gap: 8,
              justifyContent: 'flex-end'
            }}>
              <button 
                className="button" 
                onClick={handleCancelPublish}
                style={{ background: 'var(--border)' }}
              >
                Cancel
              </button>
              <button 
                className="button" 
                onClick={handleConfirmPublish}
                style={{ background: 'var(--ok)', color: 'white' }}
              >
                Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result Notification */}
      {publishResult && (
        <div style={{
          position: 'fixed',
          top: 60,
          right: 20,
          background: publishResult.success ? 'var(--ok)' : 'var(--warn)',
          color: 'white',
          padding: '12px 16px',
          borderRadius: '6px',
          zIndex: 1000,
          maxWidth: 400,
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ flex: 1 }}>
              <strong>{publishResult.success ? '✅ Success!' : '❌ Error'}</strong>
              <div style={{ fontSize: '14px', marginTop: 4, opacity: 0.9 }}>
                {publishResult.message}
              </div>
              {publishResult.error && (
                <div style={{ fontSize: '12px', marginTop: 4, opacity: 0.8 }}>
                  {publishResult.error}
                </div>
              )}
              {publishResult.manifest && (
                <div style={{ fontSize: '12px', marginTop: 4, opacity: 0.8 }}>
                  Exported: {publishResult.manifest.counts.arcs} arcs, {publishResult.manifest.counts.storylets} storylets, {publishResult.manifest.counts.clues} clues, {publishResult.manifest.counts.minigames} minigames
                </div>
              )}
            </div>
            <button 
              onClick={dismissResult}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                padding: '2px 6px',
                borderRadius: '3px',
                opacity: 0.7
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}