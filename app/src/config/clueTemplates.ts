export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface ClueTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  minigameTemplate: string;
  defaultParams: Record<string, any>;
  difficultyPresets: Record<DifficultyLevel, Record<string, any>>;
}

export const clueTemplates: ClueTemplate[] = [
  {
    id: 'memory-challenge',
    name: 'Memory Challenge',
    description: 'Test player memory with visual patterns',
    icon: '🧠',
    minigameTemplate: 'memory-tiles',
    defaultParams: {
      gridSize: 4,
      timeLimit: 30
    },
    difficultyPresets: {
      easy: { pairs: 4, timeLimit: 45, showTime: 3 },
      medium: { pairs: 6, timeLimit: 30, showTime: 2 },
      hard: { pairs: 8, timeLimit: 20, showTime: 1 }
    }
  },
  {
    id: 'quick-puzzle',
    name: 'Quick Puzzle',
    description: 'Pattern matching or sequence puzzle',
    icon: '🧩',
    minigameTemplate: 'pattern-match',
    defaultParams: {
      rounds: 3,
      timePerRound: 10
    },
    difficultyPresets: {
      easy: { patterns: 3, complexity: 'simple', timePerRound: 15 },
      medium: { patterns: 5, complexity: 'moderate', timePerRound: 10 },
      hard: { patterns: 7, complexity: 'complex', timePerRound: 7 }
    }
  },
  {
    id: 'observation-test',
    name: 'Observation Test',
    description: 'Spot differences or recall sequences',
    icon: '👁️',
    minigameTemplate: 'sequence-recall',
    defaultParams: {
      length: 4,
      mistakes: 2,
      speed: 1000
    },
    difficultyPresets: {
      easy: { length: 3, mistakes: 2, speed: 1500 },
      medium: { length: 5, mistakes: 1, speed: 1000 },
      hard: { length: 7, mistakes: 0, speed: 750 }
    }
  },
  {
    id: 'reaction-challenge',
    name: 'Reaction Challenge',
    description: 'Test quick reflexes and timing',
    icon: '⚡',
    minigameTemplate: 'quick-reaction',
    defaultParams: {
      rounds: 5,
      targetTime: 500
    },
    difficultyPresets: {
      easy: { rounds: 3, targetTime: 750, tolerance: 200 },
      medium: { rounds: 5, targetTime: 500, tolerance: 150 },
      hard: { rounds: 7, targetTime: 350, tolerance: 100 }
    }
  },
  {
    id: 'logic-puzzle',
    name: 'Logic Puzzle',
    description: 'Solve logical problems or codes',
    icon: '🔐',
    minigameTemplate: 'logic-cracker',
    defaultParams: {
      complexity: 'medium',
      hints: 2
    },
    difficultyPresets: {
      easy: { digits: 3, attempts: 5, hints: 3 },
      medium: { digits: 4, attempts: 4, hints: 2 },
      hard: { digits: 5, attempts: 3, hints: 1 }
    }
  }
];

export function getTemplateById(id: string): ClueTemplate | undefined {
  return clueTemplates.find(t => t.id === id);
}

export function getParamsForDifficulty(
  templateId: string, 
  difficulty: DifficultyLevel
): Record<string, any> {
  const template = getTemplateById(templateId);
  if (!template) return {};
  
  return {
    ...template.defaultParams,
    ...template.difficultyPresets[difficulty]
  };
}