import { useEffect, useMemo, useState } from 'react';
import { useRuntime } from '../store/runtime';
import { db } from '../db/dexie';
import type { Storylet, Choice } from '../types';

export default function PlayerView() {
  const { 
    currentArcId: playArcId, 
    currentStoryletId, 
    vars, 
    journalClueIds, 
    start, 
    choose, 
    pendingMiniGameId, 
    launchMiniGame, 
    resolveMiniGame 
  } = useRuntime();

  useEffect(() => { start(); }, []);

  const [s, setS] = useState<Storylet | null>(null);
  const [chs, setChs] = useState<Choice[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!playArcId || !currentStoryletId) { 
        setS(null); 
        setChs([]); 
        return; 
      }
      const sl = await db.storylets.get(currentStoryletId);
      if (mounted) { 
        setS(sl || null); 
        setChs(sl?.choices ?? []); 
      }
      // auto-offer minigame if attached
      if (sl?.miniGameRef) { 
        await launchMiniGame(sl.miniGameRef); 
      }
    })();
    return () => { mounted = false; };
  }, [playArcId, currentStoryletId]);

  if (!s) {
    return (
      <div className="panel" style={{ padding: 20, margin: 20 }}>
        <h2>Interactive Fiction Player</h2>
        <p>No storylet loaded. Create an arc and storylets first.</p>
        <div style={{ marginTop: 16, opacity: 0.7 }}>
          <strong>Variables:</strong> {JSON.stringify(vars)}
        </div>
      </div>
    );
  }

  return (
    <div className="panel" style={{ padding: 20, margin: 20, maxWidth: 600 }}>
      <div style={{ marginBottom: 16, opacity: 0.7, fontSize: '0.9em' }}>
        <strong>Variables:</strong> {JSON.stringify(vars)} | 
        <strong> Clues:</strong> {journalClueIds.length}
        {s.hasMiniGame && <span style={{ color: 'var(--accent)' }}> | Mini-Game Attached</span>}
      </div>

      <h2 style={{ marginTop: 0 }}>{s.title}</h2>
      
      {s.text && (
        <div style={{ 
          marginBottom: 20, 
          lineHeight: 1.6, 
          whiteSpace: 'pre-wrap' 
        }}>
          {s.text}
        </div>
      )}

      {s.clueIds && s.clueIds.length > 0 && (
        <div className="panel" style={{ 
          padding: 12, 
          marginBottom: 16, 
          background: 'var(--pastel-peach)' 
        }}>
          <strong>Clues discovered:</strong>
          <ul style={{ margin: '8px 0', paddingLeft: 20 }}>
            {s.clueIds.map(clueId => (
              <li key={clueId}>{clueId}</li>
            ))}
          </ul>
        </div>
      )}

      {chs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong>Choices:</strong>
          {chs.map(ch => (
            <button 
              key={ch.id}
              className="button" 
              onClick={() => choose(ch)}
              style={{ 
                textAlign: 'left', 
                padding: 12,
                background: getChoiceColor(ch.kind)
              }}
            >
              <div>{ch.text}</div>
              <div style={{ fontSize: '0.8em', opacity: 0.7, marginTop: 4 }}>
                {getChoiceDescription(ch)}
              </div>
            </button>
          ))}
        </div>
      )}

      {chs.length === 0 && (
        <div style={{ marginTop: 20, opacity: 0.7 }}>
          <em>No choices available. This might be the end of the story.</em>
        </div>
      )}

      {/* Overlay if a minigame is pending */}
      {pendingMiniGameId && (
        <div style={{
          position: 'fixed', 
          inset: 0, 
          background: 'rgba(0,0,0,0.2)',
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div className="panel" style={{
            padding: 16, 
            width: 360, 
            background: 'var(--pastel-lav)',
            border: '2px solid var(--accent)'
          }}>
            <h3 style={{ marginTop: 0 }}>Mini-Game Challenge</h3>
            <p>A mini-game challenge appears! Choose your outcome to simulate the result:</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button 
                className="button" 
                onClick={() => resolveMiniGame(true)}
                style={{ background: 'var(--pastel-mint)', padding: '12px 20px' }}
              >
                Win ✓
              </button>
              <button 
                className="button" 
                onClick={() => resolveMiniGame(false)}
                style={{ background: 'var(--pastel-pink)', padding: '12px 20px' }}
              >
                Lose ✗
              </button>
            </div>
            <div style={{ marginTop: 12, fontSize: '0.8em', opacity: 0.7, textAlign: 'center' }}>
              Live testing mode - in production this would be the actual mini-game
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getChoiceColor(kind: string): string {
  switch (kind) {
    case 'Effect': return 'var(--pastel-mint)';
    case 'Link': return 'var(--pastel-blue)';
    case 'Create': return 'var(--pastel-yellow)';
    case 'Clue': return 'var(--pastel-peach)';
    case 'ArcJump': return 'var(--pastel-lav)';
    default: return 'var(--bg-secondary)';
  }
}

function getChoiceDescription(choice: Choice): string {
  switch (choice.kind) {
    case 'Effect':
      const effects = Object.entries(choice.effect || {})
        .map(([key, value]) => `${key} ${typeof value === 'number' && value > 0 ? '+' : ''}${value}`)
        .join(', ');
      return `Effect: ${effects}`;
    case 'Link':
      return `Link to: ${choice.toId || 'unknown'}`;
    case 'Create':
      return `Create new storylet: ${choice.toId || 'not created yet'}`;
    case 'Clue':
      return `Trigger clue: ${choice.clueId || 'unknown'}`;
    case 'ArcJump':
      return `Jump to arc: ${choice.targetArcId || 'unknown'}`;
    default:
      return '';
  }
}