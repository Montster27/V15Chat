import { useEffect, useState } from 'react';
import { useArcs } from '../store/arcs';
import { useClues } from '../store/clues';
import ConfirmDialog from './ConfirmDialog';

export default function LeftSidebar(){
  const { arcs, currentArcId, setCurrent, createArc, load, renameArc, deleteArc } = useArcs();
  const { load: loadClues } = useClues();

  // local edit state
  const [editId, setEditId] = useState<string|undefined>();
  const [editValue, setEditValue] = useState('');

  // delete confirmation state
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(()=>{ load(); loadClues(); },[]);

  return (
    <div className="panel" style={{width:260,padding:12,display:'flex',flexDirection:'column',gap:8}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <h3 style={{margin:0}}>Arcs</h3>
        <button className="button" onClick={()=>createArc('New Arc')}>＋</button>
      </div>

      <div style={{display:'flex',flexDirection:'column',gap:6}}>
        {arcs.map(a=>{
          const active = a.id===currentArcId;
          const isEditing = editId===a.id;

          return (
            <div key={a.id}
              className="panel"
              style={{padding:10, background: active ? 'var(--pastel-mint)' : 'var(--panel)'}}
              onClick={()=> !isEditing && setCurrent(a.id)}
            >
              {!isEditing ? (
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}>
                  <div style={{flex:1,overflow:'hidden',textOverflow:'ellipsis'}}>{a.name}</div>
                  <div style={{display:'flex',gap:4}}>
                    <button
                      className="button"
                      style={{padding:'4px 8px'}}
                      onClick={(e)=>{ e.stopPropagation(); setEditId(a.id); setEditValue(a.name); }}
                      title="Rename arc"
                    >✎</button>
                    {arcs.length > 1 && (
                      <button
                        className="button"
                        style={{
                          padding:'4px 8px', 
                          background:'#ff4444',
                          color:'white',
                          border:'none',
                          borderRadius:'4px'
                        }}
                        onClick={(e)=>{ e.stopPropagation(); setDeleteConfirm({ id: a.id, name: a.name }); }}
                        title="Delete arc"
                      >🗑</button>
                    )}
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={async (e)=>{ e.preventDefault(); await renameArc(a.id, editValue.trim()||'Untitled'); setEditId(undefined); }}
                  style={{display:'flex',gap:6,alignItems:'center'}}
                  onClick={(e)=> e.stopPropagation()}
                >
                  <input
                    autoFocus
                    className="input"
                    value={editValue}
                    onChange={(e)=>setEditValue(e.target.value)}
                    onBlur={async ()=>{ await renameArc(a.id, editValue.trim()||'Untitled'); setEditId(undefined); }}
                  />
                  <button className="button" type="submit">Save</button>
                </form>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={!!deleteConfirm}
        title="Delete Arc"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This will permanently delete the arc and all its storylets. This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={async () => {
          if (deleteConfirm) {
            try {
              await deleteArc(deleteConfirm.id);
              setDeleteConfirm(null);
              setDeleteError(null);
            } catch (error) {
              setDeleteError(error instanceof Error ? error.message : 'Failed to delete arc');
            }
          }
        }}
        onCancel={() => {
          setDeleteConfirm(null);
          setDeleteError(null);
        }}
      />
      
      {deleteError && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            backgroundColor: '#dc3545',
            color: 'white',
            padding: '12px 16px',
            borderRadius: '6px',
            zIndex: 1001,
            maxWidth: 300
          }}
        >
          <strong>Error:</strong> {deleteError}
          <button
            style={{
              background: 'none',
              border: 'none',
              color: 'white',
              marginLeft: 8,
              cursor: 'pointer'
            }}
            onClick={() => setDeleteError(null)}
          >×</button>
        </div>
      )}
    </div>
  );
}