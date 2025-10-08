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
  },
  {
    id: 'pattern-memory-challenge',
    name: 'Pattern Memory',
    description: '3x3 grid memory game - increasing difficulty',
    icon: '🔲',
    minigameTemplate: 'pattern-memory',
    defaultParams: {
      gridSize: { width: 3, height: 3 },
      startingSequenceLength: 2,
      maxSequenceLength: 10,
      flashDuration: 500,
      flashDelay: 200
    },
    difficultyPresets: {
      easy: { startingSequenceLength: 2, maxSequenceLength: 6, flashDuration: 800, flashDelay: 300 },
      medium: { startingSequenceLength: 3, maxSequenceLength: 10, flashDuration: 500, flashDelay: 200 },
      hard: { startingSequenceLength: 4, maxSequenceLength: 15, flashDuration: 300, flashDelay: 100 }
    }
  },
  {
    id: 'stroop-challenge',
    name: 'Stroop Test',
    description: 'Click the ink color, not the word!',
    icon: '🎨',
    minigameTemplate: 'stroop-test',
    defaultParams: {
      duration: 30,
      colorWords: ['RED', 'BLUE', 'GREEN', 'YELLOW'],
      colors: ['#ff0000', '#0000ff', '#00ff00', '#ffff00'],
      delayBetweenStimuli: 500
    },
    difficultyPresets: {
      easy: { duration: 45, delayBetweenStimuli: 800 },
      medium: { duration: 30, delayBetweenStimuli: 500 },
      hard: { duration: 20, delayBetweenStimuli: 300 }
    }
  },
  {
    id: 'trail-making-test',
    name: 'Trail Making',
    description: 'Connect targets in order - Mode A (numbers) or B (alternating)',
    icon: '🔗',
    minigameTemplate: 'trail-making',
    defaultParams: {
      mode: 'A',
      targetCount: 10,
      gridSize: { width: 600, height: 400 },
      targetSize: 40,
      penaltyPerError: 2000
    },
    difficultyPresets: {
      easy: { mode: 'A', targetCount: 8, targetSize: 50, penaltyPerError: 1000 },
      medium: { mode: 'A', targetCount: 12, targetSize: 40, penaltyPerError: 2000 },
      hard: { mode: 'B', targetCount: 13, targetSize: 35, penaltyPerError: 3000 }
    }
  },
  {
    id: 'n-back-memory',
    name: 'N-Back Test',
    description: 'Working memory test - match symbols N steps back',
    icon: '🧮',
    minigameTemplate: 'n-back',
    defaultParams: {
      nValue: 2,
      totalTrials: 30,
      stimulusDuration: 500,
      interStimulusInterval: 1500,
      symbols: ['A', 'B', 'C', 'D', 'E'],
      targetPercentage: 30,
      adaptiveDifficulty: false
    },
    difficultyPresets: {
      easy: { nValue: 1, totalTrials: 20, stimulusDuration: 800, interStimulusInterval: 2000 },
      medium: { nValue: 2, totalTrials: 30, stimulusDuration: 500, interStimulusInterval: 1500 },
      hard: { nValue: 3, totalTrials: 40, stimulusDuration: 400, interStimulusInterval: 1000, adaptiveDifficulty: true }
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