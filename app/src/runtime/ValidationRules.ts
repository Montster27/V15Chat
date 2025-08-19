import type { ValidationRule, ValidationIssue, ValidationContext } from './ValidationEngine';

/**
 * Core validation rules for interactive fiction content
 */

/**
 * Rule: Arc must have at least one entry point
 */
export const ArcEntryPointRule: ValidationRule = {
  id: 'arc-entry-point',
  name: 'Arc Entry Points',
  description: 'Every arc must have at least one entry point (start storylet)',
  category: 'structure',
  severity: 'error',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.arc || !context.allStorylets) {
      return issues;
    }

    const arcStorylets = context.allStorylets.filter(s => s.arcId === context.arc!.id);
    const entryPoints = arcStorylets.filter(s => 
      s.start || 
      (context.arc!.entryStoryletId && s.id === context.arc!.entryStoryletId)
    );

    if (entryPoints.length === 0) {
      issues.push({
        id: `${this.id}-${context.arc.id}`,
        severity: this.severity,
        category: this.category,
        title: 'No Entry Point',
        description: 'This arc has no entry points. Players cannot start the story.',
        location: { arcId: context.arc.id },
        suggestions: [
          'Mark a storylet as "start" in the arc',
          'Set arc.startStoryletId to a valid storylet',
          'Add at least one storylet with start: true'
        ]
      });
    }

    return issues;
  }
};

/**
 * Rule: Storylet should not be orphaned (unreachable)
 */
export const StoryletOrphanRule: ValidationRule = {
  id: 'storylet-orphan',
  name: 'Orphaned Storylets',
  description: 'Storylets should be reachable from arc entry points',
  category: 'structure',
  severity: 'warning',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet || !context.allStorylets) {
      return issues;
    }

    const storylet = context.storylet;
    
    // Check if storylet is an entry point
    const arc = context.allArcs?.find(a => a.id === storylet.arcId);
    if (storylet.start || (arc?.entryStoryletId === storylet.id)) {
      return issues; // Entry points can't be orphaned
    }

    // Check if any other storylet links to this one
    const hasIncomingLinks = context.allStorylets.some(s => 
      s.arcId === storylet.arcId && 
      s.choices.some(c => 
        (c.kind === 'Link' || c.kind === 'Create') && c.toId === storylet.id
      )
    );

    if (!hasIncomingLinks) {
      issues.push({
        id: `${this.id}-${storylet.id}`,
        severity: this.severity,
        category: this.category,
        title: 'Orphaned Storylet',
        description: 'This storylet cannot be reached by players as no choices lead to it.',
        location: { 
          arcId: storylet.arcId, 
          storyletId: storylet.id 
        },
        suggestions: [
          'Add a choice from another storylet that links to this one',
          'Mark this storylet as a start point if it should be an entry',
          'Consider if this storylet is needed in the story flow'
        ]
      });
    }

    return issues;
  }
};

/**
 * Rule: Storylet without choices should be marked as end
 */
export const StoryletDeadEndRule: ValidationRule = {
  id: 'storylet-dead-end',
  name: 'Dead End Detection',
  description: 'Storylets without choices should be properly marked as endings',
  category: 'structure',
  severity: 'warning',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet) {
      return issues;
    }

    const storylet = context.storylet;
    const hasNavigationChoices = storylet.choices.some(c => 
      c.kind === 'Link' || c.kind === 'Create' || c.kind === 'ArcJump'
    );

    if (!hasNavigationChoices && !storylet.end) {
      const arc = context.allArcs?.find(a => a.id === storylet.arcId);
      const isExitPoint = arc?.exitStoryletIds?.includes(storylet.id);

      if (!isExitPoint) {
        issues.push({
          id: `${this.id}-${storylet.id}`,
          severity: this.severity,
          category: this.category,
          title: 'Unmarked Dead End',
          description: 'This storylet has no navigation choices but is not marked as an ending.',
          location: { 
            arcId: storylet.arcId, 
            storyletId: storylet.id 
          },
          suggestions: [
            'Mark this storylet as an ending (end: true)',
            'Add it to the arc\'s exitStoryletIds',
            'Add navigation choices to continue the story',
            'Add a mini-game or other interactive element'
          ]
        });
      }
    }

    return issues;
  }
};

/**
 * Rule: Choice targets should exist
 */
export const ChoiceTargetExistsRule: ValidationRule = {
  id: 'choice-target-exists',
  name: 'Choice Target Validation',
  description: 'All choice targets must reference existing storylets',
  category: 'references',
  severity: 'error',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet || !context.allStorylets) {
      return issues;
    }

    const storylet = context.storylet;

    for (const choice of storylet.choices) {
      if (choice.kind === 'Link' && choice.toId) {
        const targetExists = context.allStorylets.some(s => s.id === choice.toId);
        
        if (!targetExists) {
          issues.push({
            id: `${this.id}-${storylet.id}-${choice.id}`,
            severity: this.severity,
            category: this.category,
            title: 'Missing Choice Target',
            description: `Choice "${choice.text}" links to non-existent storylet: ${choice.toId}`,
            location: { 
              arcId: storylet.arcId, 
              storyletId: storylet.id, 
              choiceId: choice.id 
            },
            suggestions: [
              `Create a storylet with ID: ${choice.toId}`,
              'Fix the choice toId to reference an existing storylet',
              'Change choice kind if it should not navigate'
            ]
          });
        }
      }

      if (choice.kind === 'ArcJump' && choice.targetArcId) {
        const targetArcExists = context.allArcs?.some(a => a.id === choice.targetArcId);
        
        if (!targetArcExists) {
          issues.push({
            id: `${this.id}-${storylet.id}-${choice.id}-arc`,
            severity: this.severity,
            category: this.category,
            title: 'Missing Arc Target',
            description: `Choice "${choice.text}" jumps to non-existent arc: ${choice.targetArcId}`,
            location: { 
              arcId: storylet.arcId, 
              storyletId: storylet.id, 
              choiceId: choice.id 
            },
            suggestions: [
              `Create an arc with ID: ${choice.targetArcId}`,
              'Fix the choice targetArcId to reference an existing arc',
              'Change choice to Link if it should stay in current arc'
            ]
          });
        }
      }
    }

    return issues;
  }
};

/**
 * Rule: Validate condition syntax
 */
export const ConditionSyntaxRule: ValidationRule = {
  id: 'condition-syntax',
  name: 'Condition Syntax Validation',
  description: 'All conditions must use valid syntax and reference valid variables',
  category: 'conditions',
  severity: 'error',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet || !context.conditionEvaluator) {
      return issues;
    }

    const storylet = context.storylet;

    // Check storylet conditions
    if (storylet.conditions) {
      const conditionString = typeof storylet.conditions === 'string' 
        ? storylet.conditions 
        : JSON.stringify(storylet.conditions);

      const validation = context.conditionEvaluator.validate(conditionString);
      if (!validation.valid) {
        issues.push({
          id: `${this.id}-${storylet.id}-conditions`,
          severity: this.severity,
          category: this.category,
          title: 'Invalid Storylet Conditions',
          description: `Storylet conditions have syntax error: ${validation.error}`,
          location: { 
            arcId: storylet.arcId, 
            storyletId: storylet.id 
          },
          suggestions: [
            'Fix the condition syntax',
            'Check variable names are spelled correctly',
            'Verify operators are valid (==, !=, >, <, >=, <=)',
            'Use parentheses for complex logical expressions'
          ]
        });
      }
    }

    // Note: Choice conditions are not currently supported in the type system
    // This validation would be added when choice conditions are implemented

    return issues;
  }
};

/**
 * Rule: Content quality checks
 */
export const ContentQualityRule: ValidationRule = {
  id: 'content-quality',
  name: 'Content Quality',
  description: 'Check for basic content quality issues',
  category: 'content',
  severity: 'info',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet) {
      return issues;
    }

    const storylet = context.storylet;

    // Check text length
    if (storylet.text && storylet.text.length < 10) {
      issues.push({
        id: `${this.id}-${storylet.id}-short-text`,
        severity: this.severity,
        category: this.category,
        title: 'Very Short Text',
        description: 'Storylet text is very short. Consider adding more descriptive content.',
        location: { 
          arcId: storylet.arcId, 
          storyletId: storylet.id 
        },
        suggestions: [
          'Add more descriptive text to immerse players',
          'Provide context and atmosphere',
          'Consider sensory details and character emotions'
        ]
      });
    }

    if (storylet.text && storylet.text.length > 1000) {
      issues.push({
        id: `${this.id}-${storylet.id}-long-text`,
        severity: 'suggestion',
        category: this.category,
        title: 'Very Long Text',
        description: 'Storylet text is quite long. Consider breaking into multiple storylets.',
        location: { 
          arcId: storylet.arcId, 
          storyletId: storylet.id 
        },
        suggestions: [
          'Break long text into multiple connected storylets',
          'Add choices in the middle for player agency',
          'Use paragraphs and formatting for readability'
        ]
      });
    }

    // Check choice text quality
    for (const choice of storylet.choices) {
      if (choice.text && choice.text.length < 3) {
        issues.push({
          id: `${this.id}-${storylet.id}-${choice.id}-short`,
          severity: this.severity,
          category: this.category,
          title: 'Very Short Choice Text',
          description: `Choice "${choice.text}" is very short and may not be clear to players.`,
          location: { 
            arcId: storylet.arcId, 
            storyletId: storylet.id, 
            choiceId: choice.id 
          },
          suggestions: [
            'Make choice text more descriptive',
            'Clarify the action or intention',
            'Help players understand the consequences'
          ]
        });
      }
    }

    return issues;
  }
};

/**
 * Rule: Check for accessibility barriers
 */
export const AccessibilityRule: ValidationRule = {
  id: 'accessibility-check',
  name: 'Player Accessibility',
  description: 'Ensure players can progress through the story',
  category: 'accessibility',
  severity: 'warning',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet) {
      return issues;
    }

    const storylet = context.storylet;

    // Check if storylet conditions might block all access
    if (storylet.conditions) {
      const choicesWithNavigation = storylet.choices.filter(c => 
        c.kind === 'Link' || c.kind === 'Create' || c.kind === 'ArcJump'
      );

      if (choicesWithNavigation.length === 0 && storylet.choices.length > 0) {
        // Only non-navigation choices available
        issues.push({
          id: `${this.id}-${storylet.id}-only-effects`,
          severity: 'info',
          category: this.category,
          title: 'No Navigation Choices',
          description: 'Storylet has conditions but no navigation choices. Ensure players can progress.',
          location: { 
            arcId: storylet.arcId, 
            storyletId: storylet.id 
          },
          suggestions: [
            'Add at least one Link or Create choice for progression',
            'Review if this storylet should be accessible',
            'Consider adding Effect choices to help players meet other conditions'
          ]
        });
      }
    }

    return issues;
  }
};

/**
 * Rule: Performance and optimization suggestions
 */
export const PerformanceRule: ValidationRule = {
  id: 'performance-check',
  name: 'Performance Optimization',
  description: 'Suggest optimizations for better performance',
  category: 'performance',
  severity: 'suggestion',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet) {
      return issues;
    }

    const storylet = context.storylet;

    // Check for too many choices
    if (storylet.choices.length > 8) {
      issues.push({
        id: `${this.id}-${storylet.id}-many-choices`,
        severity: this.severity,
        category: this.category,
        title: 'Many Choices',
        description: 'Storylet has many choices which might overwhelm players and impact UI performance.',
        location: { 
          arcId: storylet.arcId, 
          storyletId: storylet.id 
        },
        suggestions: [
          'Consider grouping related choices',
          'Break complex decisions into multiple storylets',
          'Use conditional choices to reduce visible options',
          'Implement choice pagination if needed'
        ]
      });
    }

    // Check for complex storylet condition expressions
    if (storylet.conditions && typeof storylet.conditions === 'string' && storylet.conditions.length > 100) {
      issues.push({
        id: `${this.id}-${storylet.id}-complex-condition`,
        severity: this.severity,
        category: this.category,
        title: 'Complex Condition',
        description: 'Very complex condition expression may impact performance during evaluation.',
        location: { 
          arcId: storylet.arcId, 
          storyletId: storylet.id 
        },
        suggestions: [
          'Break complex conditions into smaller parts',
          'Consider using flags instead of complex expressions',
          'Pre-calculate complex conditions using effects'
        ]
      });
    }

    return issues;
  }
};

/**
 * Rule: Minigame references should exist and have valid outcome storylets
 */
export const MiniGameIntegrityRule: ValidationRule = {
  id: 'minigame-integrity',
  name: 'Mini-game Integrity',
  description: 'Mini-games should exist and have valid success/failure outcome storylets',
  category: 'references',
  severity: 'error',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet || !context.allStorylets) {
      return issues;
    }

    const storylet = context.storylet;

    // Check if storylet references a minigame
    if (storylet.miniGameRef) {
      // Import db dynamically to avoid circular dependencies
      const { db } = await import('../db/dexie');
      
      const miniGame = await db.minigames.get(storylet.miniGameRef);
      if (!miniGame) {
        issues.push({
          id: `${this.id}-${storylet.id}-missing-minigame`,
          severity: this.severity,
          category: this.category,
          title: 'Missing Mini-game',
          description: `Storylet references non-existent mini-game: ${storylet.miniGameRef}`,
          location: { 
            arcId: storylet.arcId, 
            storyletId: storylet.id 
          },
          suggestions: [
            `Create a mini-game with ID: ${storylet.miniGameRef}`,
            'Remove the mini-game reference if not needed',
            'Fix the mini-game reference ID'
          ]
        });
      } else {
        // Check if success storylet exists
        if (miniGame.successStoryletId) {
          const successExists = context.allStorylets.some(s => s.id === miniGame.successStoryletId);
          if (!successExists) {
            issues.push({
              id: `${this.id}-${storylet.id}-missing-success`,
              severity: this.severity,
              category: this.category,
              title: 'Missing Success Storylet',
              description: `Mini-game "${miniGame.name}" references non-existent success storylet: ${miniGame.successStoryletId}`,
              location: { 
                arcId: storylet.arcId, 
                storyletId: storylet.id 
              },
              suggestions: [
                `Create a storylet with ID: ${miniGame.successStoryletId}`,
                'Update the mini-game success storylet reference',
                'Remove the success storylet reference if not needed'
              ]
            });
          }
        }

        // Check if failure storylet exists
        if (miniGame.failureStoryletId) {
          const failureExists = context.allStorylets.some(s => s.id === miniGame.failureStoryletId);
          if (!failureExists) {
            issues.push({
              id: `${this.id}-${storylet.id}-missing-failure`,
              severity: this.severity,
              category: this.category,
              title: 'Missing Failure Storylet',
              description: `Mini-game "${miniGame.name}" references non-existent failure storylet: ${miniGame.failureStoryletId}`,
              location: { 
                arcId: storylet.arcId, 
                storyletId: storylet.id 
              },
              suggestions: [
                `Create a storylet with ID: ${miniGame.failureStoryletId}`,
                'Update the mini-game failure storylet reference',
                'Remove the failure storylet reference if not needed'
              ]
            });
          }
        }

        // Warn if mini-game has no outcome storylets
        if (!miniGame.successStoryletId && !miniGame.failureStoryletId) {
          issues.push({
            id: `${this.id}-${storylet.id}-no-outcomes`,
            severity: 'warning',
            category: this.category,
            title: 'Mini-game Without Outcomes',
            description: `Mini-game "${miniGame.name}" has no success or failure outcome storylets`,
            location: { 
              arcId: storylet.arcId, 
              storyletId: storylet.id 
            },
            suggestions: [
              'Add success and failure storylets to the mini-game',
              'Configure outcome storylets in the mini-game settings',
              'Consider if this mini-game is complete'
            ]
          });
        }
      }
    }

    return issues;
  }
};

/**
 * Rule: Clue-minigame connections should be valid
 */
export const ClueMinigameConnectionRule: ValidationRule = {
  id: 'clue-minigame-connection',
  name: 'Clue Mini-game Connections',
  description: 'Clues with mini-games should reference valid mini-games',
  category: 'references',
  severity: 'error',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet) {
      return issues;
    }

    const storylet = context.storylet;

    // Check clue references in storylet
    if (storylet.clueIds && storylet.clueIds.length > 0) {
      const { db } = await import('../db/dexie');
      
      for (const clueId of storylet.clueIds) {
        const clue = await db.clues.get(clueId);
        if (!clue) {
          issues.push({
            id: `${this.id}-${storylet.id}-missing-clue`,
            severity: this.severity,
            category: this.category,
            title: 'Missing Clue',
            description: `Storylet references non-existent clue: ${clueId}`,
            location: { 
              arcId: storylet.arcId, 
              storyletId: storylet.id,
              clueId 
            },
            suggestions: [
              `Create a clue with ID: ${clueId}`,
              'Remove the clue reference if not needed',
              'Fix the clue ID reference'
            ]
          });
        } else if (clue.miniGameRef) {
          // Check if clue's minigame exists
          const miniGame = await db.minigames.get(clue.miniGameRef);
          if (!miniGame) {
            issues.push({
              id: `${this.id}-${storylet.id}-clue-missing-minigame`,
              severity: this.severity,
              category: this.category,
              title: 'Clue Missing Mini-game',
              description: `Clue "${clue.title}" references non-existent mini-game: ${clue.miniGameRef}`,
              location: { 
                arcId: storylet.arcId, 
                storyletId: storylet.id,
                clueId 
              },
              suggestions: [
                `Create a mini-game with ID: ${clue.miniGameRef}`,
                'Remove the mini-game reference from the clue',
                'Fix the mini-game reference ID in the clue'
              ]
            });
          }
        }
      }
    }

    // Check clue choices
    for (const choice of storylet.choices) {
      if (choice.kind === 'Clue' && choice.clueId) {
        const { db } = await import('../db/dexie');
        const clue = await db.clues.get(choice.clueId);
        if (!clue) {
          issues.push({
            id: `${this.id}-${storylet.id}-${choice.id}-missing-clue`,
            severity: this.severity,
            category: this.category,
            title: 'Choice Missing Clue',
            description: `Choice "${choice.text}" references non-existent clue: ${choice.clueId}`,
            location: { 
              arcId: storylet.arcId, 
              storyletId: storylet.id,
              choiceId: choice.id 
            },
            suggestions: [
              `Create a clue with ID: ${choice.clueId}`,
              'Remove the clue reference from the choice',
              'Fix the clue ID reference in the choice'
            ]
          });
        }
      }
    }

    return issues;
  }
};

/**
 * Rule: Orphaned minigame outcome storylets
 */
export const OrphanedMinigameOutcomeRule: ValidationRule = {
  id: 'orphaned-minigame-outcome',
  name: 'Orphaned Mini-game Outcomes',
  description: 'Success/failure storylets should be connected to mini-games',
  category: 'structure',
  severity: 'warning',
  enabled: true,

  async validate(context: ValidationContext): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];
    
    if (!context.storylet || !context.allStorylets) {
      return issues;
    }

    const storylet = context.storylet;

    // Check if this storylet appears to be a minigame outcome based on naming
    const isLikelyOutcome = storylet.title.toLowerCase().includes('success') || 
                           storylet.title.toLowerCase().includes('failure') ||
                           storylet.title.includes('—') || 
                           storylet.title.includes('–');

    if (isLikelyOutcome) {
      const { db } = await import('../db/dexie');
      const allMinigames = await db.minigames.toArray();
      
      const isReferencedByMinigame = allMinigames.some(mg => 
        mg.successStoryletId === storylet.id || mg.failureStoryletId === storylet.id
      );

      if (!isReferencedByMinigame) {
        issues.push({
          id: `${this.id}-${storylet.id}`,
          severity: this.severity,
          category: this.category,
          title: 'Possible Orphaned Outcome',
          description: `Storylet "${storylet.title}" appears to be a mini-game outcome but is not referenced by any mini-game`,
          location: { 
            arcId: storylet.arcId, 
            storyletId: storylet.id 
          },
          suggestions: [
            'Connect this storylet to a mini-game as success or failure outcome',
            'Rename the storylet if it is not a mini-game outcome',
            'Create a mini-game that references this storylet'
          ]
        });
      }
    }

    return issues;
  }
};

/**
 * All default validation rules
 */
export const defaultValidationRules: ValidationRule[] = [
  ArcEntryPointRule,
  StoryletOrphanRule,
  StoryletDeadEndRule,
  ChoiceTargetExistsRule,
  ConditionSyntaxRule,
  ContentQualityRule,
  AccessibilityRule,
  PerformanceRule,
  MiniGameIntegrityRule,
  ClueMinigameConnectionRule,
  OrphanedMinigameOutcomeRule
];