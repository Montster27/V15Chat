import React, { useState } from 'react';
import { Clue } from '../types/content';

interface CluesPanelProps {
  discoveredClues: string[];
  allClues: Clue[];
  isOpen: boolean;
  onToggle: () => void;
}

export const CluesPanel: React.FC<CluesPanelProps> = ({
  discoveredClues,
  allClues,
  isOpen,
  onToggle,
}) => {
  const [selectedClue, setSelectedClue] = useState<Clue | null>(null);

  const getDiscoveredClueObjects = (): Clue[] => {
    return allClues.filter(clue => discoveredClues.includes(clue.id));
  };

  const getCategorizedClues = () => {
    const clues = getDiscoveredClueObjects();
    const categories = new Map<string, Clue[]>();

    clues.forEach(clue => {
      if (!categories.has(clue.category)) {
        categories.set(clue.category, []);
      }
      categories.get(clue.category)!.push(clue);
    });

    return categories;
  };

  const categorizedClues = getCategorizedClues();

  return (
    <>
      <button 
        className={`clues-toggle ${isOpen ? 'active' : ''}`}
        onClick={onToggle}
        title="Toggle Clues Panel"
      >
        <span className="clues-icon">🔍</span>
        <span className="clues-count">{discoveredClues.length}</span>
      </button>

      {isOpen && (
        <div className="clues-panel">
          <div className="clues-header">
            <h3>Discovered Clues</h3>
            <button className="clues-close" onClick={onToggle}>×</button>
          </div>

          <div className="clues-content">
            {categorizedClues.size === 0 ? (
              <p className="no-clues">No clues discovered yet...</p>
            ) : (
              <div className="clues-categories">
                {Array.from(categorizedClues.entries()).map(([category, clues]) => (
                  <div key={category} className="clues-category">
                    <h4 className="category-title">{category}</h4>
                    <div className="clues-list">
                      {clues.map(clue => (
                        <div
                          key={clue.id}
                          className={`clue-item ${selectedClue?.id === clue.id ? 'selected' : ''}`}
                          onClick={() => setSelectedClue(selectedClue?.id === clue.id ? null : clue)}
                        >
                          <h5 className="clue-name">{clue.name}</h5>
                          <p className="clue-description">{clue.description}</p>
                          
                          {selectedClue?.id === clue.id && (
                            <div className="clue-details">
                              {clue.hints.length > 0 && (
                                <div className="clue-hints">
                                  <h6>Hints:</h6>
                                  <ul>
                                    {clue.hints.map((hint, index) => (
                                      <li key={index}>{hint}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              {clue.relatedClues.length > 0 && (
                                <div className="related-clues">
                                  <h6>Related Clues:</h6>
                                  <div className="related-clues-list">
                                    {clue.relatedClues
                                      .filter(relatedId => discoveredClues.includes(relatedId))
                                      .map(relatedId => {
                                        const relatedClue = allClues.find(c => c.id === relatedId);
                                        return relatedClue ? (
                                          <span key={relatedId} className="related-clue">
                                            {relatedClue.name}
                                          </span>
                                        ) : null;
                                      })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};