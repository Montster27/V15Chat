import { useEffect, useMemo, useRef, useState } from 'react';
import { useArcs } from '../store/arcs';
import { useStorylets } from '../store/storylets';
import { defaultPlacement } from './graphLayout';
import SVGWrappedText from '../components/SVGWrappedText';
import { db } from '../db/dexie';
import type { MiniGame } from '../types';

export default function Graph(){
  const svgRef = useRef<SVGSVGElement>(null);
  const { currentArcId } = useArcs();
  const { storylets, loadForArc, add, setSelected, selectedId, move } = useStorylets();
  const nodes = useMemo(()=> (currentArcId ? (storylets[currentArcId] ?? []) : []), [storylets, currentArcId]);
  const [minigames, setMinigames] = useState<MiniGame[]>([]);

  useEffect(()=>{ if(currentArcId) loadForArc(currentArcId); }, [currentArcId]);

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
  const [pan, setPan] = useState<{x: number; y: number}>({x: 0, y: 0});
  const [panDrag, setPanDrag] = useState<{startX: number; startY: number; initialPanX: number; initialPanY: number} | null>(null);

  const svgPoint = (e: React.MouseEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  };

  const onCanvasDblClick = (e: React.MouseEvent)=>{
    if(!currentArcId) return;
    const loc = svgPoint(e);
    add(currentArcId, { x: loc.x, y: loc.y });
  };

  const onCanvasMouseDown = (e: React.MouseEvent) => {
    // Start pan drag if not clicking on a storylet
    if (e.target === svgRef.current) {
      setPanDrag({
        startX: e.clientX,
        startY: e.clientY,
        initialPanX: pan.x,
        initialPanY: pan.y
      });
    }
  };

  const onMouseMove = (e: React.MouseEvent)=>{
    if(drag) {
      // Storylet dragging
      setIsDragging(true);
      const loc = svgPoint(e);
      const x = loc.x - drag.dx;
      const y = loc.y - drag.dy;
      move(drag.id, x, y);
    } else if(panDrag) {
      // Canvas panning
      const deltaX = e.clientX - panDrag.startX;
      const deltaY = e.clientY - panDrag.startY;
      setPan({
        x: panDrag.initialPanX + deltaX,
        y: panDrag.initialPanY + deltaY
      });
    }
  };

  const onMouseUp = ()=> {
    setDrag(null);
    setIsDragging(false);
    setPanDrag(null);
  };

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setPan(prev => ({
      x: prev.x - e.deltaX * 0.5,
      y: prev.y - e.deltaY * 0.5
    }));
  };

  return (
    <svg ref={svgRef} className="canvas-bg"
         onDoubleClick={onCanvasDblClick}
         onMouseDown={onCanvasMouseDown}
         onMouseMove={onMouseMove}
         onMouseUp={onMouseUp}
         onWheel={onWheel}
         style={{width:'100%', height:'100%', cursor: panDrag ? 'grabbing' : 'grab'}}>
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

      {/* Pan container group */}
      <g transform={`translate(${pan.x}, ${pan.y})`}>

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
  );
}