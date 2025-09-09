import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import SettingsService from '../services/SettingsService';

const SettingsScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const [settings, setSettings] = useState(SettingsService.getInstance().getSettings());
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    // Load current settings
    const currentSettings = SettingsService.getInstance().getSettings();
    setSettings(currentSettings);
  }, []);

  const handleTextSizeChange = (size: typeof settings.textSize) => {
    const newSettings = { ...settings, textSize: size };
    setSettings(newSettings);
    setHasChanges(true);
    
    // Apply immediately for preview
    SettingsService.getInstance().setTextSize(size);
  };

  const handleThemeChange = (theme: typeof settings.theme) => {
    const newSettings = { ...settings, theme };
    setSettings(newSettings);
    setHasChanges(true);
    
    // Apply immediately for preview
    SettingsService.getInstance().setTheme(theme);
  };

  const handleAutoSaveChange = (enabled: boolean) => {
    const newSettings = { ...settings, autoSave: enabled };
    setSettings(newSettings);
    setHasChanges(true);
    
    // Apply immediately
    SettingsService.getInstance().setAutoSave(enabled);
  };

  const handleSoundChange = (enabled: boolean) => {
    const newSettings = { ...settings, soundEnabled: enabled };
    setSettings(newSettings);
    setHasChanges(true);
    
    // Apply immediately
    SettingsService.getInstance().setSoundEnabled(enabled);
  };

  const handleReset = () => {
    if (confirm('Reset all settings to defaults? This cannot be undone.')) {
      SettingsService.getInstance().resetToDefaults();
      const defaultSettings = SettingsService.getInstance().getSettings();
      setSettings(defaultSettings);
      setHasChanges(false);
    }
  };

  const handleBack = () => {
    setLocation('/');
  };

  const textSizeOptions = [
    { value: 'small' as const, label: 'Small', preview: '14px' },
    { value: 'medium' as const, label: 'Medium', preview: '16px' },
    { value: 'large' as const, label: 'Large', preview: '20px' },
  ];

  return (
    <div className="screen settings-screen">
      {/* Header */}
      <header className="settings-header">
        <button 
          className="back-btn"
          onClick={handleBack}
          aria-label="Return to home screen"
        >
          ← Back
        </button>
        
        <h1 className="settings-title">Settings</h1>
        
        {hasChanges && (
          <div className="settings-status" role="status" aria-live="polite">
            <span className="status-indicator" aria-hidden="true">●</span>
            <span className="status-text">Settings applied</span>
          </div>
        )}
      </header>

      {/* Settings Content */}
      <main className="settings-content">
        <div className="settings-sections">
          
          {/* Display Settings */}
          <section className="settings-section" aria-labelledby="display-heading">
            <h2 id="display-heading" className="section-title">Display</h2>
            
            {/* Text Size */}
            <div className="setting-group">
              <fieldset className="setting-fieldset">
                <legend className="setting-label">Text Size</legend>
                <p className="setting-description">
                  Adjust text size for better readability
                </p>
                
                <div className="text-size-options" role="radiogroup" aria-labelledby="display-heading">
                  {textSizeOptions.map(option => (
                    <label key={option.value} className="text-size-option">
                      <input
                        type="radio"
                        name="textSize"
                        value={option.value}
                        checked={settings.textSize === option.value}
                        onChange={() => handleTextSizeChange(option.value)}
                        className="text-size-radio sr-only"
                      />
                      <span className="text-size-button">
                        <span className="text-size-label">{option.label}</span>
                        <span 
                          className="text-size-preview"
                          style={{ fontSize: option.preview }}
                          aria-hidden="true"
                        >
                          Aa
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {/* Theme */}
            <div className="setting-group">
              <fieldset className="setting-fieldset">
                <legend className="setting-label">Theme</legend>
                <p className="setting-description">
                  Choose between light and dark appearance
                </p>
                
                <div className="theme-options" role="radiogroup">
                  <label className="theme-option">
                    <input
                      type="radio"
                      name="theme"
                      value="light"
                      checked={settings.theme === 'light'}
                      onChange={() => handleThemeChange('light')}
                      className="theme-radio sr-only"
                    />
                    <span className="theme-button theme-light">
                      <span className="theme-preview" aria-hidden="true">☀️</span>
                      <span className="theme-label">Light</span>
                    </span>
                  </label>
                  
                  <label className="theme-option">
                    <input
                      type="radio"
                      name="theme"
                      value="dark"
                      checked={settings.theme === 'dark'}
                      onChange={() => handleThemeChange('dark')}
                      className="theme-radio sr-only"
                    />
                    <span className="theme-button theme-dark">
                      <span className="theme-preview" aria-hidden="true">🌙</span>
                      <span className="theme-label">Dark</span>
                    </span>
                  </label>
                </div>
              </fieldset>
            </div>
          </section>

          {/* Gameplay Settings */}
          <section className="settings-section" aria-labelledby="gameplay-heading">
            <h2 id="gameplay-heading" className="section-title">Gameplay</h2>
            
            {/* Auto Save */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="auto-save-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Auto Save</span>
                    <span className="toggle-description">
                      Automatically save progress after each choice
                    </span>
                  </span>
                  
                  <button
                    id="auto-save-toggle"
                    role="switch"
                    aria-checked={settings.autoSave}
                    className={`toggle-switch ${settings.autoSave ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => handleAutoSaveChange(!settings.autoSave)}
                    aria-describedby="auto-save-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="auto-save-desc" className="sr-only">
                  Auto save is currently {settings.autoSave ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* Sound */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="sound-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Sound Effects</span>
                    <span className="toggle-description">
                      Play audio feedback and ambient sounds
                    </span>
                  </span>
                  
                  <button
                    id="sound-toggle"
                    role="switch"
                    aria-checked={settings.soundEnabled}
                    className={`toggle-switch ${settings.soundEnabled ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => handleSoundChange(!settings.soundEnabled)}
                    aria-describedby="sound-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="sound-desc" className="sr-only">
                  Sound effects are currently {settings.soundEnabled ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>
          </section>

          {/* Accessibility */}
          <section className="settings-section" aria-labelledby="accessibility-heading">
            <h2 id="accessibility-heading" className="section-title">Accessibility</h2>
            
            <div className="accessibility-info">
              <h3 className="accessibility-subtitle">Current Accessibility Features</h3>
              <ul className="accessibility-features">
                <li>✓ Screen reader support with proper ARIA labels</li>
                <li>✓ Keyboard navigation throughout the interface</li>
                <li>✓ High contrast colors in dark theme</li>
                <li>✓ Scalable text that reflows without breaking layout</li>
                <li>✓ Focus indicators for better keyboard visibility</li>
                <li>✓ Descriptive alternative text for images</li>
              </ul>
              
              <p className="accessibility-note">
                This player is designed to be accessible to users with disabilities. 
                If you encounter any accessibility barriers, please let us know.
              </p>
            </div>
          </section>

          {/* Actions */}
          <section className="settings-section">
            <div className="settings-actions">
              <button
                className="btn btn-outline btn-reset"
                onClick={handleReset}
                aria-describedby="reset-desc"
              >
                Reset to Defaults
              </button>
              <div id="reset-desc" className="sr-only">
                This will restore all settings to their original values
              </div>
            </div>
          </section>
        </div>

        {/* Preview Text */}
        <aside className="settings-preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading" className="preview-title">Preview</h2>
          <div className="preview-content">
            <h3 className="preview-storylet-title">Sample Story Title</h3>
            <p className="preview-storylet-text">
              This is how story text will appear with your current settings. 
              The quick brown fox jumps over the lazy dog. This text demonstrates 
              how different font sizes will affect readability in the game.
            </p>
            <div className="preview-choices">
              <button className="preview-choice" disabled>
                Sample choice option
              </button>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default SettingsScreen;