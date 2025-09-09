import { describe, it, expect } from 'vitest';
import {
  validateChoice,
  validateStorylet,
  validateArc,
  validateClue,
  validateMiniGame,
  validateBundleManifest,
  validateBundlePayload,
  ChoiceSchema,
  StoryletSchema,
  ArcSchema,
  ClueSchema,
  MiniGameSchema,
  BundleManifestSchema,
  BundlePayloadSchema
} from '../validation';
import type { BundlePayload, Choice, Storylet, Arc, Clue, MiniGame, BundleManifest } from '../types';

describe('Content Schema Validation', () => {
  describe('ChoiceSchema', () => {
    it('validates valid Link choice', () => {
      const choice: Choice = {
        id: 'choice-1',
        text: 'Go to the library',
        kind: 'Link',
        toId: 'storylet-2',
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(true);
    });

    it('validates valid Effect choice', () => {
      const choice: Choice = {
        id: 'choice-1',
        text: 'Rest and recover',
        kind: 'Effect',
        toId: null,
        effect: { stress: -10, money: -5 }
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(true);
    });

    it('validates valid Clue choice', () => {
      const choice: Choice = {
        id: 'choice-1',
        text: 'Examine the evidence',
        kind: 'Clue',
        toId: null,
        clueId: 'clue-1'
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(true);
    });

    it('validates valid ArcJump choice', () => {
      const choice: Choice = {
        id: 'choice-1',
        text: 'Travel to the city',
        kind: 'ArcJump',
        toId: null,
        targetArcId: 'arc-2'
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(true);
    });

    it('rejects choice with empty ID', () => {
      const choice = {
        id: '',
        text: 'Some text',
        kind: 'Link',
        toId: 'storylet-2'
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(false);
      expect(result.error?.errors[0].message).toContain('Choice ID cannot be empty');
    });

    it('rejects choice with empty text', () => {
      const choice = {
        id: 'choice-1',
        text: '',
        kind: 'Link',
        toId: 'storylet-2'
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(false);
      expect(result.error?.errors[0].message).toContain('Choice text cannot be empty');
    });

    it('rejects choice with invalid kind', () => {
      const choice = {
        id: 'choice-1',
        text: 'Some text',
        kind: 'InvalidKind',
        toId: 'storylet-2'
      };
      
      const result = validateChoice(choice);
      expect(result.success).toBe(false);
    });
  });

  describe('StoryletSchema', () => {
    it('validates valid storylet', () => {
      const storylet: Storylet = {
        id: 'storylet-1',
        arcId: 'arc-1',
        title: 'The Beginning',
        text: 'Your adventure starts here...',
        choices: [],
        clueIds: []
      };
      
      const result = validateStorylet(storylet);
      expect(result.success).toBe(true);
    });

    it('validates storylet with optional fields', () => {
      const storylet: Storylet = {
        id: 'storylet-1',
        arcId: 'arc-1',
        title: 'The Beginning',
        text: 'Your adventure starts here...',
        x: 100,
        y: 200,
        start: true,
        end: false,
        conditions: { stress: { max: 50 } },
        effects: { money: 10 },
        choices: [{
          id: 'choice-1',
          text: 'Continue',
          kind: 'Link',
          toId: 'storylet-2'
        }],
        clueIds: ['clue-1'],
        miniGameRef: 'minigame-1'
      };
      
      const result = validateStorylet(storylet);
      expect(result.success).toBe(true);
    });

    it('rejects storylet with empty required fields', () => {
      const storylet = {
        id: '',
        arcId: '',
        title: '',
        text: 'Some text',
        choices: [],
        clueIds: []
      };
      
      const result = validateStorylet(storylet);
      expect(result.success).toBe(false);
      expect(result.error?.errors.some(e => e.message.includes('Storylet ID cannot be empty'))).toBe(true);
      expect(result.error?.errors.some(e => e.message.includes('Arc ID cannot be empty'))).toBe(true);
      expect(result.error?.errors.some(e => e.message.includes('Storylet title cannot be empty'))).toBe(true);
    });
  });

  describe('ArcSchema', () => {
    it('validates valid arc', () => {
      const arc: Arc = {
        id: 'arc-1',
        name: 'Chapter One',
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        exitStoryletIds: []
      };
      
      const result = validateArc(arc);
      expect(result.success).toBe(true);
    });

    it('validates arc with optional fields', () => {
      const arc: Arc = {
        id: 'arc-1',
        name: 'Chapter One',
        description: 'The first chapter of the story',
        version: 2,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        entryStoryletId: 'storylet-1',
        exitStoryletIds: ['storylet-5', 'storylet-6']
      };
      
      const result = validateArc(arc);
      expect(result.success).toBe(true);
    });

    it('rejects arc with invalid version', () => {
      const arc = {
        id: 'arc-1',
        name: 'Chapter One',
        version: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        exitStoryletIds: []
      };
      
      const result = validateArc(arc);
      expect(result.success).toBe(false);
      expect(result.error?.errors[0].message).toContain('Arc version must be >= 1');
    });

    it('rejects arc with negative timestamps', () => {
      const arc = {
        id: 'arc-1',
        name: 'Chapter One',
        version: 1,
        createdAt: -1,
        updatedAt: -1,
        exitStoryletIds: []
      };
      
      const result = validateArc(arc);
      expect(result.success).toBe(false);
      expect(result.error?.errors.some(e => e.message.includes('Created timestamp must be >= 0'))).toBe(true);
      expect(result.error?.errors.some(e => e.message.includes('Updated timestamp must be >= 0'))).toBe(true);
    });
  });

  describe('ClueSchema', () => {
    it('validates valid clue', () => {
      const clue: Clue = {
        id: 'clue-1',
        title: 'Mysterious Letter'
      };
      
      const result = validateClue(clue);
      expect(result.success).toBe(true);
    });

    it('validates clue with all optional fields', () => {
      const clue: Clue = {
        id: 'clue-1',
        title: 'Mysterious Letter',
        writeup: 'A letter found in the old desk drawer...',
        keywords: ['letter', 'handwriting', 'mystery'],
        introduction: 'You found something interesting...',
        imagePath: '/assets/letter.jpg',
        audioPath: '/assets/letter-narration.mp3',
        miniGameRef: 'minigame-decode'
      };
      
      const result = validateClue(clue);
      expect(result.success).toBe(true);
    });

    it('rejects clue with empty required fields', () => {
      const clue = {
        id: '',
        title: ''
      };
      
      const result = validateClue(clue);
      expect(result.success).toBe(false);
      expect(result.error?.errors.some(e => e.message.includes('Clue ID cannot be empty'))).toBe(true);
      expect(result.error?.errors.some(e => e.message.includes('Clue title cannot be empty'))).toBe(true);
    });
  });

  describe('MiniGameSchema', () => {
    it('validates valid minigame', () => {
      const minigame: MiniGame = {
        id: 'minigame-1',
        name: 'Word Puzzle',
        template: 'word-search',
        params: {
          words: ['mystery', 'clue', 'detective'],
          timeLimit: 60
        }
      };
      
      const result = validateMiniGame(minigame);
      expect(result.success).toBe(true);
    });

    it('validates minigame with optional fields', () => {
      const minigame: MiniGame = {
        id: 'minigame-1',
        name: 'Word Puzzle',
        template: 'word-search',
        params: {
          words: ['mystery', 'clue', 'detective'],
          timeLimit: 60
        },
        assetRefs: ['puzzle-background.jpg', 'success-sound.mp3'],
        successStoryletId: 'success-storylet',
        failureStoryletId: 'failure-storylet'
      };
      
      const result = validateMiniGame(minigame);
      expect(result.success).toBe(true);
    });

    it('rejects minigame with empty required fields', () => {
      const minigame = {
        id: '',
        name: '',
        template: '',
        params: {}
      };
      
      const result = validateMiniGame(minigame);
      expect(result.success).toBe(false);
      expect(result.error?.errors.some(e => e.message.includes('MiniGame ID cannot be empty'))).toBe(true);
      expect(result.error?.errors.some(e => e.message.includes('MiniGame name cannot be empty'))).toBe(true);
      expect(result.error?.errors.some(e => e.message.includes('MiniGame template cannot be empty'))).toBe(true);
    });
  });

  describe('BundleManifestSchema', () => {
    it('validates valid manifest', () => {
      const manifest: BundleManifest = {
        id: 'bundle-1',
        name: 'Test Story',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '1.0.0',
        createdAt: new Date().toISOString(),
        files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
      };
      
      const result = validateBundleManifest(manifest);
      expect(result.success).toBe(true);
    });

    it('validates manifest with optional fields', () => {
      const manifest: BundleManifest = {
        id: 'bundle-1',
        name: 'Test Story',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '1.0.0',
        createdAt: new Date().toISOString(),
        description: 'A test story bundle',
        author: 'Test Author',
        files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
      };
      
      const result = validateBundleManifest(manifest);
      expect(result.success).toBe(true);
    });

    it('rejects manifest with invalid date', () => {
      const manifest = {
        id: 'bundle-1',
        name: 'Test Story',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '1.0.0',
        createdAt: 'invalid-date',
        files: ['arcs.json']
      };
      
      const result = validateBundleManifest(manifest);
      expect(result.success).toBe(false);
      expect(result.error?.errors[0].message).toContain('Invalid ISO date string');
    });

    it('rejects manifest with unsupported schema version', () => {
      const manifest = {
        id: 'bundle-1',
        name: 'Test Story',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '2.0.0',
        createdAt: new Date().toISOString(),
        files: ['arcs.json']
      };
      
      const result = validateBundleManifest(manifest);
      expect(result.success).toBe(false);
      expect(result.error?.errors[0].message).toContain('Unsupported schema version');
    });

    it('rejects manifest with empty files array', () => {
      const manifest = {
        id: 'bundle-1',
        name: 'Test Story',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '1.0.0',
        createdAt: new Date().toISOString(),
        files: []
      };
      
      const result = validateBundleManifest(manifest);
      expect(result.success).toBe(false);
      expect(result.error?.errors[0].message).toContain('Bundle must contain at least one file');
    });
  });

  describe('validateBundlePayload', () => {
    const createValidBundle = (): BundlePayload => ({
      manifest: {
        id: 'bundle-1',
        name: 'Test Story',
        version: '1.0.0',
        engineVersion: '1.0.0',
        schemaVersion: '1.0.0',
        createdAt: new Date().toISOString(),
        files: ['arcs.json', 'storylets.json', 'clues.json', 'minigames.json']
      },
      arcs: [{
        id: 'arc-1',
        name: 'Chapter One',
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        entryStoryletId: 'storylet-1',
        exitStoryletIds: ['storylet-2']
      }],
      storylets: [
        {
          id: 'storylet-1',
          arcId: 'arc-1',
          title: 'Start',
          text: 'Beginning of the story',
          start: true,
          choices: [{
            id: 'choice-1',
            text: 'Continue',
            kind: 'Link',
            toId: 'storylet-2'
          }],
          clueIds: ['clue-1']
        },
        {
          id: 'storylet-2',
          arcId: 'arc-1',
          title: 'End',
          text: 'End of the story',
          end: true,
          choices: [],
          clueIds: []
        }
      ],
      clues: [{
        id: 'clue-1',
        title: 'Important Clue'
      }],
      minigames: []
    });

    it('validates complete valid bundle', () => {
      const bundle = createValidBundle();
      const result = validateBundlePayload(bundle);
      
      expect(result.ok).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('detects schema validation errors', () => {
      const invalidBundle = {
        manifest: { id: '' }, // Invalid manifest
        arcs: [],
        storylets: [],
        clues: [],
        minigames: []
      };
      
      const result = validateBundlePayload(invalidBundle);
      expect(result.ok).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('detects storylet referencing non-existent arc', () => {
      const bundle = createValidBundle();
      bundle.storylets[0].arcId = 'non-existent-arc';
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent arc: non-existent-arc'))).toBe(true);
    });

    it('detects arc referencing non-existent entry storylet', () => {
      const bundle = createValidBundle();
      bundle.arcs[0].entryStoryletId = 'non-existent-storylet';
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent entry storylet: non-existent-storylet'))).toBe(true);
    });

    it('detects arc referencing non-existent exit storylet', () => {
      const bundle = createValidBundle();
      bundle.arcs[0].exitStoryletIds = ['non-existent-storylet'];
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent exit storylet: non-existent-storylet'))).toBe(true);
    });

    it('detects choice linking to non-existent storylet', () => {
      const bundle = createValidBundle();
      bundle.storylets[0].choices[0].toId = 'non-existent-storylet';
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('links to non-existent storylet: non-existent-storylet'))).toBe(true);
    });

    it('detects choice referencing non-existent clue', () => {
      const bundle = createValidBundle();
      bundle.storylets[0].choices.push({
        id: 'choice-clue',
        text: 'Examine clue',
        kind: 'Clue',
        toId: null,
        clueId: 'non-existent-clue'
      });
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent clue: non-existent-clue'))).toBe(true);
    });

    it('detects choice jumping to non-existent arc', () => {
      const bundle = createValidBundle();
      bundle.storylets[0].choices.push({
        id: 'choice-jump',
        text: 'Travel elsewhere',
        kind: 'ArcJump',
        toId: null,
        targetArcId: 'non-existent-arc'
      });
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('jumps to non-existent arc: non-existent-arc'))).toBe(true);
    });

    it('detects storylet referencing non-existent clue', () => {
      const bundle = createValidBundle();
      bundle.storylets[0].clueIds = ['non-existent-clue'];
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent clue: non-existent-clue'))).toBe(true);
    });

    it('detects storylet referencing non-existent minigame', () => {
      const bundle = createValidBundle();
      bundle.storylets[0].miniGameRef = 'non-existent-minigame';
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent minigame: non-existent-minigame'))).toBe(true);
    });

    it('detects minigame referencing non-existent storylets', () => {
      const bundle = createValidBundle();
      bundle.minigames.push({
        id: 'minigame-1',
        name: 'Test Game',
        template: 'puzzle',
        params: {},
        successStoryletId: 'non-existent-success',
        failureStoryletId: 'non-existent-failure'
      });
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('success references non-existent storylet: non-existent-success'))).toBe(true);
      expect(result.errors.some(e => e.includes('failure references non-existent storylet: non-existent-failure'))).toBe(true);
    });

    it('detects clue referencing non-existent minigame', () => {
      const bundle = createValidBundle();
      bundle.clues[0].miniGameRef = 'non-existent-minigame';
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('references non-existent minigame: non-existent-minigame'))).toBe(true);
    });

    it('generates warnings for potentially unused content', () => {
      const bundle = createValidBundle();
      
      // Add an unused clue
      bundle.clues.push({
        id: 'unused-clue',
        title: 'Unused Clue'
      });
      
      // Add an unused minigame
      bundle.minigames.push({
        id: 'unused-minigame',
        name: 'Unused Game',
        template: 'puzzle',
        params: {}
      });
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(true);
      expect(result.warnings).toBeDefined();
      expect(result.warnings!.some(w => w.includes('Clue \'unused-clue\' is not used'))).toBe(true);
      expect(result.warnings!.some(w => w.includes('MiniGame \'unused-minigame\' is not used'))).toBe(true);
    });

    it('generates warnings for unreachable storylets', () => {
      const bundle = createValidBundle();
      
      // Add an unreachable storylet
      bundle.storylets.push({
        id: 'unreachable',
        arcId: 'arc-1',
        title: 'Unreachable',
        text: 'This storylet cannot be reached',
        choices: [],
        clueIds: []
      });
      
      const result = validateBundlePayload(bundle);
      expect(result.ok).toBe(true);
      expect(result.warnings).toBeDefined();
      expect(result.warnings!.some(w => w.includes('may be unreachable'))).toBe(true);
    });
  });
});