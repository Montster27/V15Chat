import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useArcs } from '../store/arcs';
import { useStorylets } from '../store/storylets';
import { defaultPlacement } from './graphLayout';
import SVGWrappedText from '../components/SVGWrappedText';
import { db } from '../db/dexie';
import type { MiniGame } from '../types';
import './Graph.css';

export default function Graph(){
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { currentArcId } = useArcs();
  const { storylets, loadForArc, add, setSelected, selectedId, move } = useStorylets();
  const nodes = useMemo(()=> (currentArcId ? (storylets[currentArcId] ?? []) : []), [storylets, currentArcId]);
  const [minigames, setMinigames] = useState<MiniGame[]>([]);

  useEffect(()=>{ if(currentArcId) loadForArc(currentArcId); }, [currentArcId]);

  // Calculate content bounds based on node positions
  useEffect(() => {
    if (nodes.length === 0) {
      setContentBounds({minX: 0, minY: 0, maxX: 1000, maxY: 1000});
      return;
    }
    
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach(node => {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      minX = Math.min(minX, x - 100);
      minY = Math.min(minY, y - 100);
      maxX = Math.max(maxX, x + 320); // node width + padding
      maxY = Math.max(maxY, y + 220); // node height + padding
    });
    
    // Ensure minimum canvas size
    const width = Math.max(maxX - minX, 1000);
    const height = Math.max(maxY - minY, 1000);
    
    setContentBounds({
      minX: Math.min(minX, 0),
      minY: Math.min(minY, 0),
      maxX: minX + width,
      maxY: minY + height
    });
  }, [nodes]);

  // Update viewport size on container resize
  useEffect(() => {
    const updateViewportSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setViewportSize({width: rect.width, height: rect.height});
      }
    };
    
    updateViewportSize();
    window.addEventListener('resize', updateViewportSize);
    return () => window.removeEventListener('resize', updateViewportSize);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!scrollContainerRef.current) return;
      
      const scrollAmount = 50;
      
      switch(e.key) {
        case 'ArrowUp':
          e.preventDefault();
          scrollContainerRef.current.scrollTop -= scrollAmount;
          break;
        case 'ArrowDown':
          e.preventDefault();
          scrollContainerRef.current.scrollTop += scrollAmount;
          break;
        case 'ArrowLeft':
          e.preventDefault();
          scrollContainerRef.current.scrollLeft -= scrollAmount;
          break;
        case 'ArrowRight':
          e.preventDefault();
          scrollContainerRef.current.scrollLeft += scrollAmount;
          break;
        case '=':
        case '+':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom(prev => Math.min(2, prev * 1.2));
          }
          break;
        case '-':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom(prev => Math.max(0.25, prev * 0.8));
          }
          break;
        case '0':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom(1);
          }
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Load minigames for the current arc
  useEffect(() => {
    if (!currentArcId) return;
    const loadMinigames = async () => {
      try {
        const allMinigames = await db.minigames.toArray();
        // Filter minigames that have outcome storylets in this arc
        const arcMinigames = allMinigames.filter(mg => 
          nodes.some(n => n.id === mg.successStoryletId || n.id === mg.failureStoryletId)
        );
        setMinigames(arcMinigames);
      } catch (error) {
        console.warn('Failed to load minigames:', error);
        setMinigames([]);
      }
    };
    loadMinigames();
  }, [currentArcId, nodes]);

  const [drag, setDrag] = useState<{id:string; dx:number; dy:number} | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportSize, setViewportSize] = useState({width: 0, height: 0});
  const [contentBounds, setContentBounds] = useState({minX: 0, minY: 0, maxX: 0, maxY: 0});
  const [scrollPosition, setScrollPosition] = useState({x: 0, y: 0});
  const [zoom, setZoom] = useState(1);

  const svgPoint = (e: React.MouseEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint(); 
    pt.x = e.clientX; 
    pt.y = e.clientY;
    const transformed = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    // Adjust for scroll position
    return {
      x: transformed.x + scrollPosition.x,
      y: transformed.y + scrollPosition.y
    };
  };

  const onCanvasDblClick = (e: React.MouseEvent)=>{
    if(!currentArcId) return;
    const loc = svgPoint(e);
    add(currentArcId, { x: loc.x, y: loc.y });
  };

  const onMouseMove = (e: React.MouseEvent)=>{
    if(drag) {
      // Storylet dragging
      setIsDragging(true);
      const loc = svgPoint(e);
      const x = loc.x - drag.dx;
      const y = loc.y - drag.dy;
      move(drag.id, x, y);
    }
  };

  const onMouseUp = ()=> {
    setDrag(null);
    setIsDragging(false);
  };

  const onWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      // Zoom with Ctrl/Cmd + scroll
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom(prev => Math.max(0.25, Math.min(2, prev * delta)));
    }
  }, []);

  const handleScroll = useCallback(() => {
    if (scrollContainerRef.current) {
      setScrollPosition({
        x: scrollContainerRef.current.scrollLeft,
        y: scrollContainerRef.current.scrollTop
      });
    }
  }, []);

  // Calculate SVG dimensions
  const svgWidth = (contentBounds.maxX - contentBounds.minX) * zoom;
  const svgHeight = (contentBounds.maxY - contentBounds.minY) * zoom;

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div 
        ref={scrollContainerRef}
        className="graph-scroll-container"
        onScroll={handleScroll}
        style={{
          width: '100%',
          height: '100%',
          overflow: 'auto',
          position: 'relative',
          backgroundColor: 'var(--bg-secondary, #f5f5f5)'
        }}
      >
        <svg 
          ref={svgRef} 
          className="canvas-bg"
          onDoubleClick={onCanvasDblClick}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onWheel={onWheel}
          style={{
            width: Math.max(svgWidth, viewportSize.width),
            height: Math.max(svgHeight, viewportSize.height),
            cursor: drag ? 'grabbing' : 'grab',
            minWidth: '100%',
            minHeight: '100%'
          }}
        >
          <defs>
            <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
              <path d="M0,0 L0,6 L9,3 z" fill="#9aa6b2" />
            </marker>
            <marker id="arrow-success" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
              <path d="M0,0 L0,6 L9,3 z" fill="#22c55e" />
            </marker>
            <marker id="arrow-failure" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
              <path d="M0,0 L0,6 L9,3 z" fill="#ef4444" />
            </marker>
          </defs>

          {/* Transform group for zoom and offset */}
          <g transform={`translate(${-contentBounds.minX * zoom}, ${-contentBounds.minY * zoom}) scale(${zoom})`}>

      {/* choice links */}
      {nodes.flatMap(n => n.choices.map(ch => {
        const to = nodes.find(x=>x.id===ch.toId);
        if(!to) return null;
        const x1 = n.x ?? 0, y1 = n.y ?? 0;
        const x2 = to.x ?? 0, y2 = to.y ?? 0;
        const d = `M ${x1+220} ${y1+60} C ${x1+260} ${y1+60}, ${x2-40} ${y2+60}, ${x2} ${y2+60}`;
        const selected = selectedId===n.id;
        return (
          <g key={ch.id}>
            <path d={d} className={'link'+(selected?' link--selected':'')} markerEnd="url(#arrow)"/>
            {/* Optional: simple mid label */}
            <text className="link-label" x={(x1+x2)/2} y={(y1+y2)/2 - 6}>{ch.text}</text>
          </g>
        );
      }))}

      {/* minigame outcome links */}
      {nodes.flatMap(n => {
        if (!n.miniGameRef) return [];
        
        const minigame = minigames.find(mg => mg.id === n.miniGameRef);
        if (!minigame) return [];
        
        const links = [];
        const x1 = n.x ?? 0, y1 = n.y ?? 0;
        const selected = selectedId === n.id;
        
        // Success link
        if (minigame.successStoryletId) {
          const successStorylet = nodes.find(x => x.id === minigame.successStoryletId);
          if (successStorylet) {
            const x2 = successStorylet.x ?? 0, y2 = successStorylet.y ?? 0;
            const d = `M ${x1+220} ${y1+40} C ${x1+280} ${y1+40}, ${x2-60} ${y2+40}, ${x2} ${y2+40}`;
            links.push(
              <g key={`${n.id}-success`}>
                <path d={d} className={'link-minigame-success'+(selected?' link--selected':'')} markerEnd="url(#arrow-success)" strokeDasharray="5,5"/>
                <text className="link-label" x={(x1+x2)/2} y={(y1+y2)/2 - 15} fill="#22c55e">✓ Success</text>
              </g>
            );
          }
        }
        
        // Failure link
        if (minigame.failureStoryletId) {
          const failureStorylet = nodes.find(x => x.id === minigame.failureStoryletId);
          if (failureStorylet) {
            const x2 = failureStorylet.x ?? 0, y2 = failureStorylet.y ?? 0;
            const d = `M ${x1+220} ${y1+80} C ${x1+280} ${y1+80}, ${x2-60} ${y2+80}, ${x2} ${y2+80}`;
            links.push(
              <g key={`${n.id}-failure`}>
                <path d={d} className={'link-minigame-failure'+(selected?' link--selected':'')} markerEnd="url(#arrow-failure)" strokeDasharray="5,5"/>
                <text className="link-label" x={(x1+x2)/2} y={(y1+y2)/2 + 15} fill="#ef4444">✗ Failure</text>
              </g>
            );
          }
        }
        
        return links;
      })}

      {/* nodes */}
      {nodes.map((n,i)=>{
        const x = n.x ?? defaultPlacement(i).x;
        const y = n.y ?? defaultPlacement(i).y;
        const isSelected = selectedId === n.id;
        const cls = 'storylet-node '+(n.start?'storylet-node--start ':'')+(n.end?'storylet-node--end ':'')+(n.clueIds?.length?'storylet-node--has-clue ':'')+(n.miniGameRef?'storylet-node--has-minigame ':'')+(isSelected?'storylet-node--selected ':'');
        
        const onDown = (e: React.MouseEvent)=>{
          e.preventDefault();
          const loc = svgPoint(e);
          setDrag({ id: n.id, dx: loc.x - x, dy: loc.y - y });
          setIsDragging(false); // Reset dragging state on new mouse down
        };

        const onClick = (e: React.MouseEvent)=>{
          e.stopPropagation();
          // Only select if we haven't been dragging
          if (!isDragging) {
            setSelected(n.id);
          }
        };
        return (
          <g key={n.id} transform={`translate(${x},${y})`} onMouseDown={onDown} onClick={onClick} style={{cursor:'move'}}>
            <rect className={cls} width={220} height={120} rx={10} ry={10}/>
            <SVGWrappedText 
              text={n.title || 'Untitled'} 
              x={10} 
              y={22} 
              maxWidth={200} 
              maxHeight={18}
              fontSize={15}
              lineHeight={1.0}
              ellipsis={true}
              style={{fontWeight:600}}
            />
            <SVGWrappedText 
              text={n.text || ''} 
              x={10} 
              y={45} 
              maxWidth={200} 
              maxHeight={(n.clueIds?.length || n.miniGameRef) ? 45 : 65}
              fontSize={13}
              lineHeight={1.3}
              ellipsis={true}
            />
            {/* Indicators for clues and minigames */}
            {(n.clueIds?.length || n.miniGameRef) && (
              <g>
                {n.clueIds?.length ? (
                  <text x={10} y={n.miniGameRef ? 105 : 110} style={{fontSize: 12}}>
                    📎 {n.clueIds.length} clue(s)
                  </text>
                ) : null}
                {n.miniGameRef ? (
                  <text x={10} y={n.clueIds?.length ? 115 : 110} style={{fontSize: 12}}>
                    🎮 Mini-game
                  </text>
                ) : null}
              </g>
            )}
          </g>
        );
      })}
          </g>
        </svg>
      </div>
      
      {/* Zoom Controls */}
      <div className="zoom-controls" style={{
        position: 'absolute',
        bottom: 20,
        right: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        background: 'white',
        borderRadius: 8,
        padding: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        zIndex: 10
      }}>
        <button 
          className="button" 
          onClick={() => setZoom(prev => Math.min(2, prev * 1.2))}
          style={{ padding: '8px 12px', fontSize: '16px' }}
          title="Zoom In"
        >
          +
        </button>
        <div style={{ 
          textAlign: 'center', 
          fontSize: '12px', 
          padding: '4px',
          borderTop: '1px solid var(--border)',
          borderBottom: '1px solid var(--border)'
        }}>
          {Math.round(zoom * 100)}%
        </div>
        <button 
          className="button" 
          onClick={() => setZoom(prev => Math.max(0.25, prev * 0.8))}
          style={{ padding: '8px 12px', fontSize: '16px' }}
          title="Zoom Out"
        >
          −
        </button>
        <button 
          className="button" 
          onClick={() => setZoom(1)}
          style={{ padding: '4px 8px', fontSize: '12px', marginTop: 4 }}
          title="Reset Zoom"
        >
          Reset
        </button>
      </div>
      
      {/* Scroll Position Indicator */}
      <div style={{
        position: 'absolute',
        top: 10,
        right: 10,
        padding: '4px 8px',
        background: 'rgba(255,255,255,0.9)',
        borderRadius: 4,
        fontSize: '11px',
        color: '#666',
        pointerEvents: 'none',
        zIndex: 5
      }}>
        {Math.round(scrollPosition.x)}, {Math.round(scrollPosition.y)} • {Math.round(zoom * 100)}%
      </div>
    </div>
  );
}
