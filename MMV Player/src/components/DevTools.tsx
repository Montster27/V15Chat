import React, { useState } from 'react';
import { NavigationEngine, SanityStepResult } from '../runtime/NavigationEngine';
import { ContentBundle } from '../types/gameState';

interface DevToolsProps {
  contentBundle: ContentBundle | null;
  isOpen: boolean;
  onToggle: () => void;
}

export const DevTools: React.FC<DevToolsProps> = ({
  contentBundle,
  isOpen,
  onToggle,
}) => {
  const [sanityResult, setSanityResult] = useState<SanityStepResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const runSanityStep = async () => {
    if (!contentBundle) {
      alert('No content bundle loaded');
      return;
    }

    setIsRunning(true);
    setSanityResult(null);

    try {
      const navigationEngine = new NavigationEngine({
        debugMode: true,
        allowInvalidNavigation: false,
      });

      const result = navigationEngine.performSanityStep(contentBundle);
      setSanityResult(result);

      console.log('Sanity Step Result:', result);
    } catch (error) {
      console.error('Sanity step failed:', error);
      setSanityResult({
        success: false,
        entryStorylet: null,
        availableChoices: [],
        navigationAttempt: null,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        warnings: [],
      });
    } finally {
      setIsRunning(false);
    }
  };

  const formatResult = (result: SanityStepResult) => {
    return {
      success: result.success,
      entryStorylet: result.entryStorylet?.id || 'None',
      entryStoryletTitle: result.entryStorylet?.title || 'N/A',
      availableChoices: result.availableChoices.length,
      choicesList: result.availableChoices.map(c => c.text).join(', '),
      navigationAttempt: result.navigationAttempt ? {
        choiceText: result.navigationAttempt.choice.text,
        targetStorylet: result.navigationAttempt.choice.targetStorylet,
        navigationSuccess: result.navigationAttempt.result.success,
        newStoryletId: result.navigationAttempt.result.newStorylet?.id,
        newStoryletTitle: result.navigationAttempt.result.newStorylet?.title,
      } : null,
      errors: result.errors,
      warnings: result.warnings,
    };
  };

  return (
    <>
      <button 
        className={`dev-tools-toggle ${isOpen ? 'active' : ''}`}
        onClick={onToggle}
        title="Toggle Dev Tools"
      >
        <span className="dev-icon">🔧</span>
        <span>Dev</span>
      </button>

      {isOpen && (
        <div className="dev-tools-panel">
          <div className="dev-tools-header">
            <h3>Development Tools</h3>
            <button className="dev-tools-close" onClick={onToggle}>×</button>
          </div>

          <div className="dev-tools-content">
            <section className="dev-section">
              <h4>Runtime Testing</h4>
              <button 
                className="dev-button sanity-button"
                onClick={runSanityStep}
                disabled={isRunning || !contentBundle}
              >
                {isRunning ? 'Running...' : 'Run Sanity Step'}
              </button>
              
              <p className="dev-help">
                Tests loading entry storylet and performing one navigation step using NavigationEngine.
              </p>
            </section>

            {sanityResult && (
              <section className="dev-section">
                <h4>Sanity Step Results</h4>
                <div className={`dev-result ${sanityResult.success ? 'success' : 'error'}`}>
                  <div className="result-summary">
                    <strong>Status:</strong> {sanityResult.success ? '✅ Success' : '❌ Failed'}
                  </div>
                  
                  <div className="result-details">
                    <pre>{JSON.stringify(formatResult(sanityResult), null, 2)}</pre>
                  </div>

                  {sanityResult.errors.length > 0 && (
                    <div className="result-errors">
                      <strong>Errors:</strong>
                      <ul>
                        {sanityResult.errors.map((error, index) => (
                          <li key={index} className="error-item">{error}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {sanityResult.warnings.length > 0 && (
                    <div className="result-warnings">
                      <strong>Warnings:</strong>
                      <ul>
                        {sanityResult.warnings.map((warning, index) => (
                          <li key={index} className="warning-item">{warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="dev-section">
              <h4>Content Bundle Info</h4>
              {contentBundle ? (
                <div className="content-info">
                  <div><strong>Name:</strong> {contentBundle.manifest.name}</div>
                  <div><strong>Version:</strong> {contentBundle.manifest.version}</div>
                  <div><strong>Entry Arc:</strong> {contentBundle.manifest.entryArc}</div>
                  <div><strong>Arcs:</strong> {contentBundle.arcs.length}</div>
                  <div><strong>Storylets:</strong> {contentBundle.storylets.length}</div>
                  <div><strong>Clues:</strong> {contentBundle.clues.length}</div>
                  <div><strong>Minigames:</strong> {contentBundle.minigames.length}</div>
                </div>
              ) : (
                <div className="no-content">No content bundle loaded</div>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
};