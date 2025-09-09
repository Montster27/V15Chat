import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'wouter';
import EnhancedSettingsService, { type AccessibilityTest } from '../services/EnhancedSettingsService';

interface AccessibilityStats {
  total: number;
  passed: number;
  failed: number;
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
}

const AccessibilityScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const [isRunning, setIsRunning] = useState(false);
  const [tests, setTests] = useState<AccessibilityTest[]>([]);
  const [stats, setStats] = useState<AccessibilityStats>({
    total: 0,
    passed: 0,
    failed: 0,
    critical: 0,
    serious: 0,
    moderate: 0,
    minor: 0
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const settingsService = useRef(EnhancedSettingsService.getInstance());

  useEffect(() => {
    // Run tests on mount if in development mode
    if (import.meta.env.DEV) {
      runAccessibilityTests();
    }
  }, []);

  const runAccessibilityTests = useCallback(async () => {
    setIsRunning(true);
    
    try {
      // Add a small delay to ensure DOM is stable
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const results = await settingsService.current.runAccessibilityTests();
      setTests(results);
      
      // Calculate statistics
      const newStats: AccessibilityStats = {
        total: results.length,
        passed: results.filter(t => t.passed).length,
        failed: results.filter(t => !t.passed).length,
        critical: results.filter(t => t.severity === 'critical').length,
        serious: results.filter(t => t.severity === 'serious').length,
        moderate: results.filter(t => t.severity === 'moderate').length,
        minor: results.filter(t => t.severity === 'minor').length
      };
      
      setStats(newStats);
      
    } catch (error) {
      console.error('Failed to run accessibility tests:', error);
      // Add manual checks as fallback
      const manualTests: AccessibilityTest[] = [
        {
          id: 'manual-keyboard-nav',
          name: 'Keyboard Navigation',
          description: 'All interactive elements should be reachable via keyboard',
          category: 'keyboard',
          severity: 'critical',
          passed: false,
          element: 'manual',
          message: 'Use Tab, Shift+Tab, Enter, Space, and arrow keys to navigate all controls'
        },
        {
          id: 'manual-focus-visible',
          name: 'Focus Indicators',
          description: 'Focus should be clearly visible on all interactive elements',
          category: 'focus',
          severity: 'serious',
          passed: false,
          element: 'manual',
          message: 'Check that focus rings are visible and have sufficient contrast'
        },
        {
          id: 'manual-color-only',
          name: 'Color-Only Information',
          description: 'Information should not be conveyed through color alone',
          category: 'color',
          severity: 'serious',
          passed: false,
          element: 'manual',
          message: 'Verify that icons, patterns, or text accompany color-coded information'
        },
        {
          id: 'manual-screen-reader',
          name: 'Screen Reader Compatibility',
          description: 'Content should be accessible to screen readers',
          category: 'aria',
          severity: 'critical',
          passed: false,
          element: 'manual',
          message: 'Test with NVDA, JAWS, or VoiceOver to ensure proper announcement'
        }
      ];
      
      setTests(manualTests);
      setStats({
        total: manualTests.length,
        passed: 0,
        failed: manualTests.length,
        critical: manualTests.filter(t => t.severity === 'critical').length,
        serious: manualTests.filter(t => t.severity === 'serious').length,
        moderate: 0,
        minor: 0
      });
    } finally {
      setIsRunning(false);
    }
  }, []);

  const filteredTests = tests.filter(test => {
    const categoryMatch = selectedCategory === 'all' || test.category === selectedCategory;
    const severityMatch = selectedSeverity === 'all' || test.severity === selectedSeverity;
    return categoryMatch && severityMatch;
  });

  const handleBack = () => {
    setLocation('/settings');
  };

  const getSeverityColor = (severity: AccessibilityTest['severity']) => {
    switch (severity) {
      case 'critical': return 'var(--color-error)';
      case 'serious': return 'var(--color-warning)';
      case 'moderate': return 'var(--color-primary)';
      case 'minor': return 'var(--color-success)';
      default: return 'var(--color-text-muted)';
    }
  };

  const getSeverityIcon = (severity: AccessibilityTest['severity']) => {
    switch (severity) {
      case 'critical': return '🚨';
      case 'serious': return '⚠️';
      case 'moderate': return 'ℹ️';
      case 'minor': return '💡';
      default: return '❓';
    }
  };

  const getCategoryIcon = (category: AccessibilityTest['category']) => {
    switch (category) {
      case 'color': return '🎨';
      case 'focus': return '🎯';
      case 'aria': return '🔊';
      case 'keyboard': return '⌨️';
      case 'structure': return '🏗️';
      default: return '📋';
    }
  };

  const exportResults = () => {
    const report = {
      timestamp: new Date().toISOString(),
      stats,
      tests: tests.map(test => ({
        id: test.id,
        name: test.name,
        category: test.category,
        severity: test.severity,
        passed: test.passed,
        message: test.message,
        element: test.element,
        helpUrl: test.helpUrl
      }))
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accessibility-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="screen accessibility-screen">
      {/* Color Blindness Filter Definitions */}
      <svg className="colorblind-filters sr-only" aria-hidden="true">
        <defs>
          <filter id="protanopia-filter">
            <feColorMatrix type="matrix" values="0.567 0.433 0 0 0
                                                 0.558 0.442 0 0 0
                                                 0 0.242 0.758 0 0
                                                 0 0 0 1 0"/>
          </filter>
          <filter id="deuteranopia-filter">
            <feColorMatrix type="matrix" values="0.625 0.375 0 0 0
                                                 0.7 0.3 0 0 0
                                                 0 0.3 0.7 0 0
                                                 0 0 0 1 0"/>
          </filter>
          <filter id="tritanopia-filter">
            <feColorMatrix type="matrix" values="0.95 0.05 0 0 0
                                                 0 0.433 0.567 0 0
                                                 0 0.475 0.525 0 0
                                                 0 0 0 1 0"/>
          </filter>
        </defs>
      </svg>

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="screen-header">
        <button 
          className="back-button"
          onClick={handleBack}
          aria-label="Go back to settings screen"
        >
          ← Back
        </button>
        <div className="header-title">
          <h1 id="page-title">Accessibility Testing</h1>
          <p className="header-subtitle">
            Automated and manual accessibility checks for the MMV Player
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={runAccessibilityTests}
          disabled={isRunning}
          aria-describedby="run-tests-desc"
        >
          {isRunning ? '🔍 Running Tests...' : '🚀 Run Tests'}
        </button>
        <div id="run-tests-desc" className="sr-only">
          {isRunning ? 'Accessibility tests are currently running' : 'Click to run automated accessibility tests on the current page'}
        </div>
      </header>

      <main id="main-content" className="accessibility-content">
        {/* Stats Overview */}
        <section className="accessibility-stats" aria-labelledby="stats-title">
          <h2 id="stats-title" className="sr-only">Test Results Overview</h2>
          
          <div className="stats-grid">
            <div className="stat-card total">
              <div className="stat-number">{stats.total}</div>
              <div className="stat-label">Total Tests</div>
            </div>
            <div className="stat-card passed">
              <div className="stat-number">{stats.passed}</div>
              <div className="stat-label">Passed</div>
            </div>
            <div className="stat-card failed">
              <div className="stat-number">{stats.failed}</div>
              <div className="stat-label">Issues Found</div>
            </div>
            <div className="stat-card critical">
              <div className="stat-number">{stats.critical}</div>
              <div className="stat-label">Critical</div>
            </div>
            <div className="stat-card serious">
              <div className="stat-number">{stats.serious}</div>
              <div className="stat-label">Serious</div>
            </div>
            <div className="stat-card moderate">
              <div className="stat-number">{stats.moderate}</div>
              <div className="stat-label">Moderate</div>
            </div>
            <div className="stat-card minor">
              <div className="stat-number">{stats.minor}</div>
              <div className="stat-label">Minor</div>
            </div>
          </div>

          <div className="stats-actions">
            <button
              className="btn btn-secondary btn-small"
              onClick={exportResults}
              disabled={tests.length === 0}
              aria-describedby="export-desc"
            >
              📄 Export Report
            </button>
            <div id="export-desc" className="sr-only">
              Export accessibility test results as JSON file
            </div>
          </div>
        </section>

        {/* Filters */}
        <section className="accessibility-filters" aria-labelledby="filters-title">
          <h2 id="filters-title">Filter Results</h2>
          
          <div className="filter-group">
            <label htmlFor="category-filter" className="filter-label">
              Category
            </label>
            <select
              id="category-filter"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Categories</option>
              <option value="color">🎨 Color</option>
              <option value="focus">🎯 Focus</option>
              <option value="aria">🔊 ARIA</option>
              <option value="keyboard">⌨️ Keyboard</option>
              <option value="structure">🏗️ Structure</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="severity-filter" className="filter-label">
              Severity
            </label>
            <select
              id="severity-filter"
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Severities</option>
              <option value="critical">🚨 Critical</option>
              <option value="serious">⚠️ Serious</option>
              <option value="moderate">ℹ️ Moderate</option>
              <option value="minor">💡 Minor</option>
            </select>
          </div>
        </section>

        {/* Test Results */}
        <section className="accessibility-results" aria-labelledby="results-title">
          <h2 id="results-title">
            Test Results 
            <span className="results-count" aria-live="polite">
              ({filteredTests.length} of {tests.length} tests shown)
            </span>
          </h2>

          {isRunning && (
            <div className="loading-state" role="status" aria-live="polite">
              <div className="loading-spinner" aria-hidden="true"></div>
              <p>Running accessibility tests...</p>
            </div>
          )}

          {!isRunning && tests.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">🧪</div>
              <h3>No Tests Run Yet</h3>
              <p>Click "Run Tests" to perform automated accessibility checks.</p>
            </div>
          )}

          {filteredTests.length > 0 && (
            <div className="a11y-test-results">
              {filteredTests.map((test, index) => (
                <article
                  key={test.id}
                  className={`a11y-test-item ${test.severity} ${test.passed ? 'passed' : 'failed'}`}
                  aria-labelledby={`test-${index}-title`}
                >
                  <header className="test-item-header">
                    <h3 id={`test-${index}-title`} className="test-title">
                      {getCategoryIcon(test.category)} {test.name}
                    </h3>
                    <div className="test-badges">
                      <span 
                        className="a11y-test-severity"
                        style={{ background: getSeverityColor(test.severity) }}
                        aria-label={`Severity: ${test.severity}`}
                      >
                        {getSeverityIcon(test.severity)} {test.severity}
                      </span>
                      <span className="a11y-test-category">
                        {test.category}
                      </span>
                      {test.passed && (
                        <span className="test-status passed" aria-label="Test passed">
                          ✅ Passed
                        </span>
                      )}
                      {!test.passed && (
                        <span className="test-status failed" aria-label="Test failed">
                          ❌ Failed
                        </span>
                      )}
                    </div>
                  </header>

                  <div className="test-description">
                    {test.description}
                  </div>

                  <div className="test-message">
                    <strong>Details:</strong> {test.message}
                  </div>

                  {test.element && test.element !== 'manual' && (
                    <div className="test-element">
                      <strong>Element:</strong> 
                      <code>{test.element}</code>
                    </div>
                  )}

                  {test.helpUrl && (
                    <div className="test-help">
                      <a 
                        href={test.helpUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="help-link"
                      >
                        📖 Learn More
                        <span className="sr-only"> (opens in new tab)</span>
                      </a>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Manual Testing Checklist */}
        <section className="manual-checklist" aria-labelledby="manual-title">
          <h2 id="manual-title">Manual Testing Checklist</h2>
          
          <div className="checklist-intro">
            <p>
              Some accessibility issues require manual testing. Use this checklist 
              to verify accessibility beyond automated tests:
            </p>
          </div>

          <div className="checklist-items">
            <div className="checklist-category">
              <h3>⌨️ Keyboard Navigation</h3>
              <ul>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    All interactive elements can be reached with Tab key
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Tab order is logical and follows visual layout
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Enter/Space keys activate buttons and links
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Escape key closes modals and dropdowns
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Arrow keys work in menus and form groups
                  </label>
                </li>
              </ul>
            </div>

            <div className="checklist-category">
              <h3>🎯 Focus Management</h3>
              <ul>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Focus indicators are visible and high-contrast
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Focus moves appropriately when content changes
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Focus is trapped within modals
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Focus returns to trigger element after modal closes
                  </label>
                </li>
              </ul>
            </div>

            <div className="checklist-category">
              <h3>🔊 Screen Reader Testing</h3>
              <ul>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Test with NVDA (Windows) or VoiceOver (Mac/iOS)
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    All content is announced properly
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Form fields have clear labels and instructions
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Status updates are announced via live regions
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Navigation landmarks work correctly
                  </label>
                </li>
              </ul>
            </div>

            <div className="checklist-category">
              <h3>🎨 Visual Design</h3>
              <ul>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Color contrast meets WCAG AA standards (4.5:1)
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    No information conveyed through color alone
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Text remains readable when zoomed to 200%
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Interface works with high contrast mode
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Animations respect reduced motion preferences
                  </label>
                </li>
              </ul>
            </div>

            <div className="checklist-category">
              <h3>📱 Mobile Accessibility</h3>
              <ul>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Touch targets are at least 44px × 44px
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    VoiceOver navigation works on iOS
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    TalkBack navigation works on Android
                  </label>
                </li>
                <li>
                  <label>
                    <input type="checkbox" /> 
                    Interface works in both portrait and landscape
                  </label>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* Status announcements for screen readers */}
      <div className="status-region" aria-live="polite" role="status">
        {isRunning && "Running accessibility tests..."}
      </div>
      
      <div className="status-region" aria-live="polite" role="status">
        {!isRunning && tests.length > 0 && `Accessibility tests complete. Found ${stats.failed} issues out of ${stats.total} tests.`}
      </div>
    </div>
  );
};

export default AccessibilityScreen;