import { useEffect, useState } from 'react';
import { db } from '../db/dexie';
import type { Clue, MiniGame, Storylet } from '../types';

interface ClueFlowIndicatorProps {
  clueId: string;
  parentStoryletTitle?: string;
  onNavigate?: (storyletId: string) => void;
}

export default function ClueFlowIndicator({ clueId, parentStoryletTitle, onNavigate }: ClueFlowIndicatorProps) {
  const [clue, setClue] = useState<Clue | null>(null);
  const [minigame, setMinigame] = useState<MiniGame | null>(null);
  const [successStorylet, setSuccessStorylet] = useState<Storylet | null>(null);
  const [failureStorylet, setFailureStorylet] = useState<Storylet | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const clueData = await db.clues.get(clueId);
        if (!clueData) return;
        
        setClue(clueData);
        
        if (clueData.miniGameRef) {
          const mgData = await db.minigames.get(clueData.miniGameRef);
          if (mgData) {
            setMinigame(mgData);
            
            if (mgData.successStoryletId) {
              const success = await db.storylets.get(mgData.successStoryletId);
              setSuccessStorylet(success || null);
            }
            
            if (mgData.failureStoryletId) {
              const failure = await db.storylets.get(mgData.failureStoryletId);
              setFailureStorylet(failure || null);
            }
          }
        }
      } catch (error) {
        console.error('Failed to load clue flow:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [clueId]);

  if (loading) {
    return <div style={{ opacity: 0.5 }}>Loading flow...</div>;
  }

  if (!clue) {
    return <div style={{ opacity: 0.5 }}>Clue not found</div>;
  }

  const hasMinigame = !!minigame;

  return (
    <div style={{ 
      padding: 12, 
      background: 'var(--paper)', 
      borderRadius: 4,
      fontSize: '0.9em'
    }}>
      <div style={{ fontWeight: 'bold', marginBottom: 8 }}>Flow Overview</div>
      
      {/* Visual Flow */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: 8,
        overflowX: 'auto',
        padding: '8px 0'
      }}>
        {/* Parent Storylet if provided */}
        {parentStoryletTitle && (
          <>
            <div style={{
              padding: '6px 12px',
              background: 'var(--panel)',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              opacity: 0.7
            }}>
              📖 {parentStoryletTitle}
            </div>
            <div style={{ color: 'var(--ink)', opacity: 0.5 }}>→</div>
          </>
        )}
        
        {/* Clue */}
        <div style={{
          padding: '6px 12px',
          background: 'var(--pastel-peach)',
          borderRadius: 4,
          whiteSpace: 'nowrap'
        }}>
          📋 {clue.title}
        </div>

        {/* Arrow */}
        <div style={{ color: 'var(--ink)', opacity: 0.5 }}>→</div>

        {/* Minigame or Direct Outcome */}
        {hasMinigame ? (
          <>
            <div style={{
              padding: '6px 12px',
              background: 'var(--pastel-lav)',
              borderRadius: 4,
              whiteSpace: 'nowrap'
            }}>
              🎮 {minigame.name || minigame.template}
            </div>
            
            {/* Branching */}
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              gap: 4,
              marginLeft: 8
            }}>
              {/* Success */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ color: 'var(--ok)' }}>↗</div>
                <button
                  className="button"
                  onClick={() => successStorylet && onNavigate?.(successStorylet.id)}
                  disabled={!successStorylet || !onNavigate}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.85em',
                    background: 'var(--ok)',
                    color: 'white',
                    border: 'none',
                    opacity: successStorylet ? 1 : 0.5
                  }}
                >
                  ✓ {successStorylet?.title || 'Success'}
                </button>
              </div>
              
              {/* Failure */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ color: 'var(--warn)' }}>↘</div>
                <button
                  className="button"
                  onClick={() => failureStorylet && onNavigate?.(failureStorylet.id)}
                  disabled={!failureStorylet || !onNavigate}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.85em',
                    background: 'var(--warn)',
                    color: 'white',
                    border: 'none',
                    opacity: failureStorylet ? 1 : 0.5
                  }}
                >
                  ✗ {failureStorylet?.title || 'Failure'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div style={{
            padding: '6px 12px',
            background: 'var(--pastel-mint)',
            borderRadius: 4,
            whiteSpace: 'nowrap'
          }}>
            ✓ Clue Discovered
          </div>
        )}
      </div>

      {/* Minigame Details */}
      {hasMinigame && minigame.params && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: 'pointer', opacity: 0.7 }}>
            Minigame Settings
          </summary>
          <pre style={{ 
            marginTop: 4, 
            padding: 8, 
            background: 'var(--panel)', 
            borderRadius: 4,
            fontSize: '0.85em',
            overflow: 'auto'
          }}>
            {JSON.stringify(minigame.params, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}