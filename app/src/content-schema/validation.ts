import { z } from 'zod';
import { SCHEMA_VERSION, isSchemaVersionSupported } from './versioning';
import type { BundlePayload, ChoiceKind } from './types';

// Zod schemas for validation
export const ChoiceKindSchema = z.enum(['Effect', 'Link', 'Create', 'Clue', 'ArcJump']);

export const ChoiceSchema = z.object({
  id: z.string().min(1, "Choice ID cannot be empty"),
  text: z.string().min(1, "Choice text cannot be empty"),
  kind: ChoiceKindSchema,
  toId: z.string().nullable(),
  effect: z.record(z.string(), z.number()).optional(),
  clueId: z.string().nullable().optional(),
  targetArcId: z.string().nullable().optional(),
});

export const StoryletSchema = z.object({
  id: z.string().min(1, "Storylet ID cannot be empty"),
  arcId: z.string().min(1, "Arc ID cannot be empty"),
  title: z.string().min(1, "Storylet title cannot be empty"),
  text: z.string(),
  x: z.number().optional(),
  y: z.number().optional(),
  start: z.boolean().optional(),
  end: z.boolean().optional(),
  conditions: z.any().optional(),
  effects: z.any().optional(),
  choices: z.array(ChoiceSchema),
  clueIds: z.array(z.string()),
  miniGameRef: z.string().nullable().optional(),
});

export const ArcSchema = z.object({
  id: z.string().min(1, "Arc ID cannot be empty"),
  name: z.string().min(1, "Arc name cannot be empty"),
  description: z.string().optional(),
  version: z.number().min(1, "Arc version must be >= 1"),
  createdAt: z.number().min(0, "Created timestamp must be >= 0"),
  updatedAt: z.number().min(0, "Updated timestamp must be >= 0"),
  entryStoryletId: z.string().optional(),
  exitStoryletIds: z.array(z.string()),
});

export const ClueSchema = z.object({
  id: z.string().min(1, "Clue ID cannot be empty"),
  title: z.string().min(1, "Clue title cannot be empty"),
  writeup: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  introduction: z.string().optional(),
  imagePath: z.string().optional(),
  audioPath: z.string().optional(),
  miniGameRef: z.string().nullable().optional(),
});

export const MiniGameSchema = z.object({
  id: z.string().min(1, "MiniGame ID cannot be empty"),
  name: z.string().min(1, "MiniGame name cannot be empty"),
  template: z.string().min(1, "MiniGame template cannot be empty"),
  params: z.record(z.string(), z.any()),
  assetRefs: z.array(z.string()).optional(),
  successStoryletId: z.string().optional(),
  failureStoryletId: z.string().optional(),
});

export const BundleManifestSchema = z.object({
  id: z.string().min(1, "Bundle ID cannot be empty"),
  name: z.string().min(1, "Bundle name cannot be empty"),
  version: z.string().min(1, "Bundle version cannot be empty"),
  engineVersion: z.string().min(1, "Engine version cannot be empty"),
  schemaVersion: z.string().refine(isSchemaVersionSupported, {
    message: `Unsupported schema version. Supported versions: ${SCHEMA_VERSION}`
  }),
  createdAt: z.string().datetime("Invalid ISO date string"),
  description: z.string().optional(),
  author: z.string().optional(),
  files: z.array(z.string()).min(1, "Bundle must contain at least one file"),
});

export const BundlePayloadSchema = z.object({
  manifest: BundleManifestSchema,
  arcs: z.array(ArcSchema),
  storylets: z.array(StoryletSchema),
  clues: z.array(ClueSchema),
  minigames: z.array(MiniGameSchema),
});

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings?: string[];
  stats?: {
    arcs: number;
    storylets: number;
    clues: number;
    minigames: number;
    totalChoices: number;
    brokenReferences: number;
  };
}

/**
 * Validate a complete bundle payload with cross-reference checks
 */
export function validateBundlePayload(payload: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Step 1: Basic schema validation
  const schemaResult = BundlePayloadSchema.safeParse(payload);
  if (!schemaResult.success) {
    errors.push(...schemaResult.error.issues.map((err: any) => 
      `${err.path.join('.')}: ${err.message}`
    ));
    return { ok: false, errors, warnings };
  }

  const validPayload = schemaResult.data;

  // Step 2: Cross-reference validation
  const arcIds = new Set(validPayload.arcs.map(arc => arc.id));
  const storyletIds = new Set(validPayload.storylets.map(storylet => storylet.id));
  const clueIds = new Set(validPayload.clues.map(clue => clue.id));
  const minigameIds = new Set(validPayload.minigames.map(minigame => minigame.id));

  // Step 3: Validate arc references
  for (const arc of validPayload.arcs) {
    // Check entry storylet reference
    if (arc.entryStoryletId && !storyletIds.has(arc.entryStoryletId)) {
      errors.push(`Arc '${arc.id}' references non-existent entry storylet: ${arc.entryStoryletId}`);
    }

    // Check exit storylet references
    for (const exitId of arc.exitStoryletIds) {
      if (!storyletIds.has(exitId)) {
        errors.push(`Arc '${arc.id}' references non-existent exit storylet: ${exitId}`);
      }
    }
  }

  // Step 4: Validate storylet references
  for (const storylet of validPayload.storylets) {
    // Check arc reference
    if (!arcIds.has(storylet.arcId)) {
      errors.push(`Storylet '${storylet.id}' references non-existent arc: ${storylet.arcId}`);
    }

    // Check choice references
    for (const choice of storylet.choices) {
      switch (choice.kind) {
        case 'Link':
        case 'Create':
          if (choice.toId && !storyletIds.has(choice.toId)) {
            errors.push(`Choice '${choice.id}' in storylet '${storylet.id}' links to non-existent storylet: ${choice.toId}`);
          }
          break;

        case 'Clue':
          if (choice.clueId && !clueIds.has(choice.clueId)) {
            errors.push(`Choice '${choice.id}' in storylet '${storylet.id}' references non-existent clue: ${choice.clueId}`);
          }
          break;

        case 'ArcJump':
          if (choice.targetArcId && !arcIds.has(choice.targetArcId)) {
            errors.push(`Choice '${choice.id}' in storylet '${storylet.id}' jumps to non-existent arc: ${choice.targetArcId}`);
          }
          break;

        case 'Effect':
          // Effect choices don't need external references
          break;
      }
    }

    // Check clue references
    for (const clueId of storylet.clueIds) {
      if (!clueIds.has(clueId)) {
        errors.push(`Storylet '${storylet.id}' references non-existent clue: ${clueId}`);
      }
    }

    // Check minigame reference
    if (storylet.miniGameRef && !minigameIds.has(storylet.miniGameRef)) {
      errors.push(`Storylet '${storylet.id}' references non-existent minigame: ${storylet.miniGameRef}`);
    }
  }

  // Step 5: Validate minigame references
  for (const minigame of validPayload.minigames) {
    if (minigame.successStoryletId && !storyletIds.has(minigame.successStoryletId)) {
      errors.push(`MiniGame '${minigame.id}' success references non-existent storylet: ${minigame.successStoryletId}`);
    }

    if (minigame.failureStoryletId && !storyletIds.has(minigame.failureStoryletId)) {
      errors.push(`MiniGame '${minigame.id}' failure references non-existent storylet: ${minigame.failureStoryletId}`);
    }
  }

  // Step 6: Check for clues that reference minigames
  for (const clue of validPayload.clues) {
    if (clue.miniGameRef && !minigameIds.has(clue.miniGameRef)) {
      errors.push(`Clue '${clue.id}' references non-existent minigame: ${clue.miniGameRef}`);
    }
  }

  // Step 7: Generate warnings for potential issues
  
  // Check for orphaned storylets (not referenced by any arc as entry/exit)
  const referencedStorylets = new Set<string>();
  for (const arc of validPayload.arcs) {
    if (arc.entryStoryletId) referencedStorylets.add(arc.entryStoryletId);
    arc.exitStoryletIds.forEach(id => referencedStorylets.add(id));
  }
  
  for (const storylet of validPayload.storylets) {
    if (!referencedStorylets.has(storylet.id) && !storylet.start) {
      warnings.push(`Storylet '${storylet.id}' is not referenced by any arc and is not marked as start`);
    }
  }

  // Check for unreachable storylets (no choices lead to them)
  const choiceTargets = new Set<string>();
  for (const storylet of validPayload.storylets) {
    for (const choice of storylet.choices) {
      if (choice.toId) choiceTargets.add(choice.toId);
    }
  }

  for (const storylet of validPayload.storylets) {
    if (!choiceTargets.has(storylet.id) && !storylet.start && !referencedStorylets.has(storylet.id)) {
      warnings.push(`Storylet '${storylet.id}' may be unreachable (no choices lead to it and not marked as start)`);
    }
  }

  // Check for unused clues
  const usedClues = new Set<string>();
  for (const storylet of validPayload.storylets) {
    storylet.clueIds.forEach(id => usedClues.add(id));
    storylet.choices.forEach(choice => {
      if (choice.clueId) usedClues.add(choice.clueId);
    });
  }

  for (const clue of validPayload.clues) {
    if (!usedClues.has(clue.id)) {
      warnings.push(`Clue '${clue.id}' is not used by any storylet`);
    }
  }

  // Check for unused minigames
  const usedMinigames = new Set<string>();
  for (const storylet of validPayload.storylets) {
    if (storylet.miniGameRef) usedMinigames.add(storylet.miniGameRef);
  }
  for (const clue of validPayload.clues) {
    if (clue.miniGameRef) usedMinigames.add(clue.miniGameRef);
  }

  for (const minigame of validPayload.minigames) {
    if (!usedMinigames.has(minigame.id)) {
      warnings.push(`MiniGame '${minigame.id}' is not used by any storylet or clue`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Quick validation for individual entities
 */
export const validateChoice = (choice: unknown) => ChoiceSchema.safeParse(choice);
export const validateStorylet = (storylet: unknown) => StoryletSchema.safeParse(storylet);
export const validateArc = (arc: unknown) => ArcSchema.safeParse(arc);
export const validateClue = (clue: unknown) => ClueSchema.safeParse(clue);
export const validateMiniGame = (minigame: unknown) => MiniGameSchema.safeParse(minigame);
export const validateBundleManifest = (manifest: unknown) => BundleManifestSchema.safeParse(manifest);