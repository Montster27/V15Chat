import { Store } from '@tauri-apps/plugin-store';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';

export interface UserSettings {
  // Display Settings
  textSize: 'small' | 'medium' | 'large' | 'extra-large';
  theme: 'light' | 'dark' | 'high-contrast';
  reduceMotion: boolean;
  
  // Audio Settings
  soundEnabled: boolean;
  musicVolume: number; // 0-1
  sfxVolume: number; // 0-1
  hapticFeedback: boolean; // iOS/mobile haptic feedback
  
  // Gameplay Settings
  autoSave: boolean;
  saveSlots: number; // Number of save slots to keep
  autoAdvance: boolean; // Auto-advance text after reading
  autoAdvanceDelay: number; // Seconds to wait
  
  // Accessibility Settings
  screenReaderMode: boolean;
  highContrastImages: boolean;
  textToSpeech: boolean;
  simplifiedUI: boolean;
  colorBlindnessSupport: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  
  // Performance Settings
  animationQuality: 'low' | 'medium' | 'high';
  memoryOptimization: boolean;
  
  // Privacy Settings
  analytics: boolean;
  crashReporting: boolean;
}

export interface AccessibilityTest {
  id: string;
  name: string;
  description: string;
  category: 'color' | 'focus' | 'aria' | 'keyboard' | 'structure';
  severity: 'critical' | 'serious' | 'moderate' | 'minor';
  passed: boolean;
  element?: string;
  message: string;
  helpUrl?: string;
}

export class EnhancedSettingsService {
  private static instance: EnhancedSettingsService;
  private store: Store | null = null;
  private settings: UserSettings;
  private readonly STORE_NAME = 'settings.dat';
  private eventListeners: Map<string, () => void> = new Map();
  private accessibilityTests: AccessibilityTest[] = [];

  private constructor() {
    this.settings = this.getDefaultSettings();
    this.initializeStore();
  }

  static getInstance(): EnhancedSettingsService {
    if (!EnhancedSettingsService.instance) {
      EnhancedSettingsService.instance = new EnhancedSettingsService();
    }
    return EnhancedSettingsService.instance;
  }

  private async initializeStore(): Promise<void> {
    try {
      this.store = new Store(this.STORE_NAME);
      await this.loadSettings();
      this.setupIOSLifecycleListeners();
    } catch (error) {
      console.error('Failed to initialize settings store:', error);
      // Fallback to localStorage
      this.loadFromLocalStorage();
    }
  }

  private setupIOSLifecycleListeners(): void {
    // Listen for iOS app lifecycle events
    if (typeof window !== 'undefined' && 'ontouchstart' in window) {
      // iOS-specific lifecycle management
      listen('ios-app-will-resign-active', this.handleAppWillResignActive.bind(this));
      listen('ios-app-did-become-active', this.handleAppDidBecomeActive.bind(this));
      listen('ios-memory-warning', this.handleMemoryWarning.bind(this));
      
      // Web lifecycle events for PWA
      document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
      window.addEventListener('beforeunload', this.handleBeforeUnload.bind(this));
    }
  }

  private async handleAppWillResignActive(): Promise<void> {
    console.log('iOS: App will resign active - saving settings and releasing resources');
    await this.saveSettings();
    emit('release-heavy-resources');
  }

  private async handleAppDidBecomeActive(): Promise<void> {
    console.log('iOS: App did become active - reloading settings');
    await this.loadSettings();
    emit('reload-heavy-resources');
  }

  private async handleMemoryWarning(): Promise<void> {
    console.warn('iOS: Memory warning received - releasing non-essential resources');
    emit('memory-pressure-release');
    
    // Optimize settings for low memory
    if (this.settings.memoryOptimization) {
      await this.updateSettings({
        animationQuality: 'low',
        reduceMotion: true
      });
    }
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      this.saveSettings();
      emit('app-backgrounded');
    } else {
      emit('app-foregrounded');
    }
  }

  private handleBeforeUnload(): void {
    // Synchronous save for web
    this.saveToLocalStorage();
  }

  private getDefaultSettings(): UserSettings {
    return {
      // Display
      textSize: 'medium',
      theme: 'dark',
      reduceMotion: false,
      
      // Audio
      soundEnabled: true,
      musicVolume: 0.7,
      sfxVolume: 0.8,
      hapticFeedback: true,
      
      // Gameplay
      autoSave: true,
      saveSlots: 10,
      autoAdvance: false,
      autoAdvanceDelay: 3,
      
      // Accessibility
      screenReaderMode: false,
      highContrastImages: false,
      textToSpeech: false,
      simplifiedUI: false,
      colorBlindnessSupport: 'none',
      
      // Performance
      animationQuality: 'medium',
      memoryOptimization: false,
      
      // Privacy
      analytics: false,
      crashReporting: true
    };
  }

  private async loadSettings(): Promise<void> {
    try {
      if (this.store) {
        const storedSettings = await this.store.get<UserSettings>('settings');
        if (storedSettings) {
          this.settings = { ...this.getDefaultSettings(), ...storedSettings };
        }
      } else {
        this.loadFromLocalStorage();
      }
      
      this.applySettingsToDocument();
      this.detectSystemPreferences();
    } catch (error) {
      console.error('Failed to load settings:', error);
      this.loadFromLocalStorage();
    }
  }

  private loadFromLocalStorage(): void {
    try {
      const stored = localStorage.getItem('mmv-enhanced-settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.settings = { ...this.getDefaultSettings(), ...parsed };
      }
    } catch (error) {
      console.error('Failed to load from localStorage:', error);
    }
  }

  private async saveSettings(): Promise<void> {
    try {
      if (this.store) {
        await this.store.set('settings', this.settings);
        await this.store.save();
      } else {
        this.saveToLocalStorage();
      }
      
      this.applySettingsToDocument();
      emit('settings-changed', this.settings);
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.saveToLocalStorage();
    }
  }

  private saveToLocalStorage(): void {
    try {
      localStorage.setItem('mmv-enhanced-settings', JSON.stringify(this.settings));
    } catch (error) {
      console.error('Failed to save to localStorage:', error);
    }
  }

  private detectSystemPreferences(): void {
    if (typeof window === 'undefined') return;

    // Detect system preferences
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prefersHighContrast = window.matchMedia('(prefers-contrast: high)').matches;
    const prefersColorScheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

    // Auto-apply system preferences if not explicitly set
    if (prefersReducedMotion && !this.settings.reduceMotion) {
      this.settings.reduceMotion = true;
    }

    if (prefersHighContrast && this.settings.theme !== 'high-contrast') {
      this.settings.theme = 'high-contrast';
    }

    // Listen for system preference changes
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
      if (e.matches) {
        this.updateSettings({ reduceMotion: true });
      }
    });

    window.matchMedia('(prefers-contrast: high)').addEventListener('change', (e) => {
      if (e.matches) {
        this.updateSettings({ theme: 'high-contrast' });
      }
    });
  }

  private applySettingsToDocument(): void {
    const root = document.documentElement;
    
    // Apply theme
    root.setAttribute('data-theme', this.settings.theme);
    
    // Apply text size
    root.setAttribute('data-text-size', this.settings.textSize);
    
    // Apply motion preferences
    root.setAttribute('data-reduce-motion', this.settings.reduceMotion.toString());
    
    // Apply accessibility settings
    root.setAttribute('data-screen-reader', this.settings.screenReaderMode.toString());
    root.setAttribute('data-high-contrast-images', this.settings.highContrastImages.toString());
    root.setAttribute('data-simplified-ui', this.settings.simplifiedUI.toString());
    root.setAttribute('data-color-blindness', this.settings.colorBlindnessSupport);
    
    // Apply performance settings
    root.setAttribute('data-animation-quality', this.settings.animationQuality);
  }

  // Accessibility Testing
  async runAccessibilityTests(): Promise<AccessibilityTest[]> {
    this.accessibilityTests = [];

    try {
      // Import axe-core dynamically
      const axe = await import('@axe-core/react');
      
      const results = await new Promise<any>((resolve, reject) => {
        if (typeof axe.default === 'function') {
          axe.default(document, {}, (err: any, results: any) => {
            if (err) reject(err);
            else resolve(results);
          });
        } else {
          reject(new Error('axe-core not properly loaded'));
        }
      });

      // Convert axe results to our format
      [...results.violations, ...results.incomplete].forEach((violation: any) => {
        violation.nodes.forEach((node: any) => {
          this.accessibilityTests.push({
            id: `${violation.id}-${node.target[0]}`,
            name: violation.id,
            description: violation.description,
            category: this.mapAxeTagToCategory(violation.tags),
            severity: violation.impact as 'critical' | 'serious' | 'moderate' | 'minor',
            passed: false,
            element: node.target[0],
            message: node.failureSummary || violation.help,
            helpUrl: violation.helpUrl
          });
        });
      });

      // Add manual checks
      this.addManualAccessibilityChecks();

    } catch (error) {
      console.error('Failed to run accessibility tests:', error);
      this.addManualAccessibilityChecks();
    }

    return this.accessibilityTests;
  }

  private mapAxeTagToCategory(tags: string[]): AccessibilityTest['category'] {
    if (tags.includes('color')) return 'color';
    if (tags.includes('focus')) return 'focus';
    if (tags.includes('aria')) return 'aria';
    if (tags.includes('keyboard')) return 'keyboard';
    return 'structure';
  }

  private addManualAccessibilityChecks(): void {
    // Add manual accessibility checks
    const manualChecks = [
      {
        id: 'color-only-cues',
        name: 'Color-only Information',
        description: 'Check if information is conveyed through color alone',
        category: 'color' as const,
        severity: 'serious' as const,
        message: 'Verify that no information is conveyed through color alone'
      },
      {
        id: 'keyboard-navigation',
        name: 'Keyboard Navigation',
        description: 'Check if all interactive elements are keyboard accessible',
        category: 'keyboard' as const,
        severity: 'critical' as const,
        message: 'Test that Tab, Enter, and Arrow keys work for all controls'
      },
      {
        id: 'focus-indicators',
        name: 'Focus Indicators',
        description: 'Check if focus indicators are visible and clear',
        category: 'focus' as const,
        severity: 'serious' as const,
        message: 'Verify focus rings are visible on all interactive elements'
      }
    ];

    manualChecks.forEach(check => {
      this.accessibilityTests.push({
        ...check,
        passed: false,
        element: 'manual-check'
      });
    });
  }

  // Public getters and setters
  async initialize(): Promise<void> {
    await this.loadSettings();
  }

  getSettings(): UserSettings {
    return { ...this.settings };
  }

  async updateSettings(updates: Partial<UserSettings>): Promise<void> {
    this.settings = { ...this.settings, ...updates };
    await this.saveSettings();
  }

  async resetToDefaults(): Promise<void> {
    this.settings = this.getDefaultSettings();
    await this.saveSettings();
  }

  // Specific setters for common operations
  async setTheme(theme: UserSettings['theme']): Promise<void> {
    await this.updateSettings({ theme });
  }

  async setTextSize(textSize: UserSettings['textSize']): Promise<void> {
    await this.updateSettings({ textSize });
  }

  async setHapticFeedback(enabled: boolean): Promise<void> {
    await this.updateSettings({ hapticFeedback: enabled });
    
    // Trigger haptic feedback on iOS if enabled
    if (enabled && typeof window !== 'undefined') {
      try {
        await invoke('trigger_haptic_feedback', { type: 'light' });
      } catch (error) {
        console.log('Haptic feedback not available:', error);
      }
    }
  }

  // Event management
  onSettingsChange(callback: (settings: UserSettings) => void): () => void {
    const unlisten = listen<UserSettings>('settings-changed', (event) => {
      callback(event.payload);
    });

    return () => {
      unlisten.then(fn => fn());
    };
  }

  // iOS-specific methods
  async releaseMemory(): Promise<void> {
    emit('release-heavy-resources');
  }

  async optimizeForLowMemory(): Promise<void> {
    await this.updateSettings({
      memoryOptimization: true,
      animationQuality: 'low',
      reduceMotion: true
    });
  }

  // Accessibility helpers
  isHighContrastEnabled(): boolean {
    return this.settings.theme === 'high-contrast' || this.settings.highContrastImages;
  }

  isScreenReaderMode(): boolean {
    return this.settings.screenReaderMode;
  }

  shouldReduceMotion(): boolean {
    return this.settings.reduceMotion;
  }

  getColorBlindnessFilter(): string {
    const filters = {
      'none': 'none',
      'protanopia': 'url(#protanopia-filter)',
      'deuteranopia': 'url(#deuteranopia-filter)',
      'tritanopia': 'url(#tritanopia-filter)'
    };
    return filters[this.settings.colorBlindnessSupport];
  }
}

export default EnhancedSettingsService;