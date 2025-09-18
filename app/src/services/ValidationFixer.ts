import { db } from '../db/dexie';
import type { Arc, Storylet, Clue, MiniGame } from '../types';

export interface ValidationError {
  type: 'minigame' | 'storylet' | 'clue';
  subtype: string;
  message: string;
  entityId: string;
  entityName: string;
  canAutoFix: boolean;
}

export interface ValidationReport {
  errors: {
    minigame: ValidationError[];
    storylet: ValidationError[];
    clue: ValidationError[];
  };
  summary: {
    total: number;
    fixable: number;
    needsManualReview: number;
  };
}

export interface FixReport {
  fixed: number;
  failed: number;
  details: string[];
}

/**
 * Service for detecting and fixing validation errors in content
 */
export class ValidationFixer {
  /**
   * Check for all validation errors in the current content
   */
  public static async checkValidationErrors(): Promise<ValidationReport> {
    const [arcs, storylets, clues, minigames] = await Promise.all([
      db.arcs.toArray(),
      db.storylets.toArray(),
      db.clues.toArray(),
      db.minigames.toArray()
    ]);

    const errors: ValidationReport['errors'] = {
      minigame: [],
      storylet: [],
      clue: []
    };

    // Check minigame errors
    for (const mg of minigames) {
      if (mg.successStoryletId) {
        const exists = storylets.some(s => s.id === mg.successStoryletId);
        if (!exists) {
          errors.minigame.push({
            type: 'minigame',
            subtype: 'missing_success_storylet',
            message: `Minigame "${mg.name}" references non-existent success storylet`,
            entityId: mg.id,
            entityName: mg.name,
            canAutoFix: true
          });
        }
      }

      if (mg.failureStoryletId) {
        const exists = storylets.some(s => s.id === mg.failureStoryletId);
        if (!exists) {
          errors.minigame.push({
            type: 'minigame',
            subtype: 'missing_failure_storylet',
            message: `Minigame "${mg.name}" references non-existent failure storylet`,
            entityId: mg.id,
            entityName: mg.name,
            canAutoFix: true
          });
        }
      }
    }

    // Check storylet errors
    for (const storylet of storylets) {
      // Check arc reference
      const arcExists = arcs.some(a => a.id === storylet.arcId);
      if (!arcExists) {
        errors.storylet.push({
          type: 'storylet',
          subtype: 'missing_arc',
          message: `Storylet "${storylet.title}" references non-existent arc "${storylet.arcId}"`,
          entityId: storylet.id,
          entityName: storylet.title,
          canAutoFix: false // Needs manual reassignment
        });
      }

      // Check choice references
      for (const choice of storylet.choices || []) {
        if (choice.kind === 'Link' && choice.toId) {
          const targetExists = storylets.some(s => s.id === choice.toId);
          if (!targetExists) {
            errors.storylet.push({
              type: 'storylet',
              subtype: 'missing_choice_target',
              message: `Choice "${choice.text}" in "${storylet.title}" links to non-existent storylet`,
              entityId: storylet.id,
              entityName: storylet.title,
              canAutoFix: true
            });
          }
        }

        if (choice.kind === 'Clue' && choice.clueId) {
          const clueExists = clues.some(c => c.id === choice.clueId);
          if (!clueExists) {
            errors.storylet.push({
              type: 'storylet',
              subtype: 'missing_clue_in_choice',
              message: `Choice "${choice.text}" in "${storylet.title}" references non-existent clue`,
              entityId: storylet.id,
              entityName: storylet.title,
              canAutoFix: true
            });
          }
        }
      }

      // Check clue references in storylet
      for (const clueId of storylet.clueIds || []) {
        const clueExists = clues.some(c => c.id === clueId);
        if (!clueExists) {
          errors.storylet.push({
            type: 'storylet',
            subtype: 'missing_clue_reference',
            message: `Storylet "${storylet.title}" references non-existent clue "${clueId}"`,
            entityId: storylet.id,
            entityName: storylet.title,
            canAutoFix: true
          });
        }
      }
    }

    // Check clue errors
    for (const clue of clues) {
      if (clue.miniGameRef) {
        const exists = minigames.some(mg => mg.id === clue.miniGameRef);
        if (!exists) {
          errors.clue.push({
            type: 'clue',
            subtype: 'missing_minigame',
            message: `Clue "${clue.title}" references non-existent minigame`,
            entityId: clue.id,
            entityName: clue.title,
            canAutoFix: true
          });
        }
      }
    }

    // Calculate summary
    const allErrors = [...errors.minigame, ...errors.storylet, ...errors.clue];
    const summary = {
      total: allErrors.length,
      fixable: allErrors.filter(e => e.canAutoFix).length,
      needsManualReview: allErrors.filter(e => !e.canAutoFix).length
    };

    return { errors, summary };
  }

  /**
   * Fix all auto-fixable validation errors
   */
  public static async fixAllErrors(): Promise<FixReport> {
    const report: FixReport = {
      fixed: 0,
      failed: 0,
      details: []
    };

    // Fix minigame errors
    const mgReport = await this.fixMinigameErrors();
    report.fixed += mgReport.fixed;
    report.failed += mgReport.failed;
    report.details.push(...mgReport.details);

    // Fix storylet errors
    const stReport = await this.fixStoryletErrors();
    report.fixed += stReport.fixed;
    report.failed += stReport.failed;
    report.details.push(...stReport.details);

    // Fix clue errors
    const clReport = await this.fixClueErrors();
    report.fixed += clReport.fixed;
    report.failed += clReport.failed;
    report.details.push(...clReport.details);

    return report;
  }

  /**
   * Fix minigame validation errors
   */
  public static async fixMinigameErrors(): Promise<FixReport> {
    const report: FixReport = {
      fixed: 0,
      failed: 0,
      details: []
    };

    const [storylets, minigames] = await Promise.all([
      db.storylets.toArray(),
      db.minigames.toArray()
    ]);

    for (const mg of minigames) {
      const updates: Partial<MiniGame> = {};

      if (mg.successStoryletId) {
        const exists = storylets.some(s => s.id === mg.successStoryletId);
        if (!exists) {
          updates.successStoryletId = undefined;
          report.details.push(`Cleared invalid success storylet in minigame "${mg.name}"`);
          report.fixed++;
        }
      }

      if (mg.failureStoryletId) {
        const exists = storylets.some(s => s.id === mg.failureStoryletId);
        if (!exists) {
          updates.failureStoryletId = undefined;
          report.details.push(`Cleared invalid failure storylet in minigame "${mg.name}"`);
          report.fixed++;
        }
      }

      if (Object.keys(updates).length > 0) {
        try {
          await db.minigames.update(mg.id, updates);
        } catch (error) {
          report.failed++;
          report.details.push(`Failed to update minigame "${mg.name}": ${error}`);
        }
      }
    }

    return report;
  }

  /**
   * Fix storylet validation errors
   */
  public static async fixStoryletErrors(): Promise<FixReport> {
    const report: FixReport = {
      fixed: 0,
      failed: 0,
      details: []
    };

    const [arcs, storylets, clues] = await Promise.all([
      db.arcs.toArray(),
      db.storylets.toArray(),
      db.clues.toArray()
    ]);

    for (const storylet of storylets) {
      const updates: Partial<Storylet> = {};

      // Check arc reference - can't auto-fix
      const arcExists = arcs.some(a => a.id === storylet.arcId);
      if (!arcExists) {
        report.details.push(`⚠️ Storylet "${storylet.title}" needs manual arc reassignment`);
        continue;
      }

      // Fix choice references
      let choicesUpdated = false;
      const fixedChoices = (storylet.choices || []).map(choice => {
        const updatedChoice = { ...choice };

        if (choice.kind === 'Link' && choice.toId) {
          const targetExists = storylets.some(s => s.id === choice.toId);
          if (!targetExists) {
            updatedChoice.toId = null;
            choicesUpdated = true;
            report.fixed++;
            report.details.push(`Cleared invalid link in choice "${choice.text}" in storylet "${storylet.title}"`);
          }
        }

        if (choice.kind === 'Clue' && choice.clueId) {
          const clueExists = clues.some(c => c.id === choice.clueId);
          if (!clueExists) {
            updatedChoice.clueId = null;
            choicesUpdated = true;
            report.fixed++;
            report.details.push(`Cleared invalid clue in choice "${choice.text}" in storylet "${storylet.title}"`);
          }
        }

        return updatedChoice;
      });

      if (choicesUpdated) {
        updates.choices = fixedChoices;
      }

      // Fix clue references
      const validClueIds = (storylet.clueIds || []).filter(clueId => {
        const exists = clues.some(c => c.id === clueId);
        if (!exists) {
          report.fixed++;
          report.details.push(`Removed invalid clue reference from storylet "${storylet.title}"`);
          return false;
        }
        return true;
      });

      if (validClueIds.length !== (storylet.clueIds || []).length) {
        updates.clueIds = validClueIds;
      }

      if (Object.keys(updates).length > 0) {
        try {
          await db.storylets.update(storylet.id, updates);
        } catch (error) {
          report.failed++;
          report.details.push(`Failed to update storylet "${storylet.title}": ${error}`);
        }
      }
    }

    return report;
  }

  /**
   * Fix clue validation errors
   */
  public static async fixClueErrors(): Promise<FixReport> {
    const report: FixReport = {
      fixed: 0,
      failed: 0,
      details: []
    };

    const [clues, minigames] = await Promise.all([
      db.clues.toArray(),
      db.minigames.toArray()
    ]);

    for (const clue of clues) {
      if (clue.miniGameRef) {
        const exists = minigames.some(mg => mg.id === clue.miniGameRef);
        if (!exists) {
          try {
            await db.clues.update(clue.id, { miniGameRef: null });
            report.fixed++;
            report.details.push(`Cleared invalid minigame reference in clue "${clue.title}"`);
          } catch (error) {
            report.failed++;
            report.details.push(`Failed to update clue "${clue.title}": ${error}`);
          }
        }
      }
    }

    return report;
  }
}