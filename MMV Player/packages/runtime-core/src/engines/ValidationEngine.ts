import { ContentBundle } from '../types/gameState.js';
import { StoryManifest, Arc, Storylet, Clue, Minigame } from '../types/content.js';

export interface ValidationReport {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  summary: ValidationSummary;
}

export interface ValidationError {
  type: 'critical' | 'error';
  category: 'manifest' | 'arcs' | 'storylets' | 'clues' | 'minigames' | 'references';
  message: string;
  context?: string;
  suggestion?: string;
}

export interface ValidationWarning {
  type: 'warning' | 'info';
  category: 'manifest' | 'arcs' | 'storylets' | 'clues' | 'minigames' | 'references';
  message: string;
  context?: string;
  suggestion?: string;
}

export interface ValidationSummary {
  totalStorylets: number;
  totalArcs: number;
  totalClues: number;
  totalMinigames: number;
  reachableStorylets: number;
  unreachableStorylets: number;
  deadEndStorylets: number;
  brokenReferences: number;
}

export interface ValidationEngineOptions {
  strict?: boolean;
  checkReachability?: boolean;
  maxDepth?: number;
  debugMode?: boolean;
}

export class ValidationEngine {
  private options: ValidationEngineOptions;

  constructor(options: ValidationEngineOptions = {}) {
    this.options = {
      strict: false,
      checkReachability: true,
      maxDepth: 20,
      debugMode: false,
      ...options,
    };
  }

  /**
   * Validate entire content bundle
   */
  validateContentBundle(contentBundle: ContentBundle): ValidationReport {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate manifest
    this.validateManifest(contentBundle.manifest, errors, warnings);

    // Validate arcs
    this.validateArcs(contentBundle.arcs, contentBundle.storylets, errors, warnings);

    // Validate storylets
    this.validateStorylets(contentBundle.storylets, errors, warnings);

    // Validate clues
    this.validateClues(contentBundle.clues, contentBundle.storylets, errors, warnings);

    // Validate minigames
    this.validateMinigames(contentBundle.minigames, contentBundle.storylets, errors, warnings);

    // Validate cross-references
    this.validateReferences(contentBundle, errors, warnings);

    // Check reachability if enabled
    let reachabilityStats = { reachable: 0, unreachable: 0, deadEnds: 0 };
    if (this.options.checkReachability) {
      reachabilityStats = this.validateReachability(contentBundle, errors, warnings);
    }

    const summary: ValidationSummary = {
      totalStorylets: contentBundle.storylets.length,
      totalArcs: contentBundle.arcs.length,
      totalClues: contentBundle.clues.length,
      totalMinigames: contentBundle.minigames.length,
      reachableStorylets: reachabilityStats.reachable,
      unreachableStorylets: reachabilityStats.unreachable,
      deadEndStorylets: reachabilityStats.deadEnds,
      brokenReferences: errors.filter(e => e.category === 'references').length,
    };

    return {
      isValid: errors.filter(e => e.type === 'critical' || e.type === 'error').length === 0,
      errors,
      warnings,
      summary,
    };
  }

  private validateManifest(manifest: StoryManifest, errors: ValidationError[], warnings: ValidationWarning[]) {
    // Required fields
    if (!manifest.id) {
      errors.push({
        type: 'critical',
        category: 'manifest',
        message: 'Manifest missing required id',
        suggestion: 'Add a unique identifier for this story bundle',
      });
    }

    if (!manifest.name) {
      errors.push({
        type: 'error',
        category: 'manifest',
        message: 'Manifest missing name',
        suggestion: 'Add a display name for this story',
      });
    }

    if (!manifest.entryArc) {
      errors.push({
        type: 'critical',
        category: 'manifest',
        message: 'Manifest missing entry arc',
        suggestion: 'Specify which arc should be the starting point',
      });
    }

    // Version validation
    if (!manifest.version || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
      warnings.push({
        type: 'warning',
        category: 'manifest',
        message: 'Invalid or missing version format',
        context: manifest.version,
        suggestion: 'Use semantic versioning (e.g., "1.0.0")',
      });
    }

    // File references
    const requiredFiles = ['arcs', 'storylets', 'clues', 'minigames'];
    for (const fileType of requiredFiles) {
      if (!manifest.files[fileType as keyof typeof manifest.files]) {
        errors.push({
          type: 'error',
          category: 'manifest',
          message: `Missing file reference for ${fileType}`,
          suggestion: `Add "${fileType}: "${fileType}.json"" to files section`,
        });
      }
    }
  }

  private validateArcs(arcs: Arc[], storylets: Storylet[], errors: ValidationError[], warnings: ValidationWarning[]) {
    const arcIds = new Set<string>();
    const storyletIds = new Set(storylets.map(s => s.id));

    for (const arc of arcs) {
      // Check for duplicate IDs
      if (arcIds.has(arc.id)) {
        errors.push({
          type: 'critical',
          category: 'arcs',
          message: `Duplicate arc ID: ${arc.id}`,
          context: arc.id,
          suggestion: 'Ensure all arc IDs are unique',
        });
      }
      arcIds.add(arc.id);

      // Validate required fields
      if (!arc.name) {
        warnings.push({
          type: 'warning',
          category: 'arcs',
          message: `Arc "${arc.id}" missing name`,
          context: arc.id,
        });
      }

      // Validate initial storylet reference
      if (!storyletIds.has(arc.initialStorylet)) {
        errors.push({
          type: 'error',
          category: 'arcs',
          message: `Arc "${arc.id}" references non-existent initial storylet: ${arc.initialStorylet}`,
          context: arc.id,
          suggestion: 'Ensure the initial storylet exists in the storylets collection',
        });
      }

      // Validate storylet list
      for (const storyletId of arc.storylets) {
        if (!storyletIds.has(storyletId)) {
          errors.push({
            type: 'error',
            category: 'arcs',
            message: `Arc "${arc.id}" references non-existent storylet: ${storyletId}`,
            context: arc.id,
          });
        }
      }

      // Check if initial storylet is in storylets list
      if (!arc.storylets.includes(arc.initialStorylet)) {
        warnings.push({
          type: 'warning',
          category: 'arcs',
          message: `Arc "${arc.id}" initial storylet not in storylets list`,
          context: arc.id,
          suggestion: 'Add initial storylet to the storylets array',
        });
      }
    }

    // Check for orphaned storylets (not assigned to any arc)
    const assignedStorylets = new Set<string>();
    arcs.forEach(arc => arc.storylets.forEach(id => assignedStorylets.add(id)));
    
    for (const storylet of storylets) {
      if (!assignedStorylets.has(storylet.id)) {
        warnings.push({
          type: 'warning',
          category: 'arcs',
          message: `Storylet "${storylet.id}" not assigned to any arc`,
          context: storylet.id,
          suggestion: 'Add this storylet to an appropriate arc',
        });
      }
    }
  }

  private validateStorylets(storylets: Storylet[], errors: ValidationError[], warnings: ValidationWarning[]) {
    const storyletIds = new Set<string>();

    for (const storylet of storylets) {
      // Check for duplicates
      if (storyletIds.has(storylet.id)) {
        errors.push({
          type: 'critical',
          category: 'storylets',
          message: `Duplicate storylet ID: ${storylet.id}`,
          context: storylet.id,
        });
      }
      storyletIds.add(storylet.id);

      // Validate required fields
      if (!storylet.title) {
        warnings.push({
          type: 'warning',
          category: 'storylets',
          message: `Storylet "${storylet.id}" missing title`,
          context: storylet.id,
        });
      }

      if (!storylet.content) {
        warnings.push({
          type: 'warning',
          category: 'storylets',
          message: `Storylet "${storylet.id}" has empty content`,
          context: storylet.id,
        });
      }

      if (!storylet.arc) {
        errors.push({
          type: 'error',
          category: 'storylets',
          message: `Storylet "${storylet.id}" missing arc assignment`,
          context: storylet.id,
          suggestion: 'Assign this storylet to an arc',
        });
      }

      // Validate choices
      const choiceIds = new Set<string>();
      for (const [index, choice] of storylet.choices.entries()) {
        if (!choice.id) {
          errors.push({
            type: 'error',
            category: 'storylets',
            message: `Storylet "${storylet.id}" choice ${index} missing ID`,
            context: storylet.id,
          });
        }

        if (choiceIds.has(choice.id)) {
          errors.push({
            type: 'error',
            category: 'storylets',
            message: `Storylet "${storylet.id}" has duplicate choice ID: ${choice.id}`,
            context: storylet.id,
          });
        }
        choiceIds.add(choice.id);

        if (!choice.text) {
          warnings.push({
            type: 'warning',
            category: 'storylets',
            message: `Storylet "${storylet.id}" choice "${choice.id}" missing text`,
            context: storylet.id,
          });
        }
      }

      // Check for dead ends
      const hasValidExit = storylet.choices.some(c => c.targetStorylet === null) ||
                          storylet.choices.some(c => c.targetStorylet);
      
      if (!hasValidExit && storylet.choices.length > 0) {
        warnings.push({
          type: 'warning',
          category: 'storylets',
          message: `Storylet "${storylet.id}" may be a dead end`,
          context: storylet.id,
          suggestion: 'Ensure at least one choice leads somewhere or is a valid endpoint',
        });
      }
    }
  }

  private validateClues(clues: Clue[], storylets: Storylet[], errors: ValidationError[], warnings: ValidationWarning[]) {
    const clueIds = new Set<string>();
    const storyletIds = new Set(storylets.map(s => s.id));

    for (const clue of clues) {
      if (clueIds.has(clue.id)) {
        errors.push({
          type: 'critical',
          category: 'clues',
          message: `Duplicate clue ID: ${clue.id}`,
          context: clue.id,
        });
      }
      clueIds.add(clue.id);

      if (!clue.name) {
        warnings.push({
          type: 'warning',
          category: 'clues',
          message: `Clue "${clue.id}" missing name`,
          context: clue.id,
        });
      }

      // Validate related storylets
      for (const storyletId of clue.relatedStorylets) {
        if (!storyletIds.has(storyletId)) {
          errors.push({
            type: 'error',
            category: 'clues',
            message: `Clue "${clue.id}" references non-existent storylet: ${storyletId}`,
            context: clue.id,
          });
        }
      }

      // Validate related clues
      for (const relatedClueId of clue.relatedClues) {
        if (relatedClueId === clue.id) {
          warnings.push({
            type: 'warning',
            category: 'clues',
            message: `Clue "${clue.id}" references itself`,
            context: clue.id,
          });
        }
      }
    }

    // Validate related clue references exist (second pass)
    for (const clue of clues) {
      for (const relatedClueId of clue.relatedClues) {
        if (!clueIds.has(relatedClueId)) {
          errors.push({
            type: 'error',
            category: 'clues',
            message: `Clue "${clue.id}" references non-existent clue: ${relatedClueId}`,
            context: clue.id,
          });
        }
      }
    }
  }

  private validateMinigames(minigames: Minigame[], storylets: Storylet[], errors: ValidationError[], warnings: ValidationWarning[]) {
    const minigameIds = new Set<string>();
    const storyletIds = new Set(storylets.map(s => s.id));

    for (const minigame of minigames) {
      if (minigameIds.has(minigame.id)) {
        errors.push({
          type: 'critical',
          category: 'minigames',
          message: `Duplicate minigame ID: ${minigame.id}`,
          context: minigame.id,
        });
      }
      minigameIds.add(minigame.id);

      // Validate related storylets
      for (const storyletId of minigame.relatedStorylets) {
        if (!storyletIds.has(storyletId)) {
          errors.push({
            type: 'error',
            category: 'minigames',
            message: `Minigame "${minigame.id}" references non-existent storylet: ${storyletId}`,
            context: minigame.id,
          });
        }
      }

      // Validate time limit
      if (minigame.timeLimit <= 0) {
        warnings.push({
          type: 'warning',
          category: 'minigames',
          message: `Minigame "${minigame.id}" has invalid time limit`,
          context: minigame.id,
          suggestion: 'Set a positive time limit in seconds',
        });
      }

      // Validate max attempts
      if (minigame.maxAttempts !== null && minigame.maxAttempts <= 0) {
        warnings.push({
          type: 'warning',
          category: 'minigames',
          message: `Minigame "${minigame.id}" has invalid max attempts`,
          context: minigame.id,
        });
      }
    }
  }

  private validateReferences(contentBundle: ContentBundle, errors: ValidationError[], warnings: ValidationWarning[]) {
    const storyletIds = new Set(contentBundle.storylets.map(s => s.id));
    const clueIds = new Set(contentBundle.clues.map(c => c.id));
    const minigameIds = new Set(contentBundle.minigames.map(m => m.id));

    // Check storylet choice targets
    for (const storylet of contentBundle.storylets) {
      for (const choice of storylet.choices) {
        if (choice.targetStorylet && 
            choice.targetStorylet !== null && 
            !storyletIds.has(choice.targetStorylet)) {
          errors.push({
            type: 'error',
            category: 'references',
            message: `Storylet "${storylet.id}" choice "${choice.id}" targets non-existent storylet: ${choice.targetStorylet}`,
            context: `${storylet.id} -> ${choice.targetStorylet}`,
          });
        }

        // Note: Minigame references would be validated here if Choice interface included minigameRef property
      }

      // Check effect references
      for (const effect of storylet.effects) {
        if (effect.type === 'add_clue' && effect.clue && !clueIds.has(effect.clue)) {
          errors.push({
            type: 'error',
            category: 'references',
            message: `Storylet "${storylet.id}" effect references non-existent clue: ${effect.clue}`,
            context: storylet.id,
          });
        }
      }
    }
  }

  private validateReachability(contentBundle: ContentBundle, errors: ValidationError[], warnings: ValidationWarning[]): { reachable: number; unreachable: number; deadEnds: number } {
    // Find entry point
    const entryArc = contentBundle.arcs.find(arc => arc.id === contentBundle.manifest.entryArc);
    if (!entryArc) {
      errors.push({
        type: 'critical',
        category: 'references',
        message: `Entry arc not found: ${contentBundle.manifest.entryArc}`,
        context: contentBundle.manifest.entryArc,
      });
      return { reachable: 0, unreachable: contentBundle.storylets.length, deadEnds: 0 };
    }

    const entryStorylet = contentBundle.storylets.find(s => s.id === entryArc.initialStorylet);
    if (!entryStorylet) {
      errors.push({
        type: 'critical', 
        category: 'references',
        message: `Entry storylet not found: ${entryArc.initialStorylet}`,
        context: entryArc.initialStorylet,
      });
      return { reachable: 0, unreachable: contentBundle.storylets.length, deadEnds: 0 };
    }

    // Perform reachability analysis
    const reachable = this.findReachableStorylets(entryStorylet, contentBundle.storylets);
    const unreachable = contentBundle.storylets.filter(s => !reachable.has(s.id));

    // Report unreachable storylets
    for (const storylet of unreachable) {
      warnings.push({
        type: 'warning',
        category: 'references',
        message: `Storylet "${storylet.id}" is unreachable from entry point`,
        context: storylet.id,
        suggestion: 'Add a path from the entry point or another reachable storylet',
      });
    }

    // Find dead ends
    let deadEnds = 0;
    for (const storylet of contentBundle.storylets) {
      const hasExit = storylet.choices.some(c => c.targetStorylet === null) ||
                     storylet.choices.some(c => c.targetStorylet);
      if (!hasExit && storylet.choices.length > 0) {
        deadEnds++;
        errors.push({
          type: 'error',
          category: 'references',
          message: `Storylet "${storylet.id}" is a dead end with no valid choices`,
          context: storylet.id,
          suggestion: 'Add an exit choice or valid target storylets to choices',
        });
      }
    }

    return {
      reachable: reachable.size,
      unreachable: unreachable.length,
      deadEnds,
    };
  }

  private findReachableStorylets(entryStorylet: Storylet, allStorylets: Storylet[]): Set<string> {
    const reachable = new Set<string>();
    const queue = [entryStorylet];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const current = queue.shift()!;
      
      if (visited.has(current.id)) continue;
      visited.add(current.id);
      reachable.add(current.id);

      // Add all target storylets to queue
      for (const choice of current.choices) {
        if (choice.targetStorylet && !visited.has(choice.targetStorylet)) {
          const targetStorylet = allStorylets.find(s => s.id === choice.targetStorylet);
          if (targetStorylet) {
            queue.push(targetStorylet);
          }
        }
      }
    }

    return reachable;
  }

  /**
   * Quick validation for basic structure
   */
  quickValidate(contentBundle: ContentBundle): { isValid: boolean; criticalErrors: string[] } {
    const errors: string[] = [];

    // Check basic structure
    if (!contentBundle.manifest) {
      errors.push('Missing manifest');
    }
    if (!Array.isArray(contentBundle.arcs)) {
      errors.push('Missing or invalid arcs array');
    }
    if (!Array.isArray(contentBundle.storylets)) {
      errors.push('Missing or invalid storylets array');
    }
    if (!Array.isArray(contentBundle.clues)) {
      errors.push('Missing or invalid clues array');
    }
    if (!Array.isArray(contentBundle.minigames)) {
      errors.push('Missing or invalid minigames array');
    }

    // Check for basic IDs
    if (contentBundle.storylets) {
      const hasIds = contentBundle.storylets.every(s => s.id);
      if (!hasIds) {
        errors.push('Some storylets missing IDs');
      }
    }

    return {
      isValid: errors.length === 0,
      criticalErrors: errors,
    };
  }
}