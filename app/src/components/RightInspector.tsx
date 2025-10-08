import { useMemo, useState, useEffect } from 'react';
import { useStorylets } from '../store/storylets';
import { useArcs } from '../store/arcs';
import { useClues } from '../store/clues';
import { useMiniGames } from '../store/minigames';
import { db } from '../db/dexie';
import InteractiveClueCreator from './InteractiveClueCreator';
import ClueFlowIndicator from './ClueFlowIndicator';

export default function RightInspector(){
  const { selectedId, storylets, update, addChoice, setChoiceKind, setChoiceText, setChoiceTarget, setChoiceEffect, setChoiceClue, setChoiceArc, createTargetForChoice, deleteStorylet, setSelected } = useStorylets();
  const { currentArcId, arcs } = useArcs();
  const { clues, create: createClue, createWithStorylets, createInteractiveFlow } = useClues();
  const { templates, createForClue, attachToStorylet, setOutcomeTargets, setParams, addAssets, listByArc } = useMiniGames();

  const node = useMemo(()=>{
    if(!selectedId || !currentArcId) return undefined;
    return (storylets[currentArcId] ?? []).find(s=>s.id===selectedId);
  },[selectedId, currentArcId, storylets]);

  const [newClueTitle, setNewClueTitle] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{id: string, title: string} | null>(null);
  const [showClueCreator, setShowClueCreator] = useState(false);
  const [editingClue, setEditingClue] = useState<string | null>(null);
  const [clueMinigames, setClueMinigames] = useState<Record<string, any>>({});
  
  // Mini-game state
  const [mgList, setMgList] = useState<any[]>([]);
  const [mgId, setMgId] = useState<string|undefined>(node?.miniGameRef ?? undefined);
  const [paramsLocal, setParamsLocal] = useState<Record<string,any>>({});
  const [selectedMGTemplate, setSelectedMGTemplate] = useState(templates[0]?.id ?? 'sequence-recall');
  const [successTarget, setSuccessTarget] = useState<string|''>('');
  const [failureTarget, setFailureTarget] = useState<string|''>('');

  useEffect(() => {
    (async () => {
      if (!currentArcId) return;
      const items = await listByArc(currentArcId);
      setMgList(items);
      if (node?.miniGameRef) {
        const mg = await db.minigames.get(node.miniGameRef);
        if (mg) {
          setMgId(mg.id);
          setParamsLocal(mg.params ?? {});
          setSuccessTarget(mg.successStoryletId ?? '');
          setFailureTarget(mg.failureStoryletId ?? '');
        }
      }

      // Load minigames for clues
      const mgMap: Record<string, any> = {};
      for (const clueId of node?.clueIds ?? []) {
        const clue = clues.find(c => c.id === clueId);
        if (clue?.miniGameRef) {
          const mg = await db.minigames.get(clue.miniGameRef);
          if (mg) mgMap[clueId] = mg;
        }
      }
      setClueMinigames(mgMap);
    })();
  }, [node?.id, currentArcId, clues]);

  // Helper for per-template params
  function ParamField({label, k, type='number', def=0}:{label:string; k:string; type?:'number'|'text'; def?:any}) {
    return (
      <label>{label}
        <input className="input" type={type} defaultValue={paramsLocal[k] ?? def}
          onBlur={(e) => {
            const v = type==='number' ? Number(e.target.value || 0) : e.target.value;
            const next = { ...paramsLocal, [k]: v };
            setParamsLocal(next);
            if (mgId) setParams(mgId, next);
          }}/>
      </label>
    );
  }

  if(!node) return <div className="panel" style={{width:320,padding:12}}>Select a storylet</div>;

  return (
    <div className="panel" style={{width:320,padding:12,display:'flex',flexDirection:'column',gap:10}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
        <h3 style={{margin:0}}>Storylet</h3>
        <button 
          className="button" 
          onClick={(e)=>{
            e.preventDefault();
            e.stopPropagation();
            console.log('Delete button clicked - showing confirmation dialog');
            setDeleteConfirm({id: node.id, title: node.title});
          }}
          style={{
            background:'#ff4444',
            color:'white',
            border:'none',
            padding:'6px 8px',
            borderRadius:'4px',
            fontSize:'14px'
          }}
          title="Delete storylet"
        >
          🗑️
        </button>
      </div>
      <label>Title
        <input key={`title-${node.id}`} className="input" defaultValue={node.title}
          onBlur={(e)=> update({id: node.id, title: e.target.value}) }/>
      </label>
      <label>Text
        <textarea key={`text-${node.id}`} rows={8} defaultValue={node.text}
          onBlur={(e)=> update({id: node.id, text: e.target.value}) }/>
      </label>

<div className="panel" style={{padding:8}}>
  <strong>Choices</strong>
  <div style={{display:'flex',flexDirection:'column',gap:8, marginTop:6}}>
    {node.choices.map(ch=>(
      <div key={ch.id} className="panel" style={{padding:8, display:'grid', gap:8}}>
        {/* Text */}
        <label>Label
          <input key={`choice-text-${ch.id}`} className="input" defaultValue={ch.text}
            onBlur={(e)=> setChoiceText(node.id, ch.id, e.target.value)} />
        </label>

        {/* Kind */}
        <label>Type
          <select className="select" value={ch.kind}
            onChange={(e)=> setChoiceKind(node.id, ch.id, e.target.value as any)}>
            <option value="Effect">Effect (adjust variables)</option>
            <option value="Link">Link (existing storylet)</option>
            <option value="Create">Create (new storylet)</option>
            <option value="Clue">Clue (trigger)</option>
            <option value="ArcJump">Arc Jump (to arc start)</option>
          </select>
        </label>

        {/* Variable Effects - Available for ALL choices */}
        <div className="panel" style={{padding:8, background:'var(--pastel-mint)'}}>
          <strong style={{fontSize:'0.9em', display:'block', marginBottom:6}}>Variable Effects (optional)</strong>
          <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:8}}>
            <label style={{fontSize:'0.85em'}}>Stress Δ
              <input key={`stress-${ch.id}`} className="input" type="number"
                defaultValue={ch.effect?.stress ?? 0}
                onBlur={(e)=> setChoiceEffect(node.id, ch.id, {
                  ...ch.effect, stress: Number(e.target.value||0)
                })}/>
            </label>
            <label style={{fontSize:'0.85em'}}>Energy Δ
              <input key={`energy-${ch.id}`} className="input" type="number"
                defaultValue={ch.effect?.energy ?? 0}
                onBlur={(e)=> setChoiceEffect(node.id, ch.id, {
                  ...ch.effect, energy: Number(e.target.value||0)
                })}/>
            </label>
            <label style={{fontSize:'0.85em'}}>Money Δ
              <input key={`money-${ch.id}`} className="input" type="number"
                defaultValue={ch.effect?.money ?? 0}
                onBlur={(e)=> setChoiceEffect(node.id, ch.id, {
                  ...ch.effect, money: Number(e.target.value||0)
                })}/>
            </label>
            <label style={{fontSize:'0.85em'}}>SocialNet Δ
              <input key={`socialNet-${ch.id}`} className="input" type="number"
                defaultValue={ch.effect?.socialNet ?? 0}
                onBlur={(e)=> setChoiceEffect(node.id, ch.id, {
                  ...ch.effect, socialNet: Number(e.target.value||0)
                })}/>
            </label>
            <label style={{fontSize:'0.85em'}}>Knowledge Δ
              <input key={`knowledge-${ch.id}`} className="input" type="number"
                defaultValue={ch.effect?.knowledge ?? 0}
                onBlur={(e)=> setChoiceEffect(node.id, ch.id, {
                  ...ch.effect, knowledge: Number(e.target.value||0)
                })}/>
            </label>
          </div>
        </div>

        {/* Kind-specific controls */}

        {ch.kind === 'Link' && (
          <label>Target Storylet (this arc)
            <select className="select"
              value={ch.toId ?? ''}
              onChange={(e)=> setChoiceTarget(node.id, ch.id, e.target.value || null)}>
              <option value="">— select —</option>
              {(storylets[currentArcId!] ?? []).map(n=>
                <option key={n.id} value={n.id}>{n.title}</option>
              )}
            </select>
          </label>
        )}

        {ch.kind === 'Create' && (
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <button className="button" onClick={()=>createTargetForChoice(node.id, ch.id)}>
              Create & Link New Storylet →
            </button>
            <span style={{opacity:.7}}>
              {ch.toId ? 'Linked to new node' : 'No target yet'}
            </span>
          </div>
        )}

        {ch.kind === 'Clue' && (
          <label>Trigger Clue
            <select className="select"
              value={ch.clueId ?? ''}
              onChange={(e)=> setChoiceClue(node.id, ch.id, e.target.value || null)}>
              <option value="">— select clue —</option>
              {clues.map(c=> <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
        )}

        {ch.kind === 'ArcJump' && (
          <label>Target Arc
            <select className="select"
              value={ch.targetArcId ?? ''}
              onChange={(e)=> setChoiceArc(node.id, ch.id, e.target.value || null)}>
              <option value="">— select arc —</option>
              {arcs.map(a=> <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        )}
      </div>
    ))}
    <button className="button" onClick={async ()=>{
      console.log('Add Choice button clicked for node:', node.id);
      try {
        const choiceId = await addChoice(node.id);
        console.log('Successfully added choice with ID:', choiceId);
      } catch (error) {
        console.error('Failed to add choice:', error);
        alert('Failed to add choice: ' + (error instanceof Error ? error.message : String(error)));
      }
    }}>＋ Add Choice</button>
  </div>
</div>

      {/* Clues Section */}
      <div className="panel" style={{padding:8, background:'var(--pastel-peach)'}}>
        <strong>Clues (granted here)</strong>
        <ul style={{margin:'6px 0', listStyle: 'none', padding: 0}}>
          {node.clueIds?.map(id=>{
            const c = clues.find(x=>x.id===id);
            const isEditing = editingClue === id;
            const mg = clueMinigames[id];

            return (
              <li key={id} style={{ marginBottom: 12, padding: 8, background: 'var(--paper)', borderRadius: 4 }}>
                {!isEditing ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <strong>{c?.title ?? id}</strong>
                      <button
                        className="button"
                        onClick={() => setEditingClue(id)}
                        style={{ fontSize: '0.8em', padding: '2px 8px' }}
                      >
                        ✏️ Edit
                      </button>
                    </div>
                    {c && <ClueFlowIndicator
                      clueId={c.id}
                      parentStoryletTitle={node.title}
                      onNavigate={(id) => setSelected(id)}
                    />}
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <label style={{ fontSize: '0.9em' }}>
                      Title
                      <input
                        className="input"
                        defaultValue={c?.title ?? ''}
                        onBlur={async (e) => {
                          if (c) {
                            const { update: updateClue } = useClues.getState();
                            await updateClue({ id: c.id, title: e.target.value });
                            await useClues.getState().load();
                          }
                        }}
                      />
                    </label>
                    <label style={{ fontSize: '0.9em' }}>
                      Description
                      <textarea
                        rows={3}
                        defaultValue={c?.writeup ?? ''}
                        onBlur={async (e) => {
                          if (c) {
                            const { update: updateClue } = useClues.getState();
                            await updateClue({ id: c.id, writeup: e.target.value });
                            await useClues.getState().load();
                          }
                        }}
                      />
                    </label>

                    {/* Minigame editing if clue has one */}
                    {c?.miniGameRef && mg && (
                      <div className="panel" style={{ padding: 8, background: 'var(--pastel-lav)', marginTop: 8 }}>
                        <strong style={{ fontSize: '0.9em' }}>Minigame Settings</strong>
                        <label style={{ fontSize: '0.85em', marginTop: 6, display: 'block' }}>
                          Template: {mg.template}
                        </label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                          {Object.entries(mg.params || {}).map(([key, value]) => (
                            <label key={key} style={{ fontSize: '0.85em' }}>
                              {key}
                              <input
                                className="input"
                                type={typeof value === 'number' ? 'number' : 'text'}
                                defaultValue={String(value)}
                                onBlur={async (e) => {
                                  const newValue = typeof value === 'number'
                                    ? Number(e.target.value)
                                    : e.target.value;
                                  const newParams = { ...mg.params, [key]: newValue };
                                  await setParams(mg.id, newParams);
                                  // Reload minigame data
                                  const updated = await db.minigames.get(mg.id);
                                  if (updated) {
                                    setClueMinigames(prev => ({ ...prev, [id]: updated }));
                                  }
                                }}
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      className="button"
                      onClick={() => setEditingClue(null)}
                      style={{ alignSelf: 'flex-end', fontSize: '0.85em', padding: '4px 12px' }}
                    >
                      Done
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        
        {/* Quick Actions */}
        <div style={{display:'flex',gap:8,marginBottom:8}}>
          <button 
            className="button" 
            onClick={() => setShowClueCreator(true)}
            style={{flex:1, background:'var(--ok)', color:'white'}}
          >
            ⚡ Create Interactive Clue
          </button>
        </div>
        
        {/* Add existing clue */}
        <label>Add existing
          <select className="select" onChange={async (e)=>{
            const val = e.target.value; if(!val) return;
            const next = Array.from(new Set([...(node.clueIds??[]), val]));
            await update({id: node.id, clueIds: next});
            e.currentTarget.value = '';
          }}>
            <option value="">— select clue —</option>
            {clues.filter(c=> !(node.clueIds??[]).includes(c.id)).map(c=>
              <option key={c.id} value={c.id}>{c.title}</option>
            )}
          </select>
        </label>
        
        {/* Streamlined Clue Creator */}
        {showClueCreator && (
          <>
            {/* Backdrop */}
            <div 
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0,0,0,0.5)',
                zIndex: 999
              }}
              onClick={() => setShowClueCreator(false)}
            />
            {/* Modal */}
            <div style={{
              position: 'fixed',
              top: '10%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '90%',
              maxWidth: 600,
              maxHeight: '80vh',
              overflow: 'auto',
              boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
              borderRadius: 8,
              zIndex: 1000
          }}>
            <InteractiveClueCreator
              parentNode={node}
              onCreateFlow={async (config) => {
                if (!currentArcId) return;
                
                const result = await createInteractiveFlow({
                  title: config.title,
                  arcId: currentArcId,
                  parentX: node.x,
                  parentY: node.y,
                  parentStoryletId: node.id,
                  interactionType: config.interactionType,
                  templateId: config.templateId,
                  difficulty: config.difficulty
                });
                
                // Add clue to this storylet's clue list
                const next = Array.from(new Set([...(node.clueIds??[]), result.clueId]));
                await update({id: node.id, clueIds: next});
                
                // Note: The choice linking to the clue is already added by createInteractiveFlow
                
                // Refresh data
                if (result.minigameId) {
                  const updatedItems = await listByArc(currentArcId);
                  setMgList(updatedItems);
                }
                
                const { loadForArc } = useStorylets.getState();
                await loadForArc(currentArcId);
                
                setShowClueCreator(false);
              }}
              onCancel={() => setShowClueCreator(false)}
            />
            </div>
          </>
        )}
      </div>

      {/* Minigame section removed - use Clue Creator to attach minigames via clues */}

      {/* Delete Confirmation Dialog */}
      {deleteConfirm && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div className="panel" style={{
            padding: 20,
            width: 400,
            maxWidth: '90vw'
          }}>
            <h3 style={{margin: '0 0 16px 0'}}>Delete Storylet</h3>
            <p style={{margin: '0 0 20px 0'}}>
              Are you sure you want to delete "<strong>{deleteConfirm.title}</strong>"?
              <br />
              <br />
              This action cannot be undone.
            </p>
            <div style={{display: 'flex', gap: 12, justifyContent: 'flex-end'}}>
              <button 
                className="button"
                onClick={() => setDeleteConfirm(null)}
                style={{background: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--border)'}}
              >
                Cancel
              </button>
              <button 
                className="button"
                onClick={async () => {
                  try {
                    console.log('Deleting storylet:', deleteConfirm.id, deleteConfirm.title);
                    await deleteStorylet(deleteConfirm.id);
                    console.log('Delete completed successfully');
                    setDeleteConfirm(null);
                  } catch (error) {
                    console.error('Delete failed:', error);
                    alert('Failed to delete storylet: ' + (error instanceof Error ? error.message : String(error)));
                  }
                }}
                style={{
                  background: '#ff4444',
                  color: 'white',
                  border: 'none'
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}