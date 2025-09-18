import { useState, useEffect } from 'react';
import { db } from '../db/dexie';
import { useStorylets } from '../store/storylets';
import { useClues } from '../store/clues';
import { useMiniGames } from '../store/minigames';
import type { Storylet, Arc, Clue, MiniGame } from '../types';

interface OrphanedItem {
  id: string;
  title: string;
  type: 'storylet' | 'clue' | 'minigame';
  reason: string;
  data: Storylet | Clue | MiniGame;
}

export default function OrphanedContentCleaner() {
  const [orphanedItems, setOrphanedItems] = useState<OrphanedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const { loadForArc } = useStorylets();
  const { getAllClues } = useClues();
  const { getAllMiniGames } = useMiniGames();

  const findOrphanedContent = async () => {
    setLoading(true);
    try {
      const [allStorylets, allArcs, allClues, allMiniGames] = await Promise.all([
        db.storylets.toArray(),
        db.arcs.toArray(),
        db.clues.toArray(),
        db.minigames.toArray()
      ]);

      const orphans: OrphanedItem[] = [];

      // Find orphaned storylets
      const referencedStoryletIds = new Set<string>();
      const arcEntryPoints = new Set<string>();
      
      // Add arc entry points
      for (const arc of allArcs) {
        if (arc.entryStoryletId) {
          referencedStoryletIds.add(arc.entryStoryletId);
          arcEntryPoints.add(arc.entryStoryletId);
        }
        // Add exit storylets
        for (const exitId of arc.exitStoryletIds || []) {
          referencedStoryletIds.add(exitId);
        }
      }
      
      // Add storylets referenced by choices
      const choiceTargets = new Set<string>();
      for (const storylet of allStorylets) {
        // Add start storylets
        if (storylet.start) {
          referencedStoryletIds.add(storylet.id);
        }
        
        // Add choice targets
        for (const choice of storylet.choices) {
          if (choice.toId) {
            referencedStoryletIds.add(choice.toId);
            choiceTargets.add(choice.toId);
          }
        }
      }

      // Find orphaned storylets
      for (const storylet of allStorylets) {
        if (!referencedStoryletIds.has(storylet.id)) {
          let reason = 'Not referenced by any arc';
          if (!storylet.start && !arcEntryPoints.has(storylet.id) && !choiceTargets.has(storylet.id)) {
            reason = 'Unreachable (no choices lead to it and not marked as start)';
          } else if (!storylet.start) {
            reason = 'Not marked as start storylet';
          }
          
          orphans.push({ 
            id: storylet.id,
            title: storylet.title,
            type: 'storylet',
            reason,
            data: storylet
          });
        }
      }

      // Find orphaned clues
      const usedClueIds = new Set<string>();
      for (const storylet of allStorylets) {
        // Clues referenced in storylet clueIds array
        storylet.clueIds.forEach(id => usedClueIds.add(id));
        // Clues referenced in choices
        storylet.choices.forEach(choice => {
          if (choice.clueId) usedClueIds.add(choice.clueId);
        });
      }

      for (const clue of allClues) {
        if (!usedClueIds.has(clue.id)) {
          orphans.push({
            id: clue.id,
            title: clue.title,
            type: 'clue',
            reason: 'Not used by any storylet',
            data: clue
          });
        }
      }

      // Find orphaned minigames
      const usedMinigameIds = new Set<string>();
      for (const storylet of allStorylets) {
        if (storylet.miniGameRef) {
          usedMinigameIds.add(storylet.miniGameRef);
        }
      }
      for (const clue of allClues) {
        if (clue.miniGameRef) {
          usedMinigameIds.add(clue.miniGameRef);
        }
      }

      for (const minigame of allMiniGames) {
        if (!usedMinigameIds.has(minigame.id)) {
          orphans.push({
            id: minigame.id,
            title: minigame.name,
            type: 'minigame',
            reason: 'Not used by any storylet or clue',
            data: minigame
          });
        }
      }

      setOrphanedItems(orphans);
    } catch (error) {
      console.error('Failed to find orphaned content:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteItem = async (item: OrphanedItem) => {
    setDeleting(prev => new Set([...prev, item.id]));
    
    try {
      switch (item.type) {
        case 'storylet': {
          const storylet = item.data as Storylet;
          
          // Remove from database
          await db.storylets.delete(item.id);
          
          // Clean up any choices that point to this deleted storylet
          const allStorylets = await db.storylets.toArray();
          for (const s of allStorylets) {
            const hasReferencesToDeleted = s.choices.some(choice => choice.toId === item.id);
            if (hasReferencesToDeleted) {
              const updatedChoices = s.choices.map(choice => ({
                ...choice,
                toId: choice.toId === item.id ? null : choice.toId
              }));
              await db.storylets.update(s.id, { choices: updatedChoices });
            }
          }

          // Reload the arc to ensure UI is consistent with database
          await loadForArc(storylet.arcId);
          console.log(`✅ Deleted orphaned storylet: ${storylet.title}`);
          break;
        }
        
        case 'clue': {
          // Remove from database
          await db.clues.delete(item.id);
          
          // Clean up any storylet references to this clue
          const allStorylets = await db.storylets.toArray();
          for (const storylet of allStorylets) {
            let needsUpdate = false;
            
            // Remove from clueIds array
            if (storylet.clueIds.includes(item.id)) {
              storylet.clueIds = storylet.clueIds.filter(id => id !== item.id);
              needsUpdate = true;
            }
            
            // Remove from choice references
            const updatedChoices = storylet.choices.map(choice => ({
              ...choice,
              clueId: choice.clueId === item.id ? null : choice.clueId
            }));
            
            if (updatedChoices.some((choice, index) => choice.clueId !== storylet.choices[index].clueId)) {
              storylet.choices = updatedChoices;
              needsUpdate = true;
            }
            
            if (needsUpdate) {
              await db.storylets.update(storylet.id, { 
                clueIds: storylet.clueIds,
                choices: storylet.choices
              });
            }
          }
          
          // Refresh clues store
          await getAllClues();
          console.log(`✅ Deleted orphaned clue: ${item.title}`);
          break;
        }
        
        case 'minigame': {
          // Remove from database
          await db.minigames.delete(item.id);
          
          // Clean up any storylet references to this minigame
          const allStorylets = await db.storylets.toArray();
          for (const storylet of allStorylets) {
            if (storylet.miniGameRef === item.id) {
              await db.storylets.update(storylet.id, { miniGameRef: null });
            }
          }
          
          // Clean up any clue references to this minigame
          const allClues = await db.clues.toArray();
          for (const clue of allClues) {
            if (clue.miniGameRef === item.id) {
              await db.clues.update(clue.id, { miniGameRef: null });
            }
          }
          
          // Refresh minigames store
          await getAllMiniGames();
          console.log(`✅ Deleted orphaned minigame: ${item.title}`);
          break;
        }
      }
      
      // Remove from orphaned list
      setOrphanedItems(prev => prev.filter(o => o.id !== item.id));
      
    } catch (error) {
      console.error(`Failed to delete ${item.type} ${item.id}:`, error);
    } finally {
      setDeleting(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const deleteAllOrphans = async () => {
    const counts = orphanedItems.reduce((acc, item) => {
      acc[item.type] = (acc[item.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const countText = Object.entries(counts)
      .map(([type, count]) => `${count} ${type}${count > 1 ? 's' : ''}`)
      .join(', ');
    
    if (!confirm(`Are you sure you want to delete all orphaned content (${countText})? This cannot be undone.`)) {
      return;
    }

    for (const item of orphanedItems) {
      await deleteItem(item);
    }
  };

  useEffect(() => {
    findOrphanedContent();
  }, []);

  const getContentTypeIcon = (type: string) => {
    switch (type) {
      case 'storylet': return '📖';
      case 'clue': return '🔍';
      case 'minigame': return '🎮';
      default: return '📄';
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <div>🔍 Scanning for orphaned content...</div>
      </div>
    );
  }

  // Group items by type for better display
  const groupedItems = orphanedItems.reduce((acc, item) => {
    if (!acc[item.type]) acc[item.type] = [];
    acc[item.type].push(item);
    return acc;
  }, {} as Record<string, OrphanedItem[]>);

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '20px' 
      }}>
        <h3 style={{ margin: 0 }}>🧹 Orphaned Content Cleaner</h3>
        <div>
          <button 
            onClick={findOrphanedContent}
            style={{
              marginRight: '10px',
              padding: '8px 16px',
              background: 'var(--accent)',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            🔄 Refresh
          </button>
          {orphanedItems.length > 0 && (
            <button 
              onClick={deleteAllOrphans}
              style={{
                padding: '8px 16px',
                background: '#dc3545',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              🗑️ Delete All ({orphanedItems.length})
            </button>
          )}
        </div>
      </div>

      {orphanedItems.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '40px',
          background: 'var(--bg-light)',
          borderRadius: '8px',
          border: '1px solid var(--border)'
        }}>
          <div style={{ fontSize: '24px', marginBottom: '10px' }}>🎉</div>
          <div style={{ color: 'var(--ok)' }}>No orphaned content found!</div>
        </div>
      ) : (
        <div>
          <div style={{ 
            marginBottom: '16px', 
            padding: '12px', 
            background: 'var(--warn)', 
            color: 'white', 
            borderRadius: '4px' 
          }}>
            ⚠️ Found {orphanedItems.length} orphaned items: {Object.entries(groupedItems)
              .map(([type, items]) => `${items.length} ${type}${items.length > 1 ? 's' : ''}`)
              .join(', ')}.
          </div>

          {Object.entries(groupedItems).map(([type, items]) => (
            <div key={type} style={{ marginBottom: '20px' }}>
              <h4 style={{ 
                margin: '0 0 12px 0', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                color: '#666'
              }}>
                {getContentTypeIcon(type)} {type.charAt(0).toUpperCase() + type.slice(1)}s ({items.length})
              </h4>
              
              <div style={{ 
                border: '1px solid var(--border)', 
                borderRadius: '6px',
                background: 'white'
              }}>
                {items.map((item, index) => (
                  <div 
                    key={item.id} 
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '12px 16px',
                      borderBottom: index < items.length - 1 ? '1px solid var(--border)' : 'none'
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ 
                        fontWeight: 'bold', 
                        marginBottom: '4px',
                        color: '#333',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        {getContentTypeIcon(item.type)} {item.title}
                      </div>
                      <div style={{ 
                        fontSize: '12px', 
                        color: '#666',
                        marginBottom: '4px'
                      }}>
                        ID: {item.id}
                        {item.type === 'storylet' && ` • Arc: ${(item.data as Storylet).arcId}`}
                      </div>
                      <div style={{ 
                        fontSize: '12px', 
                        color: '#dc3545',
                        fontStyle: 'italic'
                      }}>
                        {item.reason}
                      </div>
                    </div>
                    
                    <button
                      onClick={() => deleteItem(item)}
                      disabled={deleting.has(item.id)}
                      style={{
                        padding: '6px 12px',
                        background: deleting.has(item.id) ? '#6c757d' : '#dc3545',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: deleting.has(item.id) ? 'not-allowed' : 'pointer',
                        fontSize: '12px'
                      }}
                    >
                      {deleting.has(item.id) ? '⏳ Deleting...' : '🗑️ Delete'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}