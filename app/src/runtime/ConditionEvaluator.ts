import { PlayerStateManager } from './PlayerState';

export type ConditionValue = string | number | boolean;
export type ConditionOperator = '==' | '!=' | '>' | '<' | '>=' | '<=' | 'contains' | 'not_contains';

export interface ParsedCondition {
  variable: string;
  operator: ConditionOperator;
  value: ConditionValue;
}

export interface ConditionGroup {
  operator: 'AND' | 'OR';
  conditions: (ParsedCondition | ConditionGroup)[];
}

export class ConditionEvaluator {
  private playerState: PlayerStateManager;

  constructor(playerState: PlayerStateManager) {
    this.playerState = playerState;
  }

  /**
   * Evaluate a condition string against the current player state
   * Supports formats like:
   * - "stress > 5"
   * - "money >= 100"  
   * - "has_key == true"
   * - "visited_library != false"
   * - "stress > 5 AND money < 50"
   * - "stress > 10 OR money >= 200"
   */
  evaluate(conditionString: string): boolean {
    if (!conditionString || conditionString.trim() === '') {
      return true; // Empty conditions are always true
    }

    try {
      const parsed = this.parseCondition(conditionString.trim());
      return this.evaluateParsed(parsed);
    } catch (error) {
      console.warn('Failed to evaluate condition:', conditionString, error);
      return false; // Fail safe - invalid conditions evaluate to false
    }
  }

  private parseCondition(condition: string): ParsedCondition | ConditionGroup {
    // Handle AND/OR operators
    if (condition.includes(' AND ') || condition.includes(' OR ')) {
      return this.parseConditionGroup(condition);
    }

    // Parse single condition
    const operators = ['>=', '<=', '==', '!=', '>', '<', 'contains', 'not_contains'];
    
    for (const op of operators) {
      if (condition.includes(` ${op} `)) {
        const parts = condition.split(` ${op} `);
        if (parts.length === 2) {
          const variable = parts[0].trim();
          const rawValue = parts[1].trim();
          const value = this.parseValue(rawValue);
          
          return {
            variable,
            operator: op as ConditionOperator,
            value
          };
        }
      }
    }

    throw new Error(`Invalid condition format: ${condition}`);
  }

  private parseConditionGroup(condition: string): ConditionGroup {
    // Find the main operator (AND/OR) by looking for one not inside parentheses
    let depth = 0;
    let mainOpIndex = -1;
    let mainOp: 'AND' | 'OR' | null = null;
    
    for (let i = 0; i < condition.length - 4; i++) {
      if (condition[i] === '(') depth++;
      if (condition[i] === ')') depth--;
      
      if (depth === 0) {
        if (condition.substr(i, 5) === ' AND ') {
          mainOpIndex = i;
          mainOp = 'AND';
          break;
        }
        if (condition.substr(i, 4) === ' OR ') {
          mainOpIndex = i;
          mainOp = 'OR';
          break;
        }
      }
    }

    if (mainOp === null) {
      // No main operator found, might be a single condition in parentheses
      const trimmed = condition.replace(/^\(|\)$/g, '').trim();
      return this.parseCondition(trimmed) as ConditionGroup;
    }

    const left = condition.substring(0, mainOpIndex).trim();
    const right = condition.substring(mainOpIndex + (mainOp === 'AND' ? 5 : 4)).trim();

    return {
      operator: mainOp,
      conditions: [
        this.parseCondition(left),
        this.parseCondition(right)
      ]
    };
  }

  private parseValue(value: string): ConditionValue {
    // Remove quotes if present
    if ((value.startsWith('"') && value.endsWith('"')) || 
        (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1);
    }

    // Parse boolean
    if (value === 'true') return true;
    if (value === 'false') return false;

    // Parse number
    const numValue = Number(value);
    if (!isNaN(numValue)) return numValue;

    // Return as string
    return value;
  }

  private evaluateParsed(parsed: ParsedCondition | ConditionGroup): boolean {
    if ('operator' in parsed && 'conditions' in parsed) {
      // It's a ConditionGroup
      const group = parsed as ConditionGroup;
      if (group.operator === 'AND') {
        return group.conditions.every(c => this.evaluateParsed(c));
      } else {
        return group.conditions.some(c => this.evaluateParsed(c));
      }
    } else {
      // It's a ParsedCondition
      const condition = parsed as ParsedCondition;
      return this.evaluateSimpleCondition(condition);
    }
  }

  private evaluateSimpleCondition(condition: ParsedCondition): boolean {
    const { variable, operator, value } = condition;
    const playerValue = this.getPlayerValue(variable);

    switch (operator) {
      case '==':
        return playerValue === value;
      case '!=':
        return playerValue !== value;
      case '>':
        return typeof playerValue === 'number' && typeof value === 'number' && playerValue > value;
      case '<':
        return typeof playerValue === 'number' && typeof value === 'number' && playerValue < value;
      case '>=':
        return typeof playerValue === 'number' && typeof value === 'number' && playerValue >= value;
      case '<=':
        return typeof playerValue === 'number' && typeof value === 'number' && playerValue <= value;
      case 'contains':
        return typeof playerValue === 'string' && typeof value === 'string' && 
               playerValue.toLowerCase().includes(value.toLowerCase());
      case 'not_contains':
        return typeof playerValue === 'string' && typeof value === 'string' && 
               !playerValue.toLowerCase().includes(value.toLowerCase());
      default:
        throw new Error(`Unknown operator: ${operator}`);
    }
  }

  private getPlayerValue(variable: string): ConditionValue {
    // Handle special variables
    if (variable.startsWith('visited_')) {
      const storyletId = variable.substring(8);
      return this.playerState.hasVisitedStorylet(storyletId);
    }
    
    if (variable.startsWith('completed_')) {
      const arcId = variable.substring(10);
      return this.playerState.hasCompletedArc(arcId);
    }
    
    if (variable.startsWith('has_clue_')) {
      const clueId = variable.substring(9);
      return this.playerState.hasClue(clueId);
    }

    // Get regular variables
    const value = this.playerState.getVariable(variable);
    return value !== undefined ? value : false;
  }

  /**
   * Validate that a condition string is syntactically correct
   */
  validate(conditionString: string): { valid: boolean; error?: string } {
    if (!conditionString || conditionString.trim() === '') {
      return { valid: true };
    }

    try {
      this.parseCondition(conditionString.trim());
      return { valid: true };
    } catch (error) {
      return { 
        valid: false, 
        error: error instanceof Error ? error.message : 'Invalid condition syntax' 
      };
    }
  }

  /**
   * Get all variables referenced in a condition string
   */
  getReferencedVariables(conditionString: string): string[] {
    if (!conditionString || conditionString.trim() === '') {
      return [];
    }

    try {
      const parsed = this.parseCondition(conditionString.trim());
      return this.extractVariables(parsed);
    } catch (error) {
      return [];
    }
  }

  private extractVariables(parsed: ParsedCondition | ConditionGroup): string[] {
    if ('operator' in parsed && 'conditions' in parsed) {
      // It's a ConditionGroup
      const group = parsed as ConditionGroup;
      return group.conditions.flatMap(c => this.extractVariables(c));
    } else {
      // It's a ParsedCondition
      const condition = parsed as ParsedCondition;
      return [condition.variable];
    }
  }
}