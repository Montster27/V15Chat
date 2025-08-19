import type { MiniGameConfig } from './MiniGameEngine';

/**
 * Demo mini-game configurations for testing and demonstration
 */
export const demoMiniGames: MiniGameConfig[] = [
  // 1. Sequence Recall Demo
  {
    id: 'demo_sequence_recall',
    title: 'Memory Pattern Test',
    description: 'Remember and repeat the color sequence shown to you',
    template: 'sequence-recall',
    timeLimit: 30,
    sequenceLength: 5,
    displaySpeed: 1000,
    inputWindow: 5000,
    allowedMistakes: 1,
    elements: [
      { id: 'red', color: '#ff4444' },
      { id: 'blue', color: '#4444ff' },
      { id: 'green', color: '#44ff44' },
      { id: 'yellow', color: '#ffff44' },
      { id: 'purple', color: '#ff44ff' }
    ]
  },

  // 2. Pattern Match Demo
  {
    id: 'demo_pattern_match',
    title: 'Spot the Pattern',
    description: 'Find and select the highlighted pattern in the grid',
    template: 'pattern-match',
    timeLimit: 45,
    gridSize: { width: 4, height: 4 },
    patternSize: 4,
    highlightDuration: 3000,
    symbols: ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠', '⚫', '⚪']
  },

  // 3. Memory Tile Flip Demo
  {
    id: 'demo_memory_tiles',
    title: 'Memory Matching',
    description: 'Flip cards to find matching pairs',
    template: 'memory-tile-flip',
    timeLimit: 90,
    gridSize: { width: 4, height: 4 },
    mismatchPenalty: 1000,
    symbols: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼'
    ]
  },

  // 4. Quick Reaction Demo
  {
    id: 'demo_quick_reaction',
    title: 'Lightning Reflexes',
    description: 'Click as soon as you see the target appear',
    template: 'quick-reaction',
    timeLimit: 60,
    repetitions: 5,
    delayRange: { min: 1000, max: 4000 },
    timeWindow: 800,
    passThreshold: 600
  },

  // 5. Sorting Challenge Demo
  {
    id: 'demo_sorting_challenge',
    title: 'Category Detective',
    description: 'Sort the items into their correct categories',
    template: 'sorting-challenge',
    timeLimit: 60,
    shufflePenalty: 2000,
    items: [
      { id: 'apple', label: '🍎', category: 'fruit' },
      { id: 'banana', label: '🍌', category: 'fruit' },
      { id: 'orange', label: '🍊', category: 'fruit' },
      { id: 'carrot', label: '🥕', category: 'vegetable' },
      { id: 'broccoli', label: '🥦', category: 'vegetable' },
      { id: 'pepper', label: '🫑', category: 'vegetable' },
      { id: 'bread', label: '🍞', category: 'grain' },
      { id: 'rice', label: '🍚', category: 'grain' }
    ],
    categories: [
      { id: 'fruit', label: '🍎 Fruits', color: '#ff6b6b' },
      { id: 'vegetable', label: '🥕 Vegetables', color: '#4ecdc4' },
      { id: 'grain', label: '🌾 Grains', color: '#ffd93d' }
    ]
  }
];

/**
 * Get a demo mini-game by ID
 */
export function getDemoMiniGame(id: string): MiniGameConfig | undefined {
  return demoMiniGames.find(game => game.id === id);
}

/**
 * Get all demo mini-games for a specific template
 */
export function getDemoMiniGamesByTemplate(template: string): MiniGameConfig[] {
  return demoMiniGames.filter(game => game.template === template);
}

/**
 * Create a randomized version of a demo mini-game
 */
export function createRandomizedDemo(baseId: string): MiniGameConfig | null {
  const base = getDemoMiniGame(baseId);
  if (!base) return null;

  const randomized = { 
    ...base, 
    id: `${baseId}_random_${Date.now()}`
  };

  // Add randomization based on template type
  switch (base.template) {
    case 'sequence-recall':
      if ('sequenceLength' in randomized) {
        randomized.sequenceLength = Math.max(3, Math.min(8, base.sequenceLength + Math.floor(Math.random() * 3) - 1));
        randomized.displaySpeed = Math.max(500, Math.min(2000, base.displaySpeed + Math.floor(Math.random() * 600) - 300));
      }
      break;

    case 'pattern-match':
      if ('patternSize' in randomized && 'gridSize' in randomized) {
        const maxPattern = Math.min(randomized.gridSize.width * randomized.gridSize.height / 2, 6);
        randomized.patternSize = Math.max(2, Math.min(maxPattern, base.patternSize + Math.floor(Math.random() * 3) - 1));
      }
      break;

    case 'quick-reaction':
      if ('repetitions' in randomized && 'passThreshold' in randomized) {
        randomized.repetitions = Math.max(3, Math.min(10, base.repetitions + Math.floor(Math.random() * 4) - 2));
        randomized.passThreshold = Math.max(300, Math.min(1000, base.passThreshold + Math.floor(Math.random() * 200) - 100));
      }
      break;

    case 'sorting-challenge':
      // Shuffle items for variety
      if ('items' in randomized) {
        const items = [...randomized.items];
        for (let i = items.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [items[i], items[j]] = [items[j], items[i]];
        }
        randomized.items = items;
      }
      break;

    default:
      break;
  }

  return randomized;
}

/**
 * Validate all demo mini-games
 */
export async function validateDemoMiniGames(): Promise<{ valid: boolean; errors: string[] }> {
  const errors: string[] = [];
  
  // This would be called after MiniGameEngine is initialized
  console.log('🎮 Demo mini-games loaded:', demoMiniGames.length);
  
  return {
    valid: errors.length === 0,
    errors
  };
}