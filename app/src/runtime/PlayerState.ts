export interface PlayerState {
  // Core game variables
  stress: number;
  money: number;
  
  // Dynamic flags and counters
  flags: Record<string, boolean>;
  counters: Record<string, number>;
  
  // Narrative tracking
  visitedStoryletIds: Set<string>;
  completedArcIds: Set<string>;
  acquiredClueIds: Set<string>;
  
  // Session info
  currentArcId?: string;
  currentStoryletId?: string;
  startTime: number;
  
  // Mini-game results
  miniGameResults: Array<{
    id: string;
    template: string;
    success: boolean;
    completedAt: number;
    duration: number;
  }>;
}

export interface PlayerStateSnapshot {
  timestamp: number;
  state: PlayerState;
  storyletId: string;
  action?: string;
}

export class PlayerStateManager {
  private state: PlayerState;
  private snapshots: PlayerStateSnapshot[] = [];
  private maxSnapshots = 100;

  constructor(initialState?: Partial<PlayerState>) {
    this.state = this.createInitialState(initialState);
  }

  private createInitialState(overrides?: Partial<PlayerState>): PlayerState {
    return {
      stress: 0,
      money: 100,
      flags: {},
      counters: {},
      visitedStoryletIds: new Set(),
      completedArcIds: new Set(),
      acquiredClueIds: new Set(),
      startTime: Date.now(),
      miniGameResults: [],
      ...overrides
    };
  }

  getState(): Readonly<PlayerState> {
    return { ...this.state };
  }

  getVariable(key: string): number | boolean | undefined {
    if (key === 'stress') return this.state.stress;
    if (key === 'money') return this.state.money;
    if (key in this.state.flags) return this.state.flags[key];
    if (key in this.state.counters) return this.state.counters[key];
    return undefined;
  }

  setVariable(key: string, value: number | boolean): void {
    if (key === 'stress' && typeof value === 'number') {
      this.state.stress = Math.max(0, Math.min(100, value));
    } else if (key === 'money' && typeof value === 'number') {
      this.state.money = Math.max(0, value);
    } else if (typeof value === 'boolean') {
      this.state.flags[key] = value;
    } else if (typeof value === 'number') {
      this.state.counters[key] = value;
    }
  }

  applyEffect(effect: Record<string, any>): void {
    Object.entries(effect).forEach(([key, value]) => {
      if (typeof value === 'number') {
        const current = this.getVariable(key);
        if (typeof current === 'number') {
          this.setVariable(key, current + value);
        } else {
          this.setVariable(key, value);
        }
      } else if (typeof value === 'boolean') {
        this.setVariable(key, value);
      }
    });
  }

  visitStorylet(storyletId: string, arcId?: string): void {
    this.state.visitedStoryletIds.add(storyletId);
    if (arcId) {
      this.state.currentArcId = arcId;
    }
    this.state.currentStoryletId = storyletId;
  }

  acquireClue(clueId: string): boolean {
    const wasNew = !this.state.acquiredClueIds.has(clueId);
    this.state.acquiredClueIds.add(clueId);
    return wasNew;
  }

  completeArc(arcId: string): void {
    this.state.completedArcIds.add(arcId);
  }

  recordMiniGameResult(id: string, template: string, success: boolean, duration: number): void {
    this.state.miniGameResults.push({
      id,
      template,
      success,
      completedAt: Date.now(),
      duration
    });
  }

  hasVisitedStorylet(storyletId: string): boolean {
    return this.state.visitedStoryletIds.has(storyletId);
  }

  hasCompletedArc(arcId: string): boolean {
    return this.state.completedArcIds.has(arcId);
  }

  hasClue(clueId: string): boolean {
    return this.state.acquiredClueIds.has(clueId);
  }

  createSnapshot(storyletId: string, action?: string): void {
    const snapshot: PlayerStateSnapshot = {
      timestamp: Date.now(),
      state: { ...this.state },
      storyletId,
      action
    };
    
    this.snapshots.push(snapshot);
    
    // Keep only recent snapshots
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots = this.snapshots.slice(-this.maxSnapshots);
    }
  }

  getSnapshots(): readonly PlayerStateSnapshot[] {
    return [...this.snapshots];
  }

  restoreSnapshot(index: number): boolean {
    if (index >= 0 && index < this.snapshots.length) {
      this.state = { ...this.snapshots[index].state };
      return true;
    }
    return false;
  }

  reset(newState?: Partial<PlayerState>): void {
    this.state = this.createInitialState(newState);
    this.snapshots = [];
  }

  // Convert to format compatible with existing runtime store
  toLegacyVars(): Record<string, number> {
    return {
      stress: this.state.stress,
      money: this.state.money,
      ...this.state.counters
    };
  }

  // Import from existing runtime store format
  fromLegacyVars(vars: Record<string, number>, journalClueIds: string[] = []): void {
    this.state.stress = vars.stress || 0;
    this.state.money = vars.money || 100;
    
    Object.entries(vars).forEach(([key, value]) => {
      if (key !== 'stress' && key !== 'money') {
        this.state.counters[key] = value;
      }
    });
    
    journalClueIds.forEach(clueId => {
      this.state.acquiredClueIds.add(clueId);
    });
  }
}