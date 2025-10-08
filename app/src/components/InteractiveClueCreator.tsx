import { useState, useEffect } from 'react';
import { clueTemplates, getParamsForDifficulty, type DifficultyLevel } from '../config/clueTemplates';
import type { Storylet } from '../types';
import { useMiniGames } from '../store/minigames';
import { db } from '../db/dexie';

interface InteractiveClueCreatorProps {
  onCreateFlow: (config: {
    title: string;
    interactionType: 'basic' | 'minigame';
    templateId?: string;
    difficulty?: DifficultyLevel;
    customParams?: Record<string, any>;
    existingMinigameId?: string;
    assets?: string[];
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
  const [selectedTemplate, setSelectedTemplate] = useState(clueTemplates[0].id);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [customParams, setCustomParams] = useState<Record<string, any>>({});
  const [isCreating, setIsCreating] = useState(false);

  // New state for advanced features
  const [useExisting, setUseExisting] = useState(false);
  const [existingMinigames, setExistingMinigames] = useState<any[]>([]);
  const [selectedExistingId, setSelectedExistingId] = useState('');
  const [assets, setAssets] = useState<string[]>([]);
  const [assetInput, setAssetInput] = useState('');

  const { listByArc } = useMiniGames();

  // Load existing minigames
  useEffect(() => {
    if (parentNode?.arcId) {
      listByArc(parentNode.arcId).then(setExistingMinigames);
    }
  }, [parentNode?.arcId]);

  // Update custom params when template or difficulty changes
  useEffect(() => {
    if (!useExisting) {
      const params = getParamsForDifficulty(selectedTemplate, difficulty);
      setCustomParams(params);
    }
  }, [selectedTemplate, difficulty, useExisting]);

  // Load params from existing minigame when selected
  useEffect(() => {
    if (useExisting && selectedExistingId) {
      db.minigames.get(selectedExistingId).then(mg => {
        if (mg) {
          setCustomParams(mg.params || {});
        }
      });
    }
  }, [useExisting, selectedExistingId]);

  const handleCreate = async () => {
    if (!title.trim()) return;
    if (useExisting && !selectedExistingId) {
      alert('Please select an existing minigame');
      return;
    }

    setIsCreating(true);
    try {
      const flowConfig = {
        title: title.trim(),
        interactionType: 'minigame' as const,
        templateId: useExisting ? undefined : selectedTemplate,
        difficulty: useExisting ? undefined : difficulty,
        customParams: useExisting ? undefined : customParams,
        existingMinigameId: useExisting ? selectedExistingId : undefined,
        assets: assets.length > 0 ? assets : undefined
      };

      console.log('📝 Creating clue flow:', flowConfig);

      await onCreateFlow(flowConfig);

      // Reset form
      setTitle('');
      setSelectedTemplate(clueTemplates[0].id);
      setDifficulty('medium');
      setCustomParams({});
      setUseExisting(false);
      setSelectedExistingId('');
      setAssets([]);
      setAssetInput('');
    } catch (error) {
      console.error('Failed to create clue flow:', error);
      alert('Failed to create clue flow. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleAddAsset = () => {
    if (assetInput.trim()) {
      setAssets(prev => [...prev, assetInput.trim()]);
      setAssetInput('');
    }
  };

  const handleRemoveAsset = (index: number) => {
    setAssets(prev => prev.filter((_, i) => i !== index));
  };

  const selectedTemplateData = clueTemplates.find(t => t.id === selectedTemplate);

  const handleParamChange = (key: string, value: any) => {
    setCustomParams(prev => ({ ...prev, [key]: value }));
  };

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

      {/* Choose: Create New or Use Existing */}
      <div style={{ marginBottom: 12, display: 'flex', gap: 12 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input
            type="radio"
            checked={!useExisting}
            onChange={() => setUseExisting(false)}
          />
          <span>Create New Minigame</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input
            type="radio"
            checked={useExisting}
            onChange={() => setUseExisting(true)}
          />
          <span>Use Existing Minigame</span>
        </label>
      </div>

      {/* Existing Minigame Selection */}
      {useExisting ? (
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block' }}>
            Select Minigame
            <select
              className="select"
              value={selectedExistingId}
              onChange={(e) => setSelectedExistingId(e.target.value)}
              style={{ marginTop: 4 }}
            >
              <option value="">— Select a minigame —</option>
              {existingMinigames.map(mg => (
                <option key={mg.id} value={mg.id}>
                  {mg.name} ({mg.template})
                </option>
              ))}
            </select>
          </label>
          {selectedExistingId && customParams && Object.keys(customParams).length > 0 && (
            <div style={{
              marginTop: 8,
              padding: 8,
              background: 'var(--paper)',
              borderRadius: 4,
              fontSize: '0.85em'
            }}>
              <strong>Current Parameters:</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                {Object.entries(customParams).map(([key, value]) => (
                  <div key={key} style={{ fontSize: '0.9em' }}>
                    <strong>{key}:</strong> {String(value)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Create New Minigame Options */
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
            
            {/* Custom Parameters */}
            <div style={{
              marginTop: 8,
              padding: 8,
              background: 'var(--paper)',
              borderRadius: 4,
              fontSize: '0.85em'
            }}>
              <strong>Minigame Parameters:</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                {Object.entries(customParams).map(([key, value]) => (
                  <label key={key} style={{ fontSize: '0.9em' }}>
                    {key}
                    <input
                      className="input"
                      type={typeof value === 'number' ? 'number' : 'text'}
                      value={String(value)}
                      onChange={(e) => {
                        const newValue = typeof value === 'number'
                          ? Number(e.target.value)
                          : e.target.value;
                        handleParamChange(key, newValue);
                      }}
                      style={{ marginTop: 4 }}
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Asset Management */}
      <div style={{ marginBottom: 12 }}>
        <label style={{ display: 'block', marginBottom: 6 }}>
          <strong>Assets (images, sounds, etc.)</strong>
        </label>
        <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
          <input
            className="input"
            value={assetInput}
            onChange={(e) => setAssetInput(e.target.value)}
            placeholder="Enter asset path or URL..."
            style={{ flex: 1 }}
            onKeyPress={(e) => e.key === 'Enter' && handleAddAsset()}
          />
          <button
            className="button"
            onClick={handleAddAsset}
            disabled={!assetInput.trim()}
            style={{
              background: 'var(--ok)',
              color: 'white',
              opacity: !assetInput.trim() ? 0.5 : 1
            }}
          >
            Add
          </button>
        </div>
        {assets.length > 0 && (
          <div style={{
            background: 'var(--paper)',
            padding: 8,
            borderRadius: 4,
            maxHeight: 100,
            overflow: 'auto'
          }}>
            {assets.map((asset, index) => (
              <div key={index} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '4px 0',
                fontSize: '0.85em'
              }}>
                <span style={{ wordBreak: 'break-all' }}>{asset}</span>
                <button
                  className="button"
                  onClick={() => handleRemoveAsset(index)}
                  style={{
                    padding: '2px 8px',
                    fontSize: '0.85em',
                    background: 'var(--warn)',
                    color: 'white',
                    marginLeft: 8
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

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