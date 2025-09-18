import { useEffect, useState, useRef, useCallback } from 'react';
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
  
  // Resize state
  const [width, setWidth] = useState(() => {
    const saved = localStorage.getItem('leftSidebarWidth');
    return saved ? parseInt(saved, 10) : 260;
  });
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const startWidth = useRef(0);

  useEffect(()=>{ load(); loadClues(); },[]);

  // Handle resize mouse down
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    startX.current = e.clientX;
    startWidth.current = width;
  }, [width]);

  // Handle mouse move during resize
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      
      const diff = e.clientX - startX.current;
      const newWidth = Math.max(200, Math.min(500, startWidth.current + diff));
      setWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        // Save to localStorage
        localStorage.setItem('leftSidebarWidth', width.toString());
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      // Prevent text selection while dragging
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [isResizing, width]);

  return (
    <div 
      ref={sidebarRef}
      className="panel" 
      style={{
        width,
        padding:12,
        display:'flex',
        flexDirection:'column',
        gap:8,
        position:'relative',
        flexShrink: 0
      }}
    >
      {/* Resize Handle */}
      <div
        onMouseDown={handleMouseDown}
        title="Drag to resize panel"
        style={{
          position: 'absolute',
          right: -4,
          top: 0,
          bottom: 0,
          width: 8,
          cursor: 'col-resize',
          zIndex: 10,
          background: isResizing ? 'var(--accent)' : 'transparent',
          transition: 'background 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        onMouseEnter={(e) => {
          if (!isResizing) {
            e.currentTarget.style.background = 'var(--border)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isResizing) {
            e.currentTarget.style.background = 'transparent';
          }
        }}
      >
        {/* Visual dots indicator */}
        <div style={{
          width: 2,
          height: 30,
          background: isResizing ? 'white' : 'var(--ink)',
          opacity: isResizing ? 0.8 : 0.3,
          borderRadius: 1,
          position: 'relative'
        }}>
          <div style={{
            position: 'absolute',
            top: -8,
            left: -1,
            width: 4,
            height: 4,
            background: 'inherit',
            borderRadius: '50%'
          }} />
          <div style={{
            position: 'absolute',
            top: '50%',
            left: -1,
            transform: 'translateY(-50%)',
            width: 4,
            height: 4,
            background: 'inherit',
            borderRadius: '50%'
          }} />
          <div style={{
            position: 'absolute',
            bottom: -8,
            left: -1,
            width: 4,
            height: 4,
            background: 'inherit',
            borderRadius: '50%'
          }} />
        </div>
      </div>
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