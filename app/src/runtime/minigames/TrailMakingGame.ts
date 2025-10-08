import { MiniGameImplementation, type TrailMakingConfig, type MiniGameResult, type ParameterMetadata, type TemplateMetadata } from '../MiniGameEngine';

interface Target {
  id: string;
  label: string;
  x: number;
  y: number;
  order: number;
}

interface TrailMakingState {
  targets: Target[];
  currentTargetIndex: number;
  connectedTargets: string[];
  errors: number;
  phase: 'playing' | 'complete';
  startTime: number;
  lastClickTime: number;
}

export class TrailMakingGame extends MiniGameImplementation<TrailMakingConfig> {

  initialize(): TrailMakingState {
    const targets = this.generateTargets();

    return {
      targets,
      currentTargetIndex: 0,
      connectedTargets: [],
      errors: 0,
      phase: 'playing',
      startTime: Date.now(),
      lastClickTime: Date.now()
    };
  }

  processAction(currentState: TrailMakingState, action: any): TrailMakingState {
    const newState = { ...currentState };

    switch (action.type) {
      case 'TARGET_CLICK':
        if (newState.phase === 'playing') {
          const clickedTarget = newState.targets.find(t => t.id === action.targetId);
          if (!clickedTarget) break;

          const expectedTarget = newState.targets[newState.currentTargetIndex];

          if (clickedTarget.id === expectedTarget.id) {
            // Correct target clicked
            newState.connectedTargets.push(clickedTarget.id);
            newState.currentTargetIndex++;
            newState.lastClickTime = Date.now();

            // Check if completed
            if (newState.currentTargetIndex >= newState.targets.length) {
              newState.phase = 'complete';
            }
          } else {
            // Wrong target clicked - record error
            newState.errors++;
          }
        }
        break;

      case 'TIMEOUT':
        newState.phase = 'complete';
        break;

      default:
        break;
    }

    return newState;
  }

  checkCompletion(currentState: TrailMakingState): MiniGameResult | null {
    if (currentState.phase !== 'complete') {
      return null;
    }

    const completedAll = currentState.currentTargetIndex >= this.config.targetCount;
    const baseTime = Date.now() - currentState.startTime;
    const penaltyTime = currentState.errors * this.config.penaltyPerError;
    const totalTime = baseTime + penaltyTime;

    // Success if completed with reasonable errors (< 20% error rate)
    const maxAllowedErrors = Math.ceil(this.config.targetCount * 0.2);
    const success = completedAll && currentState.errors <= maxAllowedErrors;

    return {
      success,
      score: this.calculateScore(totalTime, currentState.errors, completedAll),
      timeElapsed: totalTime,
      details: {
        completedAll,
        errors: currentState.errors,
        baseTime,
        penaltyTime,
        totalTime,
        mode: this.config.mode,
        targetsConnected: currentState.connectedTargets.length,
        totalTargets: this.config.targetCount
      }
    };
  }

  validateConfig(): { valid: boolean; errors: string[]; } {
    const errors: string[] = [];

    if (this.config.mode !== 'A' && this.config.mode !== 'B') {
      errors.push('Mode must be "A" or "B"');
    }

    if (this.config.targetCount < 3 || this.config.targetCount > 26) {
      errors.push('Target count must be between 3 and 26');
    }

    if (this.config.mode === 'B' && this.config.targetCount > 13) {
      errors.push('For mode B, target count should not exceed 13 (1-A-2-B...13)');
    }

    if (this.config.gridSize.width < 200 || this.config.gridSize.width > 1000) {
      errors.push('Grid width must be between 200 and 1000');
    }

    if (this.config.gridSize.height < 200 || this.config.gridSize.height > 1000) {
      errors.push('Grid height must be between 200 and 1000');
    }

    if (this.config.targetSize < 20 || this.config.targetSize > 100) {
      errors.push('Target size must be between 20 and 100');
    }

    if (this.config.penaltyPerError < 0 || this.config.penaltyPerError > 10000) {
      errors.push('Penalty per error must be between 0ms and 10000ms');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  getDefaultScore(result: MiniGameResult): number {
    if (!result.success) return 0;

    // Score based on time and errors (lower is better)
    // Convert to a positive score where faster = higher score
    const maxTime = 120000; // 2 minutes baseline
    const timeScore = Math.max(0, maxTime - result.timeElapsed) / 1000;
    const errorPenalty = result.details.errors * 5;

    return Math.max(0, Math.round(timeScore - errorPenalty));
  }

  getParameterMetadata(): ParameterMetadata[] {
    return [
      {
        key: 'mode',
        displayName: 'Mode',
        description: 'Mode A (numbers only) or Mode B (alternating numbers/letters)',
        type: 'select',
        options: [
          { value: 'A', label: 'Mode A - Numbers Only (1→2→3...)' },
          { value: 'B', label: 'Mode B - Alternating (1→A→2→B...)' }
        ],
        defaultValue: 'A',
        required: true
      },
      {
        key: 'targetCount',
        displayName: 'Number of Targets',
        description: 'How many targets to connect',
        type: 'number',
        min: 3,
        max: 26,
        step: 1,
        defaultValue: 10,
        required: true
      },
      {
        key: 'targetSize',
        displayName: 'Target Size',
        description: 'Size of each target circle (pixels)',
        type: 'number',
        min: 20,
        max: 100,
        step: 5,
        defaultValue: 40,
        required: true
      },
      {
        key: 'penaltyPerError',
        displayName: 'Error Penalty',
        description: 'Time penalty in milliseconds for each error',
        type: 'number',
        min: 0,
        max: 5000,
        step: 500,
        defaultValue: 2000,
        required: true
      }
    ];
  }

  getTemplateMetadata(): TemplateMetadata {
    return {
      id: 'trail-making',
      name: 'Trail Making',
      description: 'Connect targets in order - tests processing speed and attention',
      icon: '🔗',
      category: 'Cognitive',
      parameters: this.getParameterMetadata()
    };
  }

  private calculateScore(totalTime: number, errors: number, completed: boolean): number {
    if (!completed) return 0;

    const maxTime = 120000; // 2 minutes
    const timeScore = Math.max(0, (maxTime - totalTime) / 1000);
    const errorPenalty = errors * 5;

    return Math.max(0, Math.round(timeScore - errorPenalty));
  }

  private generateTargets(): Target[] {
    const targets: Target[] = [];
    const { mode, targetCount, gridSize, targetSize } = this.config;

    // Generate sequence based on mode
    const sequence: string[] = [];
    if (mode === 'A') {
      // Mode A: 1, 2, 3, 4...
      for (let i = 1; i <= targetCount; i++) {
        sequence.push(String(i));
      }
    } else {
      // Mode B: 1, A, 2, B, 3, C...
      for (let i = 0; i < targetCount; i++) {
        if (i % 2 === 0) {
          sequence.push(String((i / 2) + 1)); // 1, 2, 3...
        } else {
          const letterIndex = Math.floor(i / 2);
          sequence.push(String.fromCharCode(65 + letterIndex)); // A, B, C...
        }
      }
    }

    // Generate random positions for each target (ensuring no overlap)
    const positions: Array<{ x: number; y: number }> = [];
    const margin = targetSize * 2;
    const minDistance = targetSize * 2.5;

    for (let i = 0; i < targetCount; i++) {
      let x: number, y: number;
      let attempts = 0;
      const maxAttempts = 100;

      do {
        x = margin + Math.random() * (gridSize.width - margin * 2);
        y = margin + Math.random() * (gridSize.height - margin * 2);
        attempts++;

        if (attempts > maxAttempts) {
          // Fallback to grid layout if random placement fails
          const cols = Math.ceil(Math.sqrt(targetCount));
          const row = Math.floor(i / cols);
          const col = i % cols;
          x = (gridSize.width / (cols + 1)) * (col + 1);
          y = (gridSize.height / (Math.ceil(targetCount / cols) + 1)) * (row + 1);
          break;
        }
      } while (this.isTooClose(x, y, positions, minDistance));

      positions.push({ x, y });

      targets.push({
        id: `target-${i}`,
        label: sequence[i],
        x,
        y,
        order: i
      });
    }

    return targets;
  }

  private isTooClose(
    x: number,
    y: number,
    positions: Array<{ x: number; y: number }>,
    minDistance: number
  ): boolean {
    return positions.some(pos => {
      const dx = x - pos.x;
      const dy = y - pos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      return distance < minDistance;
    });
  }
}
