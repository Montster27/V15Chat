import { validateBundlePayload, type ValidationResult } from '../content-schema/validation';
import type { BundlePayload } from '../content-schema/types';
import { createDefaultManifest } from '../content-schema/types';
import { useArcs } from '../store/arcs';
import { useStorylets } from '../store/storylets';
import { useClues } from '../store/clues';
import { useMiniGames } from '../store/minigames';

export interface BrokenLink {
  sourceId: string;
  sourceType: 'storylet' | 'arc' | 'clue' | 'minigame';
  sourceTitle?: string;
  targetId: string;
  targetType: 'storylet' | 'arc' | 'clue' | 'minigame';
  linkType: 'choice' | 'entry' | 'exit' | 'reference' | 'minigame';
  choiceId?: string;
  choiceText?: string;
}

export interface OrphanedNode {
  id: string;
  type: 'storylet' | 'clue' | 'minigame';
  title?: string;
  reason: 'unreachable' | 'unused' | 'no_references';
}

export interface AuthoringValidationResult extends ValidationResult {
  brokenLinks: BrokenLink[];
  orphanedNodes: OrphanedNode[];
  payload: BundlePayload;
}

/**
 * Validate current authoring state by pulling content from stores
 */
export async function validateAuthoringState(): Promise<AuthoringValidationResult> {
  try {
    // Collect content from stores
    const arcs = await useArcs.getState().getAllArcs();
    const storylets = await useStorylets.getState().getAllStorylets();
    const clues = await useClues.getState().getAllClues();
    const minigames = await useMiniGames.getState().getAllMiniGames();

    // Create bundle payload for validation
    const manifest = createDefaultManifest('temp-validation', 'Validation Bundle');
    const payload: BundlePayload = {
      manifest,
      arcs,
      storylets,
      clues,
      minigames
    };

    // Run validation
    const validation = validateBundlePayload(payload);

    // Extract detailed analysis
    const brokenLinks = extractBrokenLinks(validation.errors, payload);
    const orphanedNodes = extractOrphanedNodes(validation.warnings || [], payload);

    return {
      ...validation,
      brokenLinks,
      orphanedNodes,
      payload
    };

  } catch (error) {
    return {
      ok: false,
      errors: [error instanceof Error ? error.message : 'Unknown validation error'],
      warnings: [],
      brokenLinks: [],
      orphanedNodes: [],
      payload: {
        manifest: createDefaultManifest('error', 'Error'),
        arcs: [],
        storylets: [],
        clues: [],
        minigames: []
      }
    };
  }
}

/**
 * Extract broken link information from validation errors
 */
export function extractBrokenLinks(errors: string[], payload: BundlePayload): BrokenLink[] {
  const brokenLinks: BrokenLink[] = [];

  errors.forEach(error => {
    // Parse different types of broken link errors
    
    // Arc references non-existent entry storylet
    let match = error.match(/Arc '([^']+)' references non-existent entry storylet: ([^']+)/);
    if (match) {
      const arc = payload.arcs.find(a => a.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'arc',
        sourceTitle: arc?.name,
        targetId: match[2],
        targetType: 'storylet',
        linkType: 'entry'
      });
      return;
    }

    // Arc references non-existent exit storylet
    match = error.match(/Arc '([^']+)' references non-existent exit storylet: ([^']+)/);
    if (match) {
      const arc = payload.arcs.find(a => a.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'arc',
        sourceTitle: arc?.name,
        targetId: match[2],
        targetType: 'storylet',
        linkType: 'exit'
      });
      return;
    }

    // Choice links to non-existent storylet
    match = error.match(/Choice '([^']+)' in storylet '([^']+)' links to non-existent storylet: ([^']+)/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![2]);
      const choice = storylet?.choices.find(c => c.id === match![1]);
      brokenLinks.push({
        sourceId: match[2],
        sourceType: 'storylet',
        sourceTitle: storylet?.title,
        targetId: match[3],
        targetType: 'storylet',
        linkType: 'choice',
        choiceId: match[1],
        choiceText: choice?.text
      });
      return;
    }

    // Choice references non-existent clue
    match = error.match(/Choice '([^']+)' in storylet '([^']+)' references non-existent clue: ([^']+)/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![2]);
      const choice = storylet?.choices.find(c => c.id === match![1]);
      brokenLinks.push({
        sourceId: match[2],
        sourceType: 'storylet',
        sourceTitle: storylet?.title,
        targetId: match[3],
        targetType: 'clue',
        linkType: 'choice',
        choiceId: match[1],
        choiceText: choice?.text
      });
      return;
    }

    // Choice jumps to non-existent arc
    match = error.match(/Choice '([^']+)' in storylet '([^']+)' jumps to non-existent arc: ([^']+)/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![2]);
      const choice = storylet?.choices.find(c => c.id === match![1]);
      brokenLinks.push({
        sourceId: match[2],
        sourceType: 'storylet',
        sourceTitle: storylet?.title,
        targetId: match[3],
        targetType: 'arc',
        linkType: 'choice',
        choiceId: match[1],
        choiceText: choice?.text
      });
      return;
    }

    // Storylet references non-existent clue
    match = error.match(/Storylet '([^']+)' references non-existent clue: ([^']+)/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'storylet',
        sourceTitle: storylet?.title,
        targetId: match[2],
        targetType: 'clue',
        linkType: 'reference'
      });
      return;
    }

    // Storylet references non-existent minigame
    match = error.match(/Storylet '([^']+)' references non-existent minigame: ([^']+)/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'storylet',
        sourceTitle: storylet?.title,
        targetId: match[2],
        targetType: 'minigame',
        linkType: 'minigame'
      });
      return;
    }

    // MiniGame success references non-existent storylet
    match = error.match(/MiniGame '([^']+)' success references non-existent storylet: ([^']+)/);
    if (match) {
      const minigame = payload.minigames.find(m => m.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'minigame',
        sourceTitle: minigame?.name,
        targetId: match[2],
        targetType: 'storylet',
        linkType: 'reference'
      });
      return;
    }

    // MiniGame failure references non-existent storylet
    match = error.match(/MiniGame '([^']+)' failure references non-existent storylet: ([^']+)/);
    if (match) {
      const minigame = payload.minigames.find(m => m.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'minigame',
        sourceTitle: minigame?.name,
        targetId: match[2],
        targetType: 'storylet',
        linkType: 'reference'
      });
      return;
    }

    // Clue references non-existent minigame
    match = error.match(/Clue '([^']+)' references non-existent minigame: ([^']+)/);
    if (match) {
      const clue = payload.clues.find(c => c.id === match![1]);
      brokenLinks.push({
        sourceId: match[1],
        sourceType: 'clue',
        sourceTitle: clue?.title,
        targetId: match[2],
        targetType: 'minigame',
        linkType: 'minigame'
      });
      return;
    }
  });

  return brokenLinks;
}

/**
 * Extract orphaned node information from validation warnings
 */
export function extractOrphanedNodes(warnings: string[], payload: BundlePayload): OrphanedNode[] {
  const orphanedNodes: OrphanedNode[] = [];

  warnings.forEach(warning => {
    // Storylet may be unreachable
    let match = warning.match(/Storylet '([^']+)' may be unreachable/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![1]);
      orphanedNodes.push({
        id: match[1],
        type: 'storylet',
        title: storylet?.title,
        reason: 'unreachable'
      });
      return;
    }

    // Storylet is not referenced by any arc
    match = warning.match(/Storylet '([^']+)' is not referenced by any arc/);
    if (match) {
      const storylet = payload.storylets.find(s => s.id === match![1]);
      orphanedNodes.push({
        id: match[1],
        type: 'storylet',
        title: storylet?.title,
        reason: 'no_references'
      });
      return;
    }

    // Clue is not used by any storylet
    match = warning.match(/Clue '([^']+)' is not used by any storylet/);
    if (match) {
      const clue = payload.clues.find(c => c.id === match![1]);
      orphanedNodes.push({
        id: match[1],
        type: 'clue',
        title: clue?.title,
        reason: 'unused'
      });
      return;
    }

    // MiniGame is not used by any storylet or clue
    match = warning.match(/MiniGame '([^']+)' is not used by any storylet or clue/);
    if (match) {
      const minigame = payload.minigames.find(m => m.id === match![1]);
      orphanedNodes.push({
        id: match[1],
        type: 'minigame',
        title: minigame?.name,
        reason: 'unused'
      });
      return;
    }
  });

  return orphanedNodes;
}

/**
 * Get summary statistics for validation results
 */
export function getValidationSummary(result: AuthoringValidationResult) {
  return {
    isValid: result.ok,
    errorCount: result.errors.length,
    warningCount: (result.warnings || []).length,
    brokenLinkCount: result.brokenLinks.length,
    orphanedNodeCount: result.orphanedNodes.length,
    contentStats: {
      arcs: result.payload.arcs.length,
      storylets: result.payload.storylets.length,
      clues: result.payload.clues.length,
      minigames: result.payload.minigames.length,
      totalChoices: result.payload.storylets.reduce((sum, s) => sum + s.choices.length, 0)
    }
  };
}