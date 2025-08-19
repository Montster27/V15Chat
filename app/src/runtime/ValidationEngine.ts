import { StoryletResolver } from './StoryletResolver';
import { ConditionEvaluator } from './ConditionEvaluator';
import { PlayerStateManager } from './PlayerState';
import { db } from '../db/dexie';
import type { Storylet, Choice, Arc, Clue, MiniGame } from '../types';

/**
 * Severity levels for validation issues
 */
export type ValidationSeverity = 'error' | 'warning' | 'info' | 'suggestion';

/**
 * Categories of validation rules
 */
export type ValidationCategory = 
  | 'structure'     // Graph topology and connectivity
  | 'content'       // Text and narrative content
  | 'references'    // Cross-references and dependencies
  | 'conditions'    // Logic and condition validation
  | 'narrative'     // Story flow and pacing
  | 'accessibility' // Player accessibility and choice availability
  | 'performance'   // Performance and optimization
  | 'consistency'; // Consistency across content

/**
 * Individual validation issue
 */
export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  category: ValidationCategory;
  title: string;
  description: string;
  location: {
    arcId?: string;
    storyletId?: string;
    choiceId?: string;
    clueId?: string;
  };
  suggestions?: string[];
  autoFix?: () => Promise<void>;
}

/**
 * Validation results for a single entity
 */
export interface ValidationResult {
  entityId: string;
  entityType: 'arc' | 'storylet' | 'choice' | 'clue' | 'minigame';
  valid: boolean;
  issues: ValidationIssue[];
  score: number; // 0-100 quality score
}

/**
 * Comprehensive validation report
 */
export interface ValidationReport {
  id: string;
  timestamp: number;
  scope: {
    arcIds?: string[];
    storyletIds?: string[];
    includeUnlinked?: boolean;
  };
  summary: {
    totalIssues: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
    suggestionCount: number;
    overallScore: number;
  };
  results: ValidationResult[];
  recommendations: string[];
}

/**
 * Graph topology analysis
 */
export interface GraphTopology {
  arcId: string;
  storylets: Storylet[];
  entryPoints: Storylet[];      // storylets with start=true or referenced by arc.startStoryletId
  exitPoints: Storylet[];       // storylets with end=true or in arc.exitStoryletIds
  orphans: Storylet[];          // storylets with no incoming connections
  deadEnds: Storylet[];         // storylets with no outgoing connections
  islands: Storylet[][];        // disconnected groups of storylets
  loops: {
    storylets: string[];
    type: 'self' | 'simple' | 'complex';
  }[];
  criticalPath: Storylet[];     // shortest path from entry to exit
  unreachableStorylets: Storylet[];
  branchingPoints: Storylet[];  // storylets with multiple choices
  convergencePoints: Storylet[]; // storylets with multiple incoming paths
}

/**
 * Validation rule interface
 */
export interface ValidationRule {
  id: string;
  name: string;
  description: string;
  category: ValidationCategory;
  severity: ValidationSeverity;
  enabled: boolean;
  
  // Rule execution
  validate(context: ValidationContext): Promise<ValidationIssue[]>;
  
  // Rule configuration
  config?: Record<string, any>;
}

/**
 * Context provided to validation rules
 */
export interface ValidationContext {
  resolver: StoryletResolver;
  conditionEvaluator: ConditionEvaluator;
  topology?: GraphTopology;
  arc?: Arc;
  storylet?: Storylet;
  choice?: Choice;
  clue?: Clue;
  miniGame?: MiniGame;
  allArcs?: Arc[];
  allStorylets?: Storylet[];
}

/**
 * Main validation engine
 */
export class ValidationEngine {
  private resolver: StoryletResolver;
  private conditionEvaluator: ConditionEvaluator;
  private rules: Map<string, ValidationRule> = new Map();

  constructor(resolver?: StoryletResolver) {
    this.resolver = resolver || new StoryletResolver();
    const playerStateManager = new PlayerStateManager();
    this.conditionEvaluator = new ConditionEvaluator(playerStateManager);
    this.registerDefaultRules();
  }

  /**
   * Register a validation rule
   */
  registerRule(rule: ValidationRule): void {
    this.rules.set(rule.id, rule);
  }

  /**
   * Get all registered rules
   */
  getRules(): ValidationRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Enable or disable a rule
   */
  setRuleEnabled(ruleId: string, enabled: boolean): void {
    const rule = this.rules.get(ruleId);
    if (rule) {
      rule.enabled = enabled;
    }
  }

  /**
   * Validate a single arc
   */
  async validateArc(arcId: string): Promise<ValidationReport> {
    const arc = await db.arcs.get(arcId);
    if (!arc) {
      throw new Error(`Arc not found: ${arcId}`);
    }

    return this.validateScope({
      arcIds: [arcId],
      includeUnlinked: false
    });
  }

  /**
   * Validate specific storylets
   */
  async validateStorylets(storyletIds: string[]): Promise<ValidationReport> {
    return this.validateScope({
      storyletIds,
      includeUnlinked: true
    });
  }

  /**
   * Validate entire project
   */
  async validateProject(): Promise<ValidationReport> {
    const arcs = await db.arcs.toArray();
    return this.validateScope({
      arcIds: arcs.map(arc => arc.id),
      includeUnlinked: true
    });
  }

  /**
   * Validate a specific scope
   */
  async validateScope(scope: ValidationReport['scope']): Promise<ValidationReport> {
    const reportId = `validation_${Date.now()}`;
    const results: ValidationResult[] = [];
    let allStorylets: Storylet[] = [];
    let allArcs: Arc[] = [];

    // Collect entities to validate
    if (scope.arcIds) {
      for (const arcId of scope.arcIds) {
        const arc = await db.arcs.get(arcId);
        if (arc) {
          allArcs.push(arc);
          const storylets = await this.resolver.getStoryletsInArc(arcId);
          allStorylets.push(...storylets);
        }
      }
    }

    if (scope.storyletIds) {
      for (const storyletId of scope.storyletIds) {
        const storylet = await this.resolver.getStoryletById(storyletId);
        if (storylet && !allStorylets.find(s => s.id === storyletId)) {
          allStorylets.push(storylet);
          // Also include the arc
          if (!allArcs.find(a => a.id === storylet.arcId)) {
            const arc = await db.arcs.get(storylet.arcId);
            if (arc) allArcs.push(arc);
          }
        }
      }
    }

    if (scope.includeUnlinked) {
      // Include orphaned storylets and unused clues/minigames
      const allStoryletsInDb = await db.storylets.toArray();
      for (const storylet of allStoryletsInDb) {
        if (!allStorylets.find(s => s.id === storylet.id)) {
          allStorylets.push(storylet);
        }
      }
    }

    // Validate arcs
    for (const arc of allArcs) {
      const result = await this.validateSingleArc(arc, allStorylets, allArcs);
      results.push(result);
    }

    // Validate storylets
    for (const storylet of allStorylets) {
      const result = await this.validateSingleStorylet(storylet, allStorylets, allArcs);
      results.push(result);
    }

    // Generate summary
    const summary = this.generateSummary(results);
    const recommendations = this.generateRecommendations(results);

    return {
      id: reportId,
      timestamp: Date.now(),
      scope,
      summary,
      results,
      recommendations
    };
  }

  /**
   * Analyze graph topology for an arc
   */
  async analyzeArcTopology(arcId: string): Promise<GraphTopology> {
    const arc = await db.arcs.get(arcId);
    if (!arc) {
      throw new Error(`Arc not found: ${arcId}`);
    }

    const storylets = await this.resolver.getStoryletsInArc(arcId);
    
    // Find entry points
    const entryPoints = storylets.filter(s => 
      s.start || 
      (arc.entryStoryletId && s.id === arc.entryStoryletId)
    );

    // Find exit points
    const exitPoints = storylets.filter(s => 
      s.end || 
      (arc.exitStoryletIds && arc.exitStoryletIds.includes(s.id))
    );

    // Build connection graph
    const incomingConnections = new Map<string, Set<string>>();
    const outgoingConnections = new Map<string, Set<string>>();

    for (const storylet of storylets) {
      if (!incomingConnections.has(storylet.id)) {
        incomingConnections.set(storylet.id, new Set());
      }
      if (!outgoingConnections.has(storylet.id)) {
        outgoingConnections.set(storylet.id, new Set());
      }

      for (const choice of storylet.choices) {
        if (choice.kind === 'Link' && choice.toId) {
          outgoingConnections.get(storylet.id)!.add(choice.toId);
          if (!incomingConnections.has(choice.toId)) {
            incomingConnections.set(choice.toId, new Set());
          }
          incomingConnections.get(choice.toId)!.add(storylet.id);
        }
      }
    }

    // Find orphans (no incoming connections, except entry points)
    const orphans = storylets.filter(s => 
      incomingConnections.get(s.id)!.size === 0 && 
      !entryPoints.includes(s)
    );

    // Find dead ends (no outgoing connections, except exit points)
    const deadEnds = storylets.filter(s => 
      outgoingConnections.get(s.id)!.size === 0 && 
      !exitPoints.includes(s)
    );

    // Find loops using DFS
    const loops = this.findLoops(storylets, outgoingConnections);

    // Find islands (disconnected components)
    const islands = this.findIslands(storylets, incomingConnections, outgoingConnections);

    // Find critical path
    const criticalPath = this.findCriticalPath(entryPoints, exitPoints, outgoingConnections);

    // Find unreachable storylets
    const unreachableStorylets = this.findUnreachable(entryPoints, outgoingConnections, storylets);

    // Find branching and convergence points
    const branchingPoints = storylets.filter(s => outgoingConnections.get(s.id)!.size > 1);
    const convergencePoints = storylets.filter(s => incomingConnections.get(s.id)!.size > 1);

    return {
      arcId,
      storylets,
      entryPoints,
      exitPoints,
      orphans,
      deadEnds,
      islands,
      loops,
      criticalPath,
      unreachableStorylets,
      branchingPoints,
      convergencePoints
    };
  }

  private async validateSingleArc(arc: Arc, allStorylets: Storylet[], allArcs: Arc[]): Promise<ValidationResult> {
    const issues: ValidationIssue[] = [];
    const context: ValidationContext = {
      resolver: this.resolver,
      conditionEvaluator: this.conditionEvaluator,
      arc,
      allArcs,
      allStorylets
    };

    // Run all enabled rules for arcs
    const arcRules = Array.from(this.rules.values()).filter(rule => 
      rule.enabled && this.ruleAppliesTo(rule, 'arc')
    );

    for (const rule of arcRules) {
      try {
        const ruleIssues = await rule.validate(context);
        issues.push(...ruleIssues);
      } catch (error) {
        console.warn(`Rule ${rule.id} failed:`, error);
      }
    }

    return {
      entityId: arc.id,
      entityType: 'arc',
      valid: !issues.some(issue => issue.severity === 'error'),
      issues,
      score: this.calculateScore(issues)
    };
  }

  private async validateSingleStorylet(storylet: Storylet, allStorylets: Storylet[], allArcs: Arc[]): Promise<ValidationResult> {
    const issues: ValidationIssue[] = [];
    const context: ValidationContext = {
      resolver: this.resolver,
      conditionEvaluator: this.conditionEvaluator,
      storylet,
      allStorylets,
      allArcs
    };

    // Run all enabled rules for storylets
    const storyletRules = Array.from(this.rules.values()).filter(rule => 
      rule.enabled && this.ruleAppliesTo(rule, 'storylet')
    );

    for (const rule of storyletRules) {
      try {
        const ruleIssues = await rule.validate(context);
        issues.push(...ruleIssues);
      } catch (error) {
        console.warn(`Rule ${rule.id} failed:`, error);
      }
    }

    return {
      entityId: storylet.id,
      entityType: 'storylet',
      valid: !issues.some(issue => issue.severity === 'error'),
      issues,
      score: this.calculateScore(issues)
    };
  }

  private registerDefaultRules(): void {
    // Import and register default rules
    import('./ValidationRules').then(({ defaultValidationRules }) => {
      defaultValidationRules.forEach(rule => this.registerRule(rule));
      console.log(`🔍 ValidationEngine initialized with ${defaultValidationRules.length} rules`);
    }).catch(error => {
      console.warn('Failed to load default validation rules:', error);
    });
  }

  private ruleAppliesTo(rule: ValidationRule, entityType: string): boolean {
    // For now, apply all rules to all entities
    // In a full implementation, rules would specify which entity types they apply to
    return true;
  }

  private calculateScore(issues: ValidationIssue[]): number {
    let score = 100;
    for (const issue of issues) {
      switch (issue.severity) {
        case 'error':
          score -= 20;
          break;
        case 'warning':
          score -= 10;
          break;
        case 'info':
          score -= 2;
          break;
        case 'suggestion':
          score -= 1;
          break;
      }
    }
    return Math.max(0, score);
  }

  private generateSummary(results: ValidationResult[]): ValidationReport['summary'] {
    const allIssues = results.flatMap(r => r.issues);
    
    return {
      totalIssues: allIssues.length,
      errorCount: allIssues.filter(i => i.severity === 'error').length,
      warningCount: allIssues.filter(i => i.severity === 'warning').length,
      infoCount: allIssues.filter(i => i.severity === 'info').length,
      suggestionCount: allIssues.filter(i => i.severity === 'suggestion').length,
      overallScore: results.length > 0 
        ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length)
        : 100
    };
  }

  private generateRecommendations(results: ValidationResult[]): string[] {
    const recommendations: string[] = [];
    const issues = results.flatMap(r => r.issues);
    
    const errorCount = issues.filter(i => i.severity === 'error').length;
    const warningCount = issues.filter(i => i.severity === 'warning').length;
    
    if (errorCount > 0) {
      recommendations.push(`Fix ${errorCount} critical errors before publishing`);
    }
    
    if (warningCount > 5) {
      recommendations.push('Address high number of warnings to improve story quality');
    }
    
    return recommendations;
  }

  // Graph analysis helper methods
  private findLoops(storylets: Storylet[], outgoingConnections: Map<string, Set<string>>): GraphTopology['loops'] {
    const loops: GraphTopology['loops'] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (storyletId: string, path: string[]): void => {
      if (recursionStack.has(storyletId)) {
        // Found a cycle
        const cycleStart = path.indexOf(storyletId);
        if (cycleStart !== -1) {
          const cycle = path.slice(cycleStart);
          cycle.push(storyletId); // Complete the cycle
          
          let loopType: 'self' | 'simple' | 'complex' = 'complex';
          if (cycle.length === 2) {
            loopType = 'self';
          } else if (cycle.length === 3) {
            loopType = 'simple';
          }

          loops.push({
            storylets: cycle,
            type: loopType
          });
        }
        return;
      }

      if (visited.has(storyletId)) {
        return;
      }

      visited.add(storyletId);
      recursionStack.add(storyletId);
      path.push(storyletId);

      const connections = outgoingConnections.get(storyletId) || new Set();
      for (const nextId of connections) {
        dfs(nextId, [...path]);
      }

      recursionStack.delete(storyletId);
    };

    for (const storylet of storylets) {
      if (!visited.has(storylet.id)) {
        dfs(storylet.id, []);
      }
    }

    return loops;
  }

  private findIslands(
    storylets: Storylet[], 
    incomingConnections: Map<string, Set<string>>, 
    outgoingConnections: Map<string, Set<string>>
  ): Storylet[][] {
    const visited = new Set<string>();
    const islands: Storylet[][] = [];

    const bfs = (startId: string): Storylet[] => {
      const queue = [startId];
      const component: Storylet[] = [];
      
      while (queue.length > 0) {
        const currentId = queue.shift()!;
        
        if (visited.has(currentId)) {
          continue;
        }
        
        visited.add(currentId);
        const storylet = storylets.find(s => s.id === currentId);
        if (storylet) {
          component.push(storylet);
        }
        
        // Add all connected nodes (both directions)
        const outgoing = outgoingConnections.get(currentId) || new Set();
        const incoming = incomingConnections.get(currentId) || new Set();
        
        for (const connectedId of [...outgoing, ...incoming]) {
          if (!visited.has(connectedId)) {
            queue.push(connectedId);
          }
        }
      }
      
      return component;
    };

    for (const storylet of storylets) {
      if (!visited.has(storylet.id)) {
        const island = bfs(storylet.id);
        if (island.length > 0) {
          islands.push(island);
        }
      }
    }

    // Return only islands with more than one component (disconnected groups)
    return islands.length > 1 ? islands : [];
  }

  private findCriticalPath(
    entryPoints: Storylet[], 
    exitPoints: Storylet[], 
    outgoingConnections: Map<string, Set<string>>
  ): Storylet[] {
    if (entryPoints.length === 0 || exitPoints.length === 0) {
      return [];
    }

    // Find shortest path from any entry point to any exit point using BFS
    const queue: { storyletId: string; path: string[] }[] = [];
    const visited = new Set<string>();

    // Start from all entry points
    for (const entry of entryPoints) {
      queue.push({ storyletId: entry.id, path: [entry.id] });
    }

    while (queue.length > 0) {
      const { storyletId, path } = queue.shift()!;

      if (visited.has(storyletId)) {
        continue;
      }
      visited.add(storyletId);

      // Check if we reached an exit point
      const isExitPoint = exitPoints.some(exit => exit.id === storyletId);
      if (isExitPoint) {
        // Convert path IDs back to storylets
        const pathStorylets: Storylet[] = [];
        for (const id of path) {
          const storylet = [...entryPoints, ...exitPoints].find(s => s.id === id) ||
            Array.from(outgoingConnections.keys()).map(key => ({ id: key })).find(s => s.id === id);
          if (storylet && 'title' in storylet) {
            pathStorylets.push(storylet as Storylet);
          }
        }
        return pathStorylets;
      }

      // Add connected storylets to queue
      const connections = outgoingConnections.get(storyletId) || new Set();
      for (const nextId of connections) {
        if (!visited.has(nextId)) {
          queue.push({ storyletId: nextId, path: [...path, nextId] });
        }
      }
    }

    return []; // No path found
  }

  private findUnreachable(
    entryPoints: Storylet[], 
    outgoingConnections: Map<string, Set<string>>, 
    allStorylets: Storylet[]
  ): Storylet[] {
    const reachable = new Set<string>();
    const queue = entryPoints.map(s => s.id);

    // BFS from all entry points to mark reachable storylets
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      
      if (reachable.has(currentId)) {
        continue;
      }
      
      reachable.add(currentId);
      
      const connections = outgoingConnections.get(currentId) || new Set();
      for (const nextId of connections) {
        if (!reachable.has(nextId)) {
          queue.push(nextId);
        }
      }
    }

    // Return storylets that are not reachable
    return allStorylets.filter(s => !reachable.has(s.id));
  }
}