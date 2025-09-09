import { ContentBundle } from '../types/gameState.js';
import { StoryManifest, Arc, Storylet, Clue, Minigame, Choice } from '../types/content.js';

export interface RuntimeAdapterOptions {
  cacheResults?: boolean;
  debugMode?: boolean;
}

export class RuntimeAdapter {
  private contentBundle: ContentBundle | null = null;
  private lookupCache: Map<string, any> = new Map();
  private options: RuntimeAdapterOptions;

  constructor(options: RuntimeAdapterOptions = {}) {
    this.options = {
      cacheResults: true,
      debugMode: false,
      ...options,
    };
  }

  /**
   * Initialize the adapter with a content bundle
   */
  initialize(contentBundle: ContentBundle): void {
    this.contentBundle = contentBundle;
    
    if (this.options.cacheResults) {
      this.buildLookupCaches();
    }

    if (this.options.debugMode) {
      console.log('RuntimeAdapter initialized with content bundle:', {
        manifest: contentBundle.manifest.name,
        arcs: contentBundle.arcs.length,
        storylets: contentBundle.storylets.length,
        clues: contentBundle.clues.length,
        minigames: contentBundle.minigames.length,
      });
    }
  }

  /**
   * Get the content bundle
   */
  getContentBundle(): ContentBundle | null {
    return this.contentBundle;
  }

  /**
   * Get story manifest
   */
  getManifest(): StoryManifest | null {
    return this.contentBundle?.manifest || null;
  }

  // Arc lookup functions
  getArc(arcId: string): Arc | null {
    if (!this.contentBundle) return null;

    const cacheKey = `arc:${arcId}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const arc = this.contentBundle.arcs.find(a => a.id === arcId) || null;
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, arc);
    }

    return arc;
  }

  getAllArcs(): Arc[] {
    return this.contentBundle?.arcs || [];
  }

  getArcsByOrder(): Arc[] {
    return this.getAllArcs().sort((a, b) => a.order - b.order);
  }

  getEntryArc(): Arc | null {
    if (!this.contentBundle) return null;
    return this.getArc(this.contentBundle.manifest.entryArc);
  }

  // Storylet lookup functions
  getStorylet(storyletId: string): Storylet | null {
    if (!this.contentBundle) return null;

    const cacheKey = `storylet:${storyletId}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const storylet = this.contentBundle.storylets.find(s => s.id === storyletId) || null;
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, storylet);
    }

    return storylet;
  }

  getAllStorylets(): Storylet[] {
    return this.contentBundle?.storylets || [];
  }

  getStoryletsInArc(arcId: string): Storylet[] {
    if (!this.contentBundle) return [];

    const cacheKey = `storylets_in_arc:${arcId}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const storylets = this.contentBundle.storylets.filter(s => s.arc === arcId);
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, storylets);
    }

    return storylets;
  }

  getStoryletsByTag(tag: string): Storylet[] {
    if (!this.contentBundle) return [];

    const cacheKey = `storylets_by_tag:${tag}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const storylets = this.contentBundle.storylets.filter(s => s.tags.includes(tag));
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, storylets);
    }

    return storylets;
  }

  getEntryStorylet(): Storylet | null {
    const entryArc = this.getEntryArc();
    if (!entryArc) return null;
    
    return this.getStorylet(entryArc.initialStorylet);
  }

  // Choice lookup functions
  getChoice(storyletId: string, choiceId: string): Choice | null {
    const storylet = this.getStorylet(storyletId);
    if (!storylet) return null;

    return storylet.choices.find(c => c.id === choiceId) || null;
  }

  getChoicesForStorylet(storyletId: string): Choice[] {
    const storylet = this.getStorylet(storyletId);
    return storylet?.choices || [];
  }

  // Clue lookup functions
  getClue(clueId: string): Clue | null {
    if (!this.contentBundle) return null;

    const cacheKey = `clue:${clueId}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const clue = this.contentBundle.clues.find(c => c.id === clueId) || null;
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, clue);
    }

    return clue;
  }

  getAllClues(): Clue[] {
    return this.contentBundle?.clues || [];
  }

  getCluesByCategory(category: string): Clue[] {
    if (!this.contentBundle) return [];

    const cacheKey = `clues_by_category:${category}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const clues = this.contentBundle.clues.filter(c => c.category === category);
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, clues);
    }

    return clues;
  }

  getCluesRelatedToStorylet(storyletId: string): Clue[] {
    if (!this.contentBundle) return [];

    return this.contentBundle.clues.filter(c => c.relatedStorylets.includes(storyletId));
  }

  getRelatedClues(clueId: string): Clue[] {
    const clue = this.getClue(clueId);
    if (!clue) return [];

    return clue.relatedClues
      .map(id => this.getClue(id))
      .filter(c => c !== null) as Clue[];
  }

  // Minigame lookup functions
  getMinigame(minigameId: string): Minigame | null {
    if (!this.contentBundle) return null;

    const cacheKey = `minigame:${minigameId}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const minigame = this.contentBundle.minigames.find(m => m.id === minigameId) || null;
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, minigame);
    }

    return minigame;
  }

  getAllMinigames(): Minigame[] {
    return this.contentBundle?.minigames || [];
  }

  getMinigamesByType(type: 'puzzle' | 'navigation' | 'action'): Minigame[] {
    if (!this.contentBundle) return [];

    const cacheKey = `minigames_by_type:${type}`;
    if (this.options.cacheResults && this.lookupCache.has(cacheKey)) {
      return this.lookupCache.get(cacheKey);
    }

    const minigames = this.contentBundle.minigames.filter(m => m.type === type);
    
    if (this.options.cacheResults) {
      this.lookupCache.set(cacheKey, minigames);
    }

    return minigames;
  }

  getMinigamesByDifficulty(difficulty: 'easy' | 'medium' | 'hard'): Minigame[] {
    if (!this.contentBundle) return [];

    return this.contentBundle.minigames.filter(m => m.difficulty === difficulty);
  }

  getMinigamesRelatedToStorylet(storyletId: string): Minigame[] {
    if (!this.contentBundle) return [];

    return this.contentBundle.minigames.filter(m => m.relatedStorylets.includes(storyletId));
  }

  // Advanced lookup functions
  findStoryletsByContent(searchText: string, caseSensitive: boolean = false): Storylet[] {
    if (!this.contentBundle) return [];

    const search = caseSensitive ? searchText : searchText.toLowerCase();
    
    return this.contentBundle.storylets.filter(storylet => {
      const title = caseSensitive ? storylet.title : storylet.title.toLowerCase();
      const content = caseSensitive ? storylet.content : storylet.content.toLowerCase();
      
      return title.includes(search) || content.includes(search);
    });
  }

  getStoryletDependencies(storyletId: string): {
    prerequisites: Storylet[];
    dependents: Storylet[];
  } {
    if (!this.contentBundle) {
      return { prerequisites: [], dependents: [] };
    }

    // Find storylets that lead to this one
    const prerequisites = this.contentBundle.storylets.filter(s =>
      s.choices.some(c => c.targetStorylet === storyletId)
    );

    // Find storylets this one can lead to
    const storylet = this.getStorylet(storyletId);
    const dependents = storylet
      ? storylet.choices
          .map(c => c.targetStorylet)
          .filter(id => id !== null)
          .map(id => this.getStorylet(id!))
          .filter(s => s !== null) as Storylet[]
      : [];

    return { prerequisites, dependents };
  }

  // Statistics functions
  getContentStats(): ContentStats {
    if (!this.contentBundle) {
      return {
        totalArcs: 0,
        totalStorylets: 0,
        totalClues: 0,
        totalMinigames: 0,
        avgChoicesPerStorylet: 0,
        arcDistribution: {},
        tagDistribution: {},
        difficultyDistribution: {},
      };
    }

    const storylets = this.contentBundle.storylets;
    const minigames = this.contentBundle.minigames;
    
    const totalChoices = storylets.reduce((sum, s) => sum + s.choices.length, 0);
    
    // Arc distribution
    const arcDistribution: { [arcId: string]: number } = {};
    for (const storylet of storylets) {
      arcDistribution[storylet.arc] = (arcDistribution[storylet.arc] || 0) + 1;
    }

    // Tag distribution
    const tagDistribution: { [tag: string]: number } = {};
    for (const storylet of storylets) {
      for (const tag of storylet.tags) {
        tagDistribution[tag] = (tagDistribution[tag] || 0) + 1;
      }
    }

    // Difficulty distribution
    const difficultyDistribution: { [difficulty: string]: number } = {};
    for (const minigame of minigames) {
      difficultyDistribution[minigame.difficulty] = (difficultyDistribution[minigame.difficulty] || 0) + 1;
    }

    return {
      totalArcs: this.contentBundle.arcs.length,
      totalStorylets: storylets.length,
      totalClues: this.contentBundle.clues.length,
      totalMinigames: minigames.length,
      avgChoicesPerStorylet: storylets.length > 0 ? totalChoices / storylets.length : 0,
      arcDistribution,
      tagDistribution,
      difficultyDistribution,
    };
  }

  // Cache management
  private buildLookupCaches(): void {
    if (!this.contentBundle) return;

    // Pre-populate frequently accessed items
    for (const arc of this.contentBundle.arcs) {
      this.lookupCache.set(`arc:${arc.id}`, arc);
    }

    for (const storylet of this.contentBundle.storylets) {
      this.lookupCache.set(`storylet:${storylet.id}`, storylet);
    }

    for (const clue of this.contentBundle.clues) {
      this.lookupCache.set(`clue:${clue.id}`, clue);
    }

    for (const minigame of this.contentBundle.minigames) {
      this.lookupCache.set(`minigame:${minigame.id}`, minigame);
    }

    if (this.options.debugMode) {
      console.log(`Built lookup cache with ${this.lookupCache.size} entries`);
    }
  }

  clearCache(): void {
    this.lookupCache.clear();
    
    if (this.options.debugMode) {
      console.log('RuntimeAdapter cache cleared');
    }
  }

  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.lookupCache.size,
      keys: Array.from(this.lookupCache.keys()),
    };
  }

  // Validation helpers
  validateContentIntegrity(): ContentIntegrityReport {
    if (!this.contentBundle) {
      return {
        isValid: false,
        errors: ['No content bundle loaded'],
        warnings: [],
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // Check storylet references
    for (const storylet of this.contentBundle.storylets) {
      for (const choice of storylet.choices) {
        if (choice.targetStorylet && 
            choice.targetStorylet !== null && 
            !this.getStorylet(choice.targetStorylet)) {
          errors.push(`Storylet "${storylet.id}" references non-existent target: ${choice.targetStorylet}`);
        }
      }
    }

    // Check arc references
    for (const arc of this.contentBundle.arcs) {
      if (!this.getStorylet(arc.initialStorylet)) {
        errors.push(`Arc "${arc.id}" references non-existent initial storylet: ${arc.initialStorylet}`);
      }
    }

    // Check clue references
    for (const clue of this.contentBundle.clues) {
      for (const storyletId of clue.relatedStorylets) {
        if (!this.getStorylet(storyletId)) {
          errors.push(`Clue "${clue.id}" references non-existent storylet: ${storyletId}`);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

export interface ContentStats {
  totalArcs: number;
  totalStorylets: number;
  totalClues: number;
  totalMinigames: number;
  avgChoicesPerStorylet: number;
  arcDistribution: { [arcId: string]: number };
  tagDistribution: { [tag: string]: number };
  difficultyDistribution: { [difficulty: string]: number };
}

export interface ContentIntegrityReport {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}