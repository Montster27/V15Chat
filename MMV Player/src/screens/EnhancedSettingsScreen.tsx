import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'wouter';
import EnhancedSettingsService, { type UserSettings } from '../services/EnhancedSettingsService';

const EnhancedSettingsScreen: React.FC = () => {
  const [, setLocation] = useLocation();
  const [settings, setSettings] = useState<UserSettings>({} as UserSettings);
  const [hasChanges, setHasChanges] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const settingsService = useRef(EnhancedSettingsService.getInstance());

  useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        await settingsService.current.initialize();
        const currentSettings = settingsService.current.getSettings();
        setSettings(currentSettings);
      } catch (error) {
        console.error('Failed to load settings:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();

    // Listen for settings changes
    const unsubscribe = settingsService.current.onSettingsChange((newSettings) => {
      setSettings(newSettings);
    });

    return unsubscribe;
  }, []);

  const updateSetting = useCallback(async <K extends keyof UserSettings>(
    key: K, 
    value: UserSettings[K]
  ) => {
    try {
      await settingsService.current.updateSettings({ [key]: value });
      setHasChanges(true);
      
      // Clear changes indicator after a short delay
      setTimeout(() => setHasChanges(false), 2000);
    } catch (error) {
      console.error(`Failed to update ${key}:`, error);
    }
  }, []);

  const handleReset = async () => {
    if (confirm('Reset all settings to defaults? This cannot be undone.')) {
      try {
        await settingsService.current.resetToDefaults();
        setHasChanges(false);
      } catch (error) {
        console.error('Failed to reset settings:', error);
      }
    }
  };

  const handleBack = () => {
    setLocation('/');
  };

  const navigateToAccessibility = () => {
    setLocation('/accessibility');
  };

  if (isLoading) {
    return (
      <div className="screen settings-screen">
        <div className="loading-state" role="status" aria-live="polite">
          <div className="loading-spinner" aria-hidden="true"></div>
          <p>Loading settings...</p>
        </div>
      </div>
    );
  }

  const textSizeOptions = [
    { value: 'small' as const, label: 'Small', preview: '14px', description: 'Compact text for small screens' },
    { value: 'medium' as const, label: 'Medium', preview: '16px', description: 'Standard readable text size' },
    { value: 'large' as const, label: 'Large', preview: '20px', description: 'Larger text for better readability' },
    { value: 'extra-large' as const, label: 'Extra Large', preview: '24px', description: 'Maximum text size for accessibility' },
  ];

  const themeOptions = [
    { value: 'light' as const, label: 'Light', icon: '☀️', description: 'Bright theme with dark text on light background' },
    { value: 'dark' as const, label: 'Dark', icon: '🌙', description: 'Dark theme with light text on dark background' },
    { value: 'high-contrast' as const, label: 'High Contrast', icon: '⚫', description: 'Maximum contrast for accessibility' }
  ];

  const animationOptions = [
    { value: 'low' as const, label: 'Minimal', description: 'Reduced animations for better performance' },
    { value: 'medium' as const, label: 'Standard', description: 'Balanced animations and transitions' },
    { value: 'high' as const, label: 'Enhanced', description: 'Full animations and visual effects' }
  ];

  const colorBlindnessOptions = [
    { value: 'none' as const, label: 'None', description: 'No color blindness adjustments' },
    { value: 'protanopia' as const, label: 'Protanopia', description: 'Red-blind color adjustment' },
    { value: 'deuteranopia' as const, label: 'Deuteranopia', description: 'Green-blind color adjustment' },
    { value: 'tritanopia' as const, label: 'Tritanopia', description: 'Blue-blind color adjustment' }
  ];

  return (
    <div className="screen settings-screen">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="screen-header">
        <button 
          className="back-button"
          onClick={handleBack}
          aria-label="Return to home screen"
        >
          ← Back
        </button>
        
        <div className="header-title">
          <h1 id="page-title">Enhanced Settings</h1>
          <p className="header-subtitle">
            Customize your experience with accessibility and performance options
          </p>
        </div>
        
        {hasChanges && (
          <div className="settings-status" role="status" aria-live="polite">
            <span className="status-indicator success-state" aria-hidden="true"></span>
            <span className="status-text">Settings saved</span>
          </div>
        )}
      </header>

      <main id="main-content" className="settings-content">
        <div className="settings-sections">
          
          {/* Display Settings */}
          <section className="settings-section" aria-labelledby="display-heading">
            <h2 id="display-heading" className="section-title">Display & Visual</h2>
            
            {/* Text Size */}
            <div className="setting-group">
              <fieldset className="setting-fieldset">
                <legend className="setting-label">Text Size</legend>
                <p className="setting-description">
                  Adjust text size for better readability. Larger sizes improve accessibility.
                </p>
                
                <div className="text-size-options" role="radiogroup" aria-labelledby="display-heading">
                  {textSizeOptions.map(option => (
                    <label key={option.value} className="text-size-option">
                      <input
                        type="radio"
                        name="textSize"
                        value={option.value}
                        checked={settings.textSize === option.value}
                        onChange={() => updateSetting('textSize', option.value)}
                        className="text-size-radio sr-only"
                        aria-describedby={`text-size-${option.value}-desc`}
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
                      <div id={`text-size-${option.value}-desc`} className="sr-only">
                        {option.description}
                      </div>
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
                  Choose your preferred visual theme. High contrast improves accessibility.
                </p>
                
                <div className="theme-options" role="radiogroup">
                  {themeOptions.map(option => (
                    <label key={option.value} className="theme-option">
                      <input
                        type="radio"
                        name="theme"
                        value={option.value}
                        checked={settings.theme === option.value}
                        onChange={() => updateSetting('theme', option.value)}
                        className="theme-radio sr-only"
                        aria-describedby={`theme-${option.value}-desc`}
                      />
                      <span className={`theme-button theme-${option.value}`}>
                        <span className="theme-preview" aria-hidden="true">{option.icon}</span>
                        <span className="theme-label">{option.label}</span>
                      </span>
                      <div id={`theme-${option.value}-desc`} className="sr-only">
                        {option.description}
                      </div>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {/* Reduce Motion */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="reduce-motion-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Reduce Motion</span>
                    <span className="toggle-description">
                      Minimize animations and transitions for accessibility and comfort
                    </span>
                  </span>
                  
                  <button
                    id="reduce-motion-toggle"
                    role="switch"
                    aria-checked={settings.reduceMotion}
                    className={`toggle-switch ${settings.reduceMotion ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('reduceMotion', !settings.reduceMotion)}
                    aria-describedby="reduce-motion-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="reduce-motion-desc" className="sr-only">
                  Motion reduction is currently {settings.reduceMotion ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* Animation Quality */}
            <div className="setting-group">
              <label htmlFor="animation-quality" className="setting-label">
                Animation Quality
              </label>
              <p className="setting-description">
                Control the level of visual effects and animations
              </p>
              <select
                id="animation-quality"
                value={settings.animationQuality}
                onChange={(e) => updateSetting('animationQuality', e.target.value as UserSettings['animationQuality'])}
                className="setting-select"
                aria-describedby="animation-quality-desc"
              >
                {animationOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div id="animation-quality-desc" className="setting-help">
                {animationOptions.find(opt => opt.value === settings.animationQuality)?.description}
              </div>
            </div>
          </section>

          {/* Audio Settings */}
          <section className="settings-section" aria-labelledby="audio-heading">
            <h2 id="audio-heading" className="section-title">Audio & Haptics</h2>
            
            {/* Sound Enabled */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="sound-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Sound Effects</span>
                    <span className="toggle-description">
                      Enable audio feedback and ambient sounds
                    </span>
                  </span>
                  
                  <button
                    id="sound-toggle"
                    role="switch"
                    aria-checked={settings.soundEnabled}
                    className={`toggle-switch ${settings.soundEnabled ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('soundEnabled', !settings.soundEnabled)}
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

            {/* Music Volume */}
            {settings.soundEnabled && (
              <div className="setting-group">
                <label htmlFor="music-volume" className="setting-label">
                  Music Volume
                </label>
                <div className="volume-control">
                  <input
                    type="range"
                    id="music-volume"
                    min="0"
                    max="1"
                    step="0.1"
                    value={settings.musicVolume}
                    onChange={(e) => updateSetting('musicVolume', parseFloat(e.target.value))}
                    className="volume-slider"
                    aria-describedby="music-volume-desc"
                  />
                  <span className="volume-display" aria-live="polite">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>
                <div id="music-volume-desc" className="sr-only">
                  Music volume is set to {Math.round(settings.musicVolume * 100)} percent
                </div>
              </div>
            )}

            {/* SFX Volume */}
            {settings.soundEnabled && (
              <div className="setting-group">
                <label htmlFor="sfx-volume" className="setting-label">
                  Sound Effects Volume
                </label>
                <div className="volume-control">
                  <input
                    type="range"
                    id="sfx-volume"
                    min="0"
                    max="1"
                    step="0.1"
                    value={settings.sfxVolume}
                    onChange={(e) => updateSetting('sfxVolume', parseFloat(e.target.value))}
                    className="volume-slider"
                    aria-describedby="sfx-volume-desc"
                  />
                  <span className="volume-display" aria-live="polite">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <div id="sfx-volume-desc" className="sr-only">
                  Sound effects volume is set to {Math.round(settings.sfxVolume * 100)} percent
                </div>
              </div>
            )}

            {/* Haptic Feedback */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="haptic-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Haptic Feedback</span>
                    <span className="toggle-description">
                      Enable vibration feedback on mobile devices
                    </span>
                  </span>
                  
                  <button
                    id="haptic-toggle"
                    role="switch"
                    aria-checked={settings.hapticFeedback}
                    className={`toggle-switch ${settings.hapticFeedback ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('hapticFeedback', !settings.hapticFeedback)}
                    aria-describedby="haptic-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="haptic-desc" className="sr-only">
                  Haptic feedback is currently {settings.hapticFeedback ? 'enabled' : 'disabled'}
                </div>
              </div>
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
                    onClick={() => updateSetting('autoSave', !settings.autoSave)}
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

            {/* Save Slots */}
            <div className="setting-group">
              <label htmlFor="save-slots" className="setting-label">
                Number of Save Slots
              </label>
              <input
                type="number"
                id="save-slots"
                min="5"
                max="50"
                value={settings.saveSlots}
                onChange={(e) => updateSetting('saveSlots', parseInt(e.target.value))}
                className="setting-input"
                aria-describedby="save-slots-desc"
              />
              <div id="save-slots-desc" className="setting-help">
                Keep between 5 and 50 save files (currently {settings.saveSlots})
              </div>
            </div>

            {/* Auto Advance */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="auto-advance-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Auto Advance</span>
                    <span className="toggle-description">
                      Automatically advance text after reading time
                    </span>
                  </span>
                  
                  <button
                    id="auto-advance-toggle"
                    role="switch"
                    aria-checked={settings.autoAdvance}
                    className={`toggle-switch ${settings.autoAdvance ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('autoAdvance', !settings.autoAdvance)}
                    aria-describedby="auto-advance-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="auto-advance-desc" className="sr-only">
                  Auto advance is currently {settings.autoAdvance ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* Auto Advance Delay */}
            {settings.autoAdvance && (
              <div className="setting-group">
                <label htmlFor="auto-advance-delay" className="setting-label">
                  Auto Advance Delay (seconds)
                </label>
                <input
                  type="range"
                  id="auto-advance-delay"
                  min="1"
                  max="10"
                  step="0.5"
                  value={settings.autoAdvanceDelay}
                  onChange={(e) => updateSetting('autoAdvanceDelay', parseFloat(e.target.value))}
                  className="setting-slider"
                  aria-describedby="auto-advance-delay-desc"
                />
                <div className="slider-display" aria-live="polite">
                  {settings.autoAdvanceDelay} seconds
                </div>
                <div id="auto-advance-delay-desc" className="sr-only">
                  Auto advance delay is set to {settings.autoAdvanceDelay} seconds
                </div>
              </div>
            )}
          </section>

          {/* Accessibility Settings */}
          <section className="settings-section" aria-labelledby="accessibility-heading">
            <h2 id="accessibility-heading" className="section-title">Accessibility</h2>
            
            {/* Screen Reader Mode */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="screen-reader-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Screen Reader Optimization</span>
                    <span className="toggle-description">
                      Optimize interface for screen reader users
                    </span>
                  </span>
                  
                  <button
                    id="screen-reader-toggle"
                    role="switch"
                    aria-checked={settings.screenReaderMode}
                    className={`toggle-switch ${settings.screenReaderMode ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('screenReaderMode', !settings.screenReaderMode)}
                    aria-describedby="screen-reader-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="screen-reader-desc" className="sr-only">
                  Screen reader optimization is currently {settings.screenReaderMode ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* High Contrast Images */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="high-contrast-images-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">High Contrast Images</span>
                    <span className="toggle-description">
                      Increase contrast and brightness of images
                    </span>
                  </span>
                  
                  <button
                    id="high-contrast-images-toggle"
                    role="switch"
                    aria-checked={settings.highContrastImages}
                    className={`toggle-switch ${settings.highContrastImages ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('highContrastImages', !settings.highContrastImages)}
                    aria-describedby="high-contrast-images-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="high-contrast-images-desc" className="sr-only">
                  High contrast images are currently {settings.highContrastImages ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* Simplified UI */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="simplified-ui-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Simplified Interface</span>
                    <span className="toggle-description">
                      Remove decorative elements for cleaner navigation
                    </span>
                  </span>
                  
                  <button
                    id="simplified-ui-toggle"
                    role="switch"
                    aria-checked={settings.simplifiedUI}
                    className={`toggle-switch ${settings.simplifiedUI ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('simplifiedUI', !settings.simplifiedUI)}
                    aria-describedby="simplified-ui-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="simplified-ui-desc" className="sr-only">
                  Simplified interface is currently {settings.simplifiedUI ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* Color Blindness Support */}
            <div className="setting-group">
              <label htmlFor="color-blindness" className="setting-label">
                Color Blindness Support
              </label>
              <p className="setting-description">
                Apply color filters for different types of color vision deficiency
              </p>
              <select
                id="color-blindness"
                value={settings.colorBlindnessSupport}
                onChange={(e) => updateSetting('colorBlindnessSupport', e.target.value as UserSettings['colorBlindnessSupport'])}
                className="setting-select"
                aria-describedby="color-blindness-desc"
              >
                {colorBlindnessOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div id="color-blindness-desc" className="setting-help">
                {colorBlindnessOptions.find(opt => opt.value === settings.colorBlindnessSupport)?.description}
              </div>
            </div>

            {/* Accessibility Testing */}
            <div className="setting-group">
              <button
                className="btn btn-secondary"
                onClick={navigateToAccessibility}
                aria-describedby="a11y-testing-desc"
              >
                🧪 Run Accessibility Tests
              </button>
              <div id="a11y-testing-desc" className="setting-help">
                Test the interface for accessibility compliance and get improvement recommendations
              </div>
            </div>
          </section>

          {/* Performance Settings */}
          <section className="settings-section" aria-labelledby="performance-heading">
            <h2 id="performance-heading" className="section-title">Performance</h2>
            
            {/* Memory Optimization */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="memory-optimization-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Memory Optimization</span>
                    <span className="toggle-description">
                      Optimize for devices with limited memory (recommended for mobile)
                    </span>
                  </span>
                  
                  <button
                    id="memory-optimization-toggle"
                    role="switch"
                    aria-checked={settings.memoryOptimization}
                    className={`toggle-switch ${settings.memoryOptimization ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('memoryOptimization', !settings.memoryOptimization)}
                    aria-describedby="memory-optimization-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="memory-optimization-desc" className="sr-only">
                  Memory optimization is currently {settings.memoryOptimization ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>
          </section>

          {/* Privacy Settings */}
          <section className="settings-section" aria-labelledby="privacy-heading">
            <h2 id="privacy-heading" className="section-title">Privacy</h2>
            
            {/* Analytics */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="analytics-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Anonymous Analytics</span>
                    <span className="toggle-description">
                      Help improve the app by sharing anonymous usage data
                    </span>
                  </span>
                  
                  <button
                    id="analytics-toggle"
                    role="switch"
                    aria-checked={settings.analytics}
                    className={`toggle-switch ${settings.analytics ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('analytics', !settings.analytics)}
                    aria-describedby="analytics-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="analytics-desc" className="sr-only">
                  Anonymous analytics are currently {settings.analytics ? 'enabled' : 'disabled'}
                </div>
              </div>
            </div>

            {/* Crash Reporting */}
            <div className="setting-group">
              <div className="setting-toggle">
                <label className="toggle-label" htmlFor="crash-reporting-toggle">
                  <span className="toggle-text">
                    <span className="toggle-title">Crash Reporting</span>
                    <span className="toggle-description">
                      Automatically send crash reports to help fix bugs
                    </span>
                  </span>
                  
                  <button
                    id="crash-reporting-toggle"
                    role="switch"
                    aria-checked={settings.crashReporting}
                    className={`toggle-switch ${settings.crashReporting ? 'toggle-on' : 'toggle-off'}`}
                    onClick={() => updateSetting('crashReporting', !settings.crashReporting)}
                    aria-describedby="crash-reporting-desc"
                  >
                    <span className="toggle-slider" aria-hidden="true"></span>
                  </button>
                </label>
                <div id="crash-reporting-desc" className="sr-only">
                  Crash reporting is currently {settings.crashReporting ? 'enabled' : 'disabled'}
                </div>
              </div>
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
          <h2 id="preview-heading" className="preview-title">Live Preview</h2>
          <div className="preview-content">
            <h3 className="preview-storylet-title">Sample Interactive Story</h3>
            <p className="preview-storylet-text">
              This preview shows how your settings affect the reading experience. 
              The text size, theme, and other visual settings are applied in real-time 
              so you can see exactly how stories will look.
            </p>
            <div className="preview-choices">
              <button className="preview-choice" disabled>
                📖 Continue reading (sample choice)
              </button>
              <button className="preview-choice" disabled>
                🔍 Investigate further (sample choice)  
              </button>
            </div>
          </div>
        </aside>
      </main>

      {/* Status region for screen readers */}
      <div className="status-region" aria-live="polite" role="status">
        {hasChanges && "Settings have been saved"}
      </div>
    </div>
  );
};

export default EnhancedSettingsScreen;