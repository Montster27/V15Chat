/**
 * Accessibility utilities for MMV Interactive Fiction Player
 * Provides helper functions for managing ARIA live regions, focus management, and screen reader announcements
 */

export interface AriaLiveOptions {
  priority?: 'polite' | 'assertive';
  atomic?: boolean;
  delay?: number;
  clearPrevious?: boolean;
}

export class AccessibilityManager {
  private static instance: AccessibilityManager;
  private politeRegion: HTMLElement | null = null;
  private assertiveRegion: HTMLElement | null = null;
  private announceTimeout: number | null = null;

  private constructor() {
    this.initializeAriaLiveRegions();
  }

  static getInstance(): AccessibilityManager {
    if (!AccessibilityManager.instance) {
      AccessibilityManager.instance = new AccessibilityManager();
    }
    return AccessibilityManager.instance;
  }

  private initializeAriaLiveRegions(): void {
    // Find existing live regions or create them
    this.politeRegion = document.getElementById('aria-live-polite');
    this.assertiveRegion = document.getElementById('aria-live-assertive');

    if (!this.politeRegion) {
      this.politeRegion = document.createElement('div');
      this.politeRegion.id = 'aria-live-polite';
      this.politeRegion.className = 'status-region';
      this.politeRegion.setAttribute('aria-live', 'polite');
      this.politeRegion.setAttribute('aria-atomic', 'false');
      this.politeRegion.setAttribute('role', 'status');
      document.body.appendChild(this.politeRegion);
    }

    if (!this.assertiveRegion) {
      this.assertiveRegion = document.createElement('div');
      this.assertiveRegion.id = 'aria-live-assertive';
      this.assertiveRegion.className = 'status-region';
      this.assertiveRegion.setAttribute('aria-live', 'assertive');
      this.assertiveRegion.setAttribute('aria-atomic', 'true');
      this.assertiveRegion.setAttribute('role', 'alert');
      document.body.appendChild(this.assertiveRegion);
    }
  }

  /**
   * Announce text to screen readers via ARIA live regions
   */
  announce(message: string, options: AriaLiveOptions = {}): void {
    const {
      priority = 'polite',
      atomic = false,
      delay = 0,
      clearPrevious = true
    } = options;

    const region = priority === 'assertive' ? this.assertiveRegion : this.politeRegion;
    
    if (!region) {
      console.warn('ARIA live region not available');
      return;
    }

    const performAnnouncement = () => {
      if (clearPrevious) {
        region.textContent = '';
      }

      // Small delay to ensure screen readers notice the change
      setTimeout(() => {
        region.setAttribute('aria-atomic', atomic.toString());
        if (clearPrevious) {
          region.textContent = message;
        } else {
          region.textContent += (region.textContent ? ' ' : '') + message;
        }
      }, 50);
    };

    if (delay > 0) {
      if (this.announceTimeout) {
        clearTimeout(this.announceTimeout);
      }
      this.announceTimeout = window.setTimeout(performAnnouncement, delay);
    } else {
      performAnnouncement();
    }
  }

  /**
   * Announce success messages
   */
  announceSuccess(message: string): void {
    this.announce(`Success: ${message}`, { 
      priority: 'polite',
      atomic: true 
    });
  }

  /**
   * Announce error messages
   */
  announceError(message: string): void {
    this.announce(`Error: ${message}`, { 
      priority: 'assertive',
      atomic: true 
    });
  }

  /**
   * Announce status updates
   */
  announceStatus(message: string): void {
    this.announce(`Status: ${message}`, { 
      priority: 'polite',
      atomic: false 
    });
  }

  /**
   * Clear all live region content
   */
  clearAnnouncements(): void {
    if (this.politeRegion) this.politeRegion.textContent = '';
    if (this.assertiveRegion) this.assertiveRegion.textContent = '';
    if (this.announceTimeout) {
      clearTimeout(this.announceTimeout);
      this.announceTimeout = null;
    }
  }

  /**
   * Focus management utilities
   */
  focus = {
    /**
     * Move focus to element with proper handling
     */
    moveTo: (element: HTMLElement | string, options: { preventScroll?: boolean } = {}): boolean => {
      const targetElement = typeof element === 'string' 
        ? document.getElementById(element) || document.querySelector(element)
        : element;

      if (targetElement instanceof HTMLElement) {
        if (targetElement.tabIndex === -1) {
          targetElement.tabIndex = -1;
        }
        targetElement.focus({ preventScroll: options.preventScroll });
        return true;
      }
      return false;
    },

    /**
     * Focus first focusable element in container
     */
    firstIn: (container: HTMLElement): boolean => {
      const focusable = this.getFocusableElements(container);
      if (focusable.length > 0) {
        focusable[0].focus();
        return true;
      }
      return false;
    },

    /**
     * Focus last focusable element in container
     */
    lastIn: (container: HTMLElement): boolean => {
      const focusable = this.getFocusableElements(container);
      if (focusable.length > 0) {
        focusable[focusable.length - 1].focus();
        return true;
      }
      return false;
    },

    /**
     * Trap focus within container (for modals)
     */
    trapIn: (container: HTMLElement): () => void => {
      const focusable = this.getFocusableElements(container);
      let lastFocused: Element | null = null;

      const handleTab = (e: KeyboardEvent) => {
        if (e.key !== 'Tab' || focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const current = document.activeElement;

        if (e.shiftKey) {
          // Shift + Tab
          if (current === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          // Tab
          if (current === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      const handleFocusIn = (e: FocusEvent) => {
        const target = e.target as Element;
        if (!container.contains(target) && focusable.length > 0) {
          e.preventDefault();
          if (lastFocused && container.contains(lastFocused)) {
            (lastFocused as HTMLElement).focus();
          } else {
            focusable[0].focus();
          }
        } else {
          lastFocused = target;
        }
      };

      document.addEventListener('keydown', handleTab);
      document.addEventListener('focusin', handleFocusIn);

      // Focus first element
      if (focusable.length > 0) {
        focusable[0].focus();
      }

      // Return cleanup function
      return () => {
        document.removeEventListener('keydown', handleTab);
        document.removeEventListener('focusin', handleFocusIn);
      };
    }
  };

  /**
   * Get all focusable elements within a container
   */
  private getFocusableElements(container: HTMLElement): HTMLElement[] {
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ].join(',');

    const elements = Array.from(container.querySelectorAll(selector)) as HTMLElement[];
    
    return elements.filter(element => {
      const style = window.getComputedStyle(element);
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        !element.hasAttribute('aria-hidden') &&
        element.offsetWidth > 0 &&
        element.offsetHeight > 0
      );
    });
  }

  /**
   * ARIA utilities
   */
  aria = {
    /**
     * Set ARIA label with fallback to title
     */
    setLabel: (element: HTMLElement, label: string): void => {
      element.setAttribute('aria-label', label);
    },

    /**
     * Set ARIA described by
     */
    setDescribedBy: (element: HTMLElement, descriptionId: string): void => {
      const existing = element.getAttribute('aria-describedby');
      const ids = existing ? existing.split(' ') : [];
      if (!ids.includes(descriptionId)) {
        ids.push(descriptionId);
        element.setAttribute('aria-describedby', ids.join(' '));
      }
    },

    /**
     * Set ARIA expanded state
     */
    setExpanded: (element: HTMLElement, expanded: boolean): void => {
      element.setAttribute('aria-expanded', expanded.toString());
    },

    /**
     * Set ARIA pressed state for toggle buttons
     */
    setPressed: (element: HTMLElement, pressed: boolean): void => {
      element.setAttribute('aria-pressed', pressed.toString());
    },

    /**
     * Set ARIA checked state for switches
     */
    setChecked: (element: HTMLElement, checked: boolean): void => {
      element.setAttribute('aria-checked', checked.toString());
    },

    /**
     * Set ARIA hidden state
     */
    setHidden: (element: HTMLElement, hidden: boolean): void => {
      if (hidden) {
        element.setAttribute('aria-hidden', 'true');
      } else {
        element.removeAttribute('aria-hidden');
      }
    },

    /**
     * Create description element and associate it
     */
    createDescription: (text: string, targetElement: HTMLElement): string => {
      const id = `desc-${Math.random().toString(36).substr(2, 9)}`;
      const desc = document.createElement('div');
      desc.id = id;
      desc.className = 'sr-only';
      desc.textContent = text;
      
      // Insert after target element
      targetElement.parentNode?.insertBefore(desc, targetElement.nextSibling);
      
      this.aria.setDescribedBy(targetElement, id);
      
      return id;
    }
  };

  /**
   * Keyboard navigation utilities
   */
  keyboard = {
    /**
     * Handle arrow key navigation in groups
     */
    handleArrowNavigation: (
      container: HTMLElement,
      direction: 'horizontal' | 'vertical' | 'grid',
      wrap: boolean = true
    ): (e: KeyboardEvent) => void => {
      return (e: KeyboardEvent) => {
        const items = this.getFocusableElements(container);
        const currentIndex = items.indexOf(document.activeElement as HTMLElement);
        
        if (currentIndex === -1) return;

        let nextIndex = currentIndex;
        const itemCount = items.length;

        switch (direction) {
          case 'horizontal':
            if (e.key === 'ArrowLeft') {
              nextIndex = wrap ? (currentIndex - 1 + itemCount) % itemCount : Math.max(0, currentIndex - 1);
            } else if (e.key === 'ArrowRight') {
              nextIndex = wrap ? (currentIndex + 1) % itemCount : Math.min(itemCount - 1, currentIndex + 1);
            }
            break;
          
          case 'vertical':
            if (e.key === 'ArrowUp') {
              nextIndex = wrap ? (currentIndex - 1 + itemCount) % itemCount : Math.max(0, currentIndex - 1);
            } else if (e.key === 'ArrowDown') {
              nextIndex = wrap ? (currentIndex + 1) % itemCount : Math.min(itemCount - 1, currentIndex + 1);
            }
            break;
          
          case 'grid':
            // For grid navigation, would need grid dimensions
            // This is a simplified version
            const columns = Math.ceil(Math.sqrt(itemCount));
            if (e.key === 'ArrowLeft') {
              nextIndex = currentIndex > 0 ? currentIndex - 1 : (wrap ? itemCount - 1 : currentIndex);
            } else if (e.key === 'ArrowRight') {
              nextIndex = currentIndex < itemCount - 1 ? currentIndex + 1 : (wrap ? 0 : currentIndex);
            } else if (e.key === 'ArrowUp') {
              nextIndex = currentIndex >= columns ? currentIndex - columns : (wrap ? currentIndex + columns * (Math.floor((itemCount - 1) / columns)) : currentIndex);
            } else if (e.key === 'ArrowDown') {
              nextIndex = currentIndex + columns < itemCount ? currentIndex + columns : (wrap ? currentIndex % columns : currentIndex);
            }
            break;
        }

        if (nextIndex !== currentIndex && (e.key.startsWith('Arrow'))) {
          e.preventDefault();
          items[nextIndex].focus();
        }
      };
    },

    /**
     * Handle home/end navigation
     */
    handleHomeEnd: (container: HTMLElement): (e: KeyboardEvent) => void => {
      return (e: KeyboardEvent) => {
        const items = this.getFocusableElements(container);
        if (items.length === 0) return;

        if (e.key === 'Home') {
          e.preventDefault();
          items[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          items[items.length - 1].focus();
        }
      };
    }
  };

  /**
   * Check if user prefers reduced motion
   */
  prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Check if user prefers high contrast
   */
  prefersHighContrast(): boolean {
    return window.matchMedia('(prefers-contrast: high)').matches;
  }

  /**
   * Check if user prefers dark color scheme
   */
  prefersDarkColorScheme(): boolean {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
}

// Export singleton instance
export const accessibilityManager = AccessibilityManager.getInstance();

// Export convenience functions
export const announce = (message: string, options?: AriaLiveOptions) => 
  accessibilityManager.announce(message, options);

export const announceSuccess = (message: string) => 
  accessibilityManager.announceSuccess(message);

export const announceError = (message: string) => 
  accessibilityManager.announceError(message);

export const announceStatus = (message: string) => 
  accessibilityManager.announceStatus(message);

export default AccessibilityManager;