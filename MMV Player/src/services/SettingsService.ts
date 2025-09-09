interface UserSettings {
  textSize: 'small' | 'medium' | 'large';
  theme: 'light' | 'dark';
  autoSave: boolean;
  soundEnabled: boolean;
}

export class SettingsService {
  private static instance: SettingsService;
  private settings: UserSettings;
  private readonly STORAGE_KEY = 'mmv-player-settings';

  private constructor() {
    this.settings = this.loadSettings();
  }

  static getInstance(): SettingsService {
    if (!SettingsService.instance) {
      SettingsService.instance = new SettingsService();
    }
    return SettingsService.instance;
  }

  private getDefaultSettings(): UserSettings {
    return {
      textSize: 'medium',
      theme: 'dark',
      autoSave: true,
      soundEnabled: true,
    };
  }

  private loadSettings(): UserSettings {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...this.getDefaultSettings(), ...parsed };
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
    return this.getDefaultSettings();
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.settings));
      this.applyThemeToDocument();
      this.applyTextSizeToDocument();
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  }

  private applyThemeToDocument(): void {
    document.documentElement.setAttribute('data-theme', this.settings.theme);
  }

  private applyTextSizeToDocument(): void {
    document.documentElement.setAttribute('data-text-size', this.settings.textSize);
  }

  // Initialize settings when app starts
  initialize(): void {
    this.applyThemeToDocument();
    this.applyTextSizeToDocument();
  }

  // Getters
  getSettings(): UserSettings {
    return { ...this.settings };
  }

  getTextSize(): UserSettings['textSize'] {
    return this.settings.textSize;
  }

  getTheme(): UserSettings['theme'] {
    return this.settings.theme;
  }

  isAutoSaveEnabled(): boolean {
    return this.settings.autoSave;
  }

  isSoundEnabled(): boolean {
    return this.settings.soundEnabled;
  }

  // Setters
  setTextSize(size: UserSettings['textSize']): void {
    this.settings.textSize = size;
    this.saveSettings();
  }

  setTheme(theme: UserSettings['theme']): void {
    this.settings.theme = theme;
    this.saveSettings();
  }

  setAutoSave(enabled: boolean): void {
    this.settings.autoSave = enabled;
    this.saveSettings();
  }

  setSoundEnabled(enabled: boolean): void {
    this.settings.soundEnabled = enabled;
    this.saveSettings();
  }

  // Bulk update
  updateSettings(updates: Partial<UserSettings>): void {
    this.settings = { ...this.settings, ...updates };
    this.saveSettings();
  }

  // Reset to defaults
  resetToDefaults(): void {
    this.settings = this.getDefaultSettings();
    this.saveSettings();
  }
}

export default SettingsService;