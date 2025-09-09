import React from 'react';
import { Storylet, Choice } from '../types/content';

interface StoryletRendererProps {
  storylet: Storylet;
  availableChoices: Choice[];
  onChoiceSelect: (choice: Choice) => void;
  isLoading?: boolean;
}

export const StoryletRenderer: React.FC<StoryletRendererProps> = ({
  storylet,
  availableChoices,
  onChoiceSelect,
  isLoading = false,
}) => {
  const formatContent = (content: string): string => {
    return content.replace(/\n/g, '\n\n');
  };

  return (
    <div className="storylet-container">
      <div className="storylet-header">
        <h2 className="storylet-title">{storylet.title}</h2>
        {storylet.tags.length > 0 && (
          <div className="storylet-tags">
            {storylet.tags.map(tag => (
              <span key={tag} className="storylet-tag">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="storylet-content">
        {formatContent(storylet.content).split('\n\n').map((paragraph, index) => (
          <p key={index} className="storylet-paragraph">
            {paragraph}
          </p>
        ))}
      </div>

      {availableChoices.length > 0 && (
        <div className="choices-container">
          <h3 className="choices-title">What do you do?</h3>
          <div className="choices-list">
            {availableChoices.map((choice, index) => (
              <button
                key={choice.id}
                className={`choice-button ${isLoading ? 'choice-loading' : ''}`}
                onClick={() => onChoiceSelect(choice)}
                disabled={isLoading}
                data-choice-index={index + 1}
              >
                <span className="choice-number">{index + 1}.</span>
                <span className="choice-text">{choice.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {availableChoices.length === 0 && storylet.choices.some(c => c.targetStorylet === null) && (
        <div className="story-end">
          <p className="story-end-message">
            This chapter of your story has come to an end...
          </p>
        </div>
      )}
    </div>
  );
};