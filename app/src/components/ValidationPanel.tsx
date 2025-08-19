import { useState, useEffect } from 'react';
import { ValidationEngine } from '../runtime/ValidationEngine';
import type { ValidationReport, ValidationResult, ValidationIssue } from '../runtime/ValidationEngine';

interface ValidationPanelProps {
  validationEngine?: ValidationEngine;
  onValidationComplete?: (report: ValidationReport) => void;
}

export default function ValidationPanel({ validationEngine, onValidationComplete }: ValidationPanelProps) {
  const [engine] = useState(() => validationEngine || new ValidationEngine());
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [expandedResults, setExpandedResults] = useState<Set<string>>(new Set());

  const [validationScope, setValidationScope] = useState<'project' | 'arc' | 'storylets'>('project');
  const [arcId, setArcId] = useState('');
  const [storyletIds, setStoryletIds] = useState('');

  const runValidation = async () => {
    if (!engine) return;

    setLoading(true);
    try {
      let newReport: ValidationReport;
      
      switch (validationScope) {
        case 'project':
          newReport = await engine.validateProject();
          break;
        case 'arc':
          if (!arcId) {
            alert('Please enter an Arc ID');
            setLoading(false);
            return;
          }
          newReport = await engine.validateArc(arcId);
          break;
        case 'storylets':
          if (!storyletIds) {
            alert('Please enter Storylet IDs (comma-separated)');
            setLoading(false);
            return;
          }
          const ids = storyletIds.split(',').map(id => id.trim()).filter(id => id);
          newReport = await engine.validateStorylets(ids);
          break;
        default:
          throw new Error('Invalid validation scope');
      }

      setReport(newReport);
      onValidationComplete?.(newReport);
    } catch (error) {
      console.error('Validation failed:', error);
      alert(`Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const toggleResultExpansion = (resultId: string) => {
    const newExpanded = new Set(expandedResults);
    if (newExpanded.has(resultId)) {
      newExpanded.delete(resultId);
    } else {
      newExpanded.add(resultId);
    }
    setExpandedResults(newExpanded);
  };

  const getFilteredIssues = (result: ValidationResult): ValidationIssue[] => {
    return result.issues.filter(issue => {
      const categoryMatch = selectedCategory === 'all' || issue.category === selectedCategory;
      const severityMatch = selectedSeverity === 'all' || issue.severity === selectedSeverity;
      return categoryMatch && severityMatch;
    });
  };

  const getSeverityIcon = (severity: string): string => {
    switch (severity) {
      case 'error': return '🚨';
      case 'warning': return '⚠️';
      case 'info': return 'ℹ️';
      case 'suggestion': return '💡';
      default: return '❓';
    }
  };

  const getSeverityColor = (severity: string): string => {
    switch (severity) {
      case 'error': return '#ff4444';
      case 'warning': return '#ff8800';
      case 'info': return '#4488ff';
      case 'suggestion': return '#44ff44';
      default: return '#666666';
    }
  };

  const getCategoryColor = (category: string): string => {
    const colors = {
      structure: '#ff6b6b',
      content: '#4ecdc4',
      references: '#45b7d1',
      conditions: '#96ceb4',
      narrative: '#feca57',
      accessibility: '#ff9ff3',
      performance: '#54a0ff',
      consistency: '#5f27cd'
    };
    return colors[category as keyof typeof colors] || '#95a5a6';
  };

  return (
    <div className="panel" style={{ padding: 20, maxWidth: 1200 }}>
      <h2 style={{ marginTop: 0 }}>📋 Validation System</h2>
      
      {/* Validation Controls */}
      <div className="panel" style={{ 
        padding: 15, 
        marginBottom: 20, 
        backgroundColor: 'var(--bg-secondary)' 
      }}>
        <h3 style={{ marginTop: 0 }}>Validation Scope</h3>
        
        <div style={{ display: 'flex', gap: 15, marginBottom: 15, alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <input
              type="radio"
              value="project"
              checked={validationScope === 'project'}
              onChange={(e) => setValidationScope(e.target.value as any)}
            />
            Entire Project
          </label>
          
          <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <input
              type="radio"
              value="arc"
              checked={validationScope === 'arc'}
              onChange={(e) => setValidationScope(e.target.value as any)}
            />
            Specific Arc
          </label>
          
          <label style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <input
              type="radio"
              value="storylets"
              checked={validationScope === 'storylets'}
              onChange={(e) => setValidationScope(e.target.value as any)}
            />
            Specific Storylets
          </label>
        </div>

        {validationScope === 'arc' && (
          <div style={{ marginBottom: 15 }}>
            <label style={{ display: 'block', marginBottom: 5 }}>Arc ID:</label>
            <input
              type="text"
              value={arcId}
              onChange={(e) => setArcId(e.target.value)}
              placeholder="Enter arc ID to validate"
              style={{ 
                width: '100%', 
                padding: '8px 12px', 
                borderRadius: 4, 
                border: '1px solid var(--border-color)' 
              }}
            />
          </div>
        )}

        {validationScope === 'storylets' && (
          <div style={{ marginBottom: 15 }}>
            <label style={{ display: 'block', marginBottom: 5 }}>Storylet IDs (comma-separated):</label>
            <input
              type="text"
              value={storyletIds}
              onChange={(e) => setStoryletIds(e.target.value)}
              placeholder="storylet1, storylet2, storylet3"
              style={{ 
                width: '100%', 
                padding: '8px 12px', 
                borderRadius: 4, 
                border: '1px solid var(--border-color)' 
              }}
            />
          </div>
        )}

        <button
          className="button"
          onClick={runValidation}
          disabled={loading}
          style={{ 
            backgroundColor: 'var(--accent)', 
            color: 'white',
            padding: '10px 20px',
            fontSize: '1em'
          }}
        >
          {loading ? '🔄 Validating...' : '🔍 Run Validation'}
        </button>
      </div>

      {/* Validation Report */}
      {report && (
        <>
          {/* Summary */}
          <div className="panel" style={{ 
            padding: 15, 
            marginBottom: 20,
            background: `linear-gradient(135deg, 
              ${report.summary.overallScore > 80 ? 'var(--pastel-mint)' : 
                report.summary.overallScore > 60 ? 'var(--pastel-yellow)' : 'var(--pastel-pink)'} 0%, 
              var(--bg-primary) 100%)`
          }}>
            <h3 style={{ marginTop: 0 }}>📊 Validation Summary</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 15 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2em', fontWeight: 'bold' }}>{report.summary.overallScore}</div>
                <div style={{ opacity: 0.7 }}>Overall Score</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.5em', color: getSeverityColor('error') }}>
                  {report.summary.errorCount}
                </div>
                <div style={{ opacity: 0.7 }}>🚨 Errors</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.5em', color: getSeverityColor('warning') }}>
                  {report.summary.warningCount}
                </div>
                <div style={{ opacity: 0.7 }}>⚠️ Warnings</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.5em', color: getSeverityColor('info') }}>
                  {report.summary.infoCount}
                </div>
                <div style={{ opacity: 0.7 }}>ℹ️ Info</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.5em', color: getSeverityColor('suggestion') }}>
                  {report.summary.suggestionCount}
                </div>
                <div style={{ opacity: 0.7 }}>💡 Suggestions</div>
              </div>
            </div>

            {report.recommendations.length > 0 && (
              <div style={{ marginTop: 15, padding: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4 }}>
                <strong>📋 Recommendations:</strong>
                <ul style={{ margin: '5px 0', paddingLeft: 20 }}>
                  {report.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Filters */}
          <div className="panel" style={{ 
            padding: 15, 
            marginBottom: 20, 
            backgroundColor: 'var(--bg-secondary)' 
          }}>
            <h3 style={{ marginTop: 0 }}>🔍 Filters</h3>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <div>
                <label style={{ marginRight: 10 }}>Category:</label>
                <select 
                  value={selectedCategory} 
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  style={{ padding: '5px 10px' }}
                >
                  <option value="all">All Categories</option>
                  <option value="structure">Structure</option>
                  <option value="content">Content</option>
                  <option value="references">References</option>
                  <option value="conditions">Conditions</option>
                  <option value="narrative">Narrative</option>
                  <option value="accessibility">Accessibility</option>
                  <option value="performance">Performance</option>
                  <option value="consistency">Consistency</option>
                </select>
              </div>

              <div>
                <label style={{ marginRight: 10 }}>Severity:</label>
                <select 
                  value={selectedSeverity} 
                  onChange={(e) => setSelectedSeverity(e.target.value)}
                  style={{ padding: '5px 10px' }}
                >
                  <option value="all">All Severities</option>
                  <option value="error">🚨 Errors</option>
                  <option value="warning">⚠️ Warnings</option>
                  <option value="info">ℹ️ Info</option>
                  <option value="suggestion">💡 Suggestions</option>
                </select>
              </div>
            </div>
          </div>

          {/* Results */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            {report.results.map(result => {
              const filteredIssues = getFilteredIssues(result);
              if (filteredIssues.length === 0) return null;

              const isExpanded = expandedResults.has(result.entityId);

              return (
                <div key={result.entityId} className="panel" style={{ 
                  padding: 15,
                  border: `2px solid ${result.valid ? 'var(--pastel-mint)' : 'var(--pastel-pink)'}`,
                  backgroundColor: result.valid ? 'var(--bg-primary)' : 'rgba(255, 68, 68, 0.05)'
                }}>
                  <div 
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      cursor: 'pointer' 
                    }}
                    onClick={() => toggleResultExpansion(result.entityId)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '1.2em' }}>
                        {result.entityType === 'arc' ? '📚' : '📄'}
                      </span>
                      <div>
                        <strong>{result.entityId}</strong>
                        <div style={{ fontSize: '0.9em', opacity: 0.7 }}>
                          {result.entityType} • Score: {result.score}/100 • 
                          {filteredIssues.length} issue{filteredIssues.length !== 1 ? 's' : ''}
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: '1.5em' }}>
                      {isExpanded ? '🔽' : '▶️'}
                    </div>
                  </div>

                  {isExpanded && filteredIssues.length > 0 && (
                    <div style={{ marginTop: 15, borderTop: '1px solid var(--border-color)', paddingTop: 15 }}>
                      {filteredIssues.map(issue => (
                        <div key={issue.id} style={{ 
                          marginBottom: 15,
                          padding: 12,
                          backgroundColor: 'var(--bg-secondary)',
                          borderLeft: `4px solid ${getSeverityColor(issue.severity)}`,
                          borderRadius: '0 4px 4px 0'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                            <span style={{ fontSize: '1.2em' }}>{getSeverityIcon(issue.severity)}</span>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
                                <strong>{issue.title}</strong>
                                <span style={{ 
                                  padding: '2px 8px', 
                                  borderRadius: 12,
                                  fontSize: '0.8em',
                                  backgroundColor: getCategoryColor(issue.category),
                                  color: 'white'
                                }}>
                                  {issue.category}
                                </span>
                              </div>
                              <p style={{ margin: 0, opacity: 0.8 }}>{issue.description}</p>
                            </div>
                          </div>

                          {issue.suggestions && issue.suggestions.length > 0 && (
                            <div style={{ marginTop: 10, padding: 8, backgroundColor: 'rgba(68, 255, 68, 0.1)', borderRadius: 4 }}>
                              <strong style={{ fontSize: '0.9em' }}>💡 Suggestions:</strong>
                              <ul style={{ margin: '5px 0', paddingLeft: 20, fontSize: '0.9em' }}>
                                {issue.suggestions.map((suggestion, i) => (
                                  <li key={i}>{suggestion}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {!report && !loading && (
        <div style={{ 
          textAlign: 'center', 
          padding: 40, 
          opacity: 0.6 
        }}>
          <div style={{ fontSize: '3em', marginBottom: 10 }}>🔍</div>
          <p>Run validation to see results and suggestions for improving your interactive fiction.</p>
        </div>
      )}
    </div>
  );
}