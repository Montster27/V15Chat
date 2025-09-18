import { useState } from 'react';
import { clueTemplates, getParamsForDifficulty, type DifficultyLevel } from '../config/clueTemplates';
import type { Storylet } from '../types';

interface InteractiveClueCreatorProps {
  onCreateFlow: (config: {
    title: string;
    interactionType: 'basic' | 'minigame';
    templateId?: string;
    difficulty?: DifficultyLevel;
  }) => Promise<void>;
  onCancel: () => void;
  parentNode?: Storylet;
}

export default function InteractiveClueCreator({ 
  onCreateFlow, 
  onCancel,
  parentNode 
}: InteractiveClueCreatorProps) {
  const [title, setTitle] = useState('');
  const [interactionType, setInteractionType] = useState<'basic' | 'minigame'>('basic');
  const [selectedTemplate, setSelectedTemplate] = useState(clueTemplates[0].id);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) return;
    
    setIsCreating(true);
    try {
      await onCreateFlow({
        title: title.trim(),
        interactionType,
        templateId: interactionType === 'minigame' ? selectedTemplate : undefined,
        difficulty: interactionType === 'minigame' ? difficulty : undefined
      });
      
      // Reset form
      setTitle('');
      setInteractionType('basic');
      setSelectedTemplate(clueTemplates[0].id);
      setDifficulty('medium');
    } catch (error) {
      console.error('Failed to create clue flow:', error);
      alert('Failed to create clue flow. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const selectedTemplateData = clueTemplates.find(t => t.id === selectedTemplate);

  return (
    <div className="panel" style={{ padding: 16, background: 'var(--pastel-peach)' }}>
      <h4 style={{ margin: '0 0 12px 0' }}>Create Interactive Clue</h4>
      
      {/* Title Input */}
      <label style={{ display: 'block', marginBottom: 12 }}>
        Clue Title
        <input 
          className="input" 
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter clue title..."
          style={{ marginTop: 4 }}
        />
      </label>

      {/* Interaction Type */}
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 8 }}>Interaction Type</label>
        <div style={{ display: 'flex', gap: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="radio"
              name="interactionType"
              value="basic"
              checked={interactionType === 'basic'}
              onChange={() => setInteractionType('basic')}
            />
            <span>Basic (text only)</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="radio"
              name="interactionType"
              value="minigame"
              checked={interactionType === 'minigame'}
              onChange={() => setInteractionType('minigame')}
            />
            <span>Minigame Challenge</span>
          </label>
        </div>
      </div>

      {/* Minigame Options */}
      {interactionType === 'minigame' && (
        <>
          {/* Template Selection */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', marginBottom: 8 }}>Challenge Type</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
              {clueTemplates.map(template => (
                <button
                  key={template.id}
                  className={`button ${selectedTemplate === template.id ? 'selected' : ''}`}
                  onClick={() => setSelectedTemplate(template.id)}
                  style={{
                    padding: '8px 12px',
                    textAlign: 'center',
                    background: selectedTemplate === template.id ? 'var(--ok)' : 'var(--panel)',
                    color: selectedTemplate === template.id ? 'white' : 'var(--ink)',
                    border: selectedTemplate === template.id ? 'none' : '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <span style={{ fontSize: '1.5em' }}>{template.icon}</span>
                  <span style={{ fontSize: '0.85em' }}>{template.name}</span>
                </button>
              ))}
            </div>
            {selectedTemplateData && (
              <p style={{ marginTop: 6, fontSize: '0.9em', opacity: 0.7 }}>
                {selectedTemplateData.description}
              </p>
            )}
          </div>

          {/* Difficulty Selection */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 8 }}>Difficulty</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="radio"
                  name="difficulty"
                  value="easy"
                  checked={difficulty === 'easy'}
                  onChange={() => setDifficulty('easy')}
                />
                <span>Easy</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="radio"
                  name="difficulty"
                  value="medium"
                  checked={difficulty === 'medium'}
                  onChange={() => setDifficulty('medium')}
                />
                <span>Medium</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="radio"
                  name="difficulty"
                  value="hard"
                  checked={difficulty === 'hard'}
                  onChange={() => setDifficulty('hard')}
                />
                <span>Hard</span>
              </label>
            </div>
            
            {/* Difficulty Preview */}
            <div style={{ 
              marginTop: 8, 
              padding: 8, 
              background: 'var(--paper)', 
              borderRadius: 4,
              fontSize: '0.85em'
            }}>
              <strong>Settings Preview:</strong>
              <pre style={{ margin: '4px 0', fontSize: '0.9em', opacity: 0.8 }}>
                {JSON.stringify(getParamsForDifficulty(selectedTemplate, difficulty), null, 2)}
              </pre>
            </div>
          </div>
        </>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button 
          className="button" 
          onClick={onCancel}
          disabled={isCreating}
          style={{ background: 'var(--panel)', color: 'var(--ink)' }}
        >
          Cancel
        </button>
        <button 
          className="button" 
          onClick={handleCreate}
          disabled={!title.trim() || isCreating}
          style={{ 
            background: 'var(--ok)', 
            color: 'white',
            opacity: !title.trim() ? 0.5 : 1 
          }}
        >
          {isCreating ? 'Creating...' : 'Create Complete Flow →'}
        </button>
      </div>
    </div>
  );
}