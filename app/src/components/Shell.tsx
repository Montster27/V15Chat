import TopBar from './TopBar';
import LeftSidebar from './LeftSidebar';
import RightInspector from './RightInspector';
import PlaytestPanel from './PlaytestPanel';
import Graph from '../canvas/Graph';
import { usePlaytest } from '../store/playtest';

export default function Shell(){
  const { isPanelExpanded, togglePanel } = usePlaytest();

  return (
    <div style={{display:'flex',flexDirection:'column',height:'100%'}}>
      <TopBar/>
      <div style={{display:'flex',gap:12,padding:12,height:'100%'}}>
        <LeftSidebar/>
        <div className="panel" style={{flex:1,overflow:'hidden'}}>
          <Graph/>
        </div>
        <RightInspector/>
      </div>
      
      {/* Integrated Playtest Panel */}
      <PlaytestPanel isExpanded={isPanelExpanded} onToggle={togglePanel} />
    </div>
  );
}