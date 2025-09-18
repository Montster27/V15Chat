/**
 * @fileoverview DEPRECATED - Legacy export utilities
 * @deprecated This entire file is deprecated. Use PublishService from '../services/PublishService' instead.
 * 
 * This file contains legacy export functionality that writes directly to hardcoded paths.
 * The new bundle system provides:
 * - Atomic bundle operations (write → flip active)
 * - Proper error handling and validation
 * - Checksum verification
 * - Bundle versioning and metadata
 * - Web development support
 * 
 * Migration guide:
 * - Replace publishToGame() calls with PublishService.createBundle()
 * - Use BundleExportDialog component for UI
 * - Use bundle store for state management
 */

import { db } from '../db/dexie';
import type { Arc, Storylet, Clue, MiniGame } from '../types';
import { invoke } from '@tauri-apps/api/core';

export interface PublishManifest {
  timestamp: number;
  version: string;
  exportedAt: string;
  counts: {
    arcs: number;
    storylets: number;
    clues: number;
    minigames: number;
  };
}

export interface PublishResult {
  success: boolean;
  message: string;
  manifest?: PublishManifest;
  error?: string;
}

/**
 * Export all Interactive Fiction content to the game directory
 * @deprecated This legacy export function writes to hardcoded paths. Use PublishService instead.
 * 
 * **DEPRECATED**: This function is no longer supported and will be removed in a future version.
 * 
 * **Migration**: Use `PublishService.createBundle()` instead:
 * ```typescript
 * import { PublishService } from '../services/PublishService';
 * 
 * const result = await PublishService.createBundle({
 *   bundleId: 'my-story-v1',
 *   name: 'My Story',
 *   version: '1.0.0',
 *   author: 'Author Name',
 *   description: 'Story description',
 *   dryRun: false
 * });
 * ```
 */
export async function publishToGame(): Promise<PublishResult> {
  console.warn('⚠️ publishToGame() is DEPRECATED. Use PublishService.createBundle() instead for proper bundle management.');
  console.warn('⚠️ This function writes to hardcoded paths and lacks proper error handling.');
  console.warn('⚠️ See file header for migration guide to the new bundle system.');
  
  try {
    console.log('🚀 Starting content export...');
    
    // Fetch all data from Dexie
    const [arcs, storylets, clues, minigames] = await Promise.all([
      db.arcs.toArray(),
      db.storylets.toArray(),
      db.clues.toArray(),
      db.minigames.toArray()
    ]);

    console.log(`📊 Data collected: ${arcs.length} arcs, ${storylets.length} storylets, ${clues.length} clues, ${minigames.length} minigames`);

    // Validate data before export
    const validation = validateExportData({ arcs, storylets, clues, minigames });
    if (!validation.valid) {
      return {
        success: false,
        message: 'Export validation failed',
        error: validation.errors.join(', ')
      };
    }

    // Create manifest
    const manifest: PublishManifest = {
      timestamp: Date.now(),
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      counts: {
        arcs: arcs.length,
        storylets: storylets.length,
        clues: clues.length,
        minigames: minigames.length
      }
    };

    // Prepare export data
    const exportData = {
      arcs: transformArcsForGame(arcs),
      storylets: transformStoryletsForGame(storylets),
      clues: transformCluesForGame(clues),
      minigames: transformMinigamesForGame(minigames),
      manifest
    };

    // Use Tauri to write files to the game's assets/data directory
    const targetPath = '~/v15chat/mmvgame/src-tauri/assets/data';
    console.log('📁 Exporting to path:', targetPath);
    
    await invoke('write_game_data', {
      data: exportData,
      targetPath: targetPath
    });

    console.log('✅ Content exported successfully to mmvgame/src-tauri/assets/data/');

    return {
      success: true,
      message: `Successfully exported ${arcs.length} arcs, ${storylets.length} storylets, ${clues.length} clues, and ${minigames.length} minigames to mmvgame/src-tauri/assets/data/`,
      manifest
    };

  } catch (error) {
    console.error('❌ Export failed:', error);
    
    return {
      success: false,
      message: 'Export failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Validate export data for completeness and integrity
 */
function validateExportData(data: {
  arcs: Arc[];
  storylets: Storylet[];
  clues: Clue[];
  minigames: MiniGame[];
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check for empty data
  if (data.arcs.length === 0) {
    errors.push('No arcs found to export');
  }

  if (data.storylets.length === 0) {
    errors.push('No storylets found to export');
  }

  // Validate storylet references
  const arcIds = new Set(data.arcs.map(a => a.id));
  const storyletIds = new Set(data.storylets.map(s => s.id));
  const clueIds = new Set(data.clues.map(c => c.id));
  const minigameIds = new Set(data.minigames.map(m => m.id));

  for (const storylet of data.storylets) {
    // Check arc reference
    if (!arcIds.has(storylet.arcId)) {
      errors.push(`Storylet ${storylet.id} references non-existent arc ${storylet.arcId}`);
    }

    // Check choice references
    for (const choice of storylet.choices) {
      if (choice.kind === 'Link' && choice.toId && !storyletIds.has(choice.toId)) {
        errors.push(`Choice in storylet ${storylet.id} links to non-existent storylet ${choice.toId}`);
      }
      
      if (choice.kind === 'Clue' && choice.clueId && !clueIds.has(choice.clueId)) {
        errors.push(`Choice in storylet ${storylet.id} references non-existent clue ${choice.clueId}`);
      }

      if (choice.kind === 'ArcJump' && choice.targetArcId && !arcIds.has(choice.targetArcId)) {
        errors.push(`Choice in storylet ${storylet.id} jumps to non-existent arc ${choice.targetArcId}`);
      }
    }

    // Check minigame reference
    if (storylet.miniGameRef && !minigameIds.has(storylet.miniGameRef)) {
      errors.push(`Storylet ${storylet.id} references non-existent minigame ${storylet.miniGameRef}`);
    }

    // Check clue references
    for (const clueId of storylet.clueIds) {
      if (!clueIds.has(clueId)) {
        errors.push(`Storylet ${storylet.id} references non-existent clue ${clueId}`);
      }
    }
  }

  // Validate minigame outcome references
  for (const minigame of data.minigames) {
    if (minigame.successStoryletId && !storyletIds.has(minigame.successStoryletId)) {
      errors.push(`Minigame ${minigame.id} success references non-existent storylet ${minigame.successStoryletId}`);
    }
    
    if (minigame.failureStoryletId && !storyletIds.has(minigame.failureStoryletId)) {
      errors.push(`Minigame ${minigame.id} failure references non-existent storylet ${minigame.failureStoryletId}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Transform arcs for game consumption
 */
function transformArcsForGame(arcs: Arc[]) {
  return arcs.map(arc => ({
    id: arc.id,
    name: arc.name,
    description: arc.description || '',
    version: arc.version,
    entryStoryletId: arc.entryStoryletId,
    exitStoryletIds: arc.exitStoryletIds,
    createdAt: arc.createdAt,
    updatedAt: arc.updatedAt
  }));
}

/**
 * Transform storylets for game consumption
 */
function transformStoryletsForGame(storylets: Storylet[]) {
  return storylets.map(storylet => ({
    id: storylet.id,
    arcId: storylet.arcId,
    title: storylet.title,
    text: storylet.text,
    start: storylet.start || false,
    end: storylet.end || false,
    conditions: storylet.conditions || null,
    effects: storylet.effects || null,
    choices: storylet.choices.map(choice => ({
      id: choice.id,
      text: choice.text,
      kind: choice.kind,
      toId: choice.toId,
      effect: choice.effect || null,
      clueId: choice.clueId,
      targetArcId: choice.targetArcId
    })),
    clueIds: storylet.clueIds || [],
    miniGameRef: storylet.miniGameRef || null
  }));
}

/**
 * Transform clues for game consumption
 */
function transformCluesForGame(clues: Clue[]) {
  return clues.map(clue => ({
    id: clue.id,
    title: clue.title,
    writeup: clue.writeup || '',
    keywords: clue.keywords || [],
    introduction: clue.introduction || '',
    imagePath: clue.imagePath || null,
    audioPath: clue.audioPath || null,
    miniGameRef: clue.miniGameRef || null
  }));
}

/**
 * Transform minigames for game consumption
 */
function transformMinigamesForGame(minigames: MiniGame[]) {
  return minigames.map(minigame => ({
    id: minigame.id,
    name: minigame.name,
    template: minigame.template,
    params: minigame.params || {},
    assetRefs: minigame.assetRefs || [],
    successStoryletId: minigame.successStoryletId || null,
    failureStoryletId: minigame.failureStoryletId || null
  }));
}

/**
 * Get export statistics
 * @deprecated Use ContentLoader or the new bundle validation system instead
 */
export async function getExportStats() {
  console.warn('⚠️ getExportStats() is DEPRECATED. Use ContentLoader.validateContent() or bundle store instead.');
  const [arcs, storylets, clues, minigames] = await Promise.all([
    db.arcs.toArray(),
    db.storylets.toArray(),
    db.clues.toArray(),
    db.minigames.toArray()
  ]);

  return {
    arcs: arcs.length,
    storylets: storylets.length,
    clues: clues.length,
    minigames: minigames.length,
    totalChoices: storylets.reduce((sum, s) => sum + s.choices.length, 0)
  };
}