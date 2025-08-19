// GameEngine Integration Demo
import { GameEngine } from './GameEngine';
import { db } from '../db/dexie';
import type { Arc, Storylet, Choice, Clue, MiniGame } from '../types';

export class GameEngineDemo {
  private engine: GameEngine;

  constructor() {
    this.engine = new GameEngine();
  }

  /**
   * Creates demo data and runs through a complete gameplay scenario
   */
  async runDemo(): Promise<void> {
    console.log('🎮 Starting GameEngine Demo');
    
    try {
      // Setup demo data
      await this.setupDemoData();
      
      // Test basic session management
      await this.testSessionManagement();
      
      // Test storylet navigation
      await this.testStoryletNavigation();
      
      // Test condition evaluation
      await this.testConditionEvaluation();
      
      // Test choice handling
      await this.testChoiceHandling();
      
      // Test mini-game integration
      await this.testMiniGameIntegration();
      
      // Test state persistence
      await this.testStatePersistence();
      
      // Test runtime store integration
      await this.testRuntimeStoreIntegration();
      
      console.log('✅ GameEngine Demo completed successfully!');
      
    } catch (error) {
      console.error('❌ Demo failed:', error);
      throw error;
    } finally {
      // Clean up demo data
      await this.cleanupDemoData();
    }
  }

  private async setupDemoData(): Promise<void> {
    console.log('📦 Setting up demo data...');
    
    // Create demo arc
    const arc: Arc = {
      id: 'demo_arc',
      name: 'Demo Adventure',
      description: 'A demonstration arc for GameEngine testing',
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exitStoryletIds: ['demo_end']
    };
    await db.arcs.put(arc);

    // Create demo storylets
    const storylets: Storylet[] = [
      {
        id: 'demo_start',
        arcId: 'demo_arc',
        title: 'The Beginning',
        text: 'You stand at the entrance of a mysterious cave. What do you do?',
        start: true,
        choices: [
          {
            id: 'choice_enter',
            text: 'Enter the cave',
            kind: 'Link',
            toId: 'demo_cave'
          },
          {
            id: 'choice_examine',
            text: 'Examine the entrance',
            kind: 'Effect',
            toId: null,
            effect: { stress: -2, observation: 1 }
          }
        ],
        clueIds: []
      },
      {
        id: 'demo_cave',
        arcId: 'demo_arc',
        title: 'Inside the Cave',
        text: 'The cave is dark and damp. You hear water dripping somewhere.',
        effects: { stress: 5 },
        conditions: 'stress < 50', // Only accessible if not too stressed
        choices: [
          {
            id: 'choice_deeper',
            text: 'Go deeper',
            kind: 'Link',
            toId: 'demo_treasure'
          },
          {
            id: 'choice_clue',
            text: 'Search for clues',
            kind: 'Clue',
            toId: null,
            clueId: 'demo_clue'
          }
        ],
        clueIds: []
      },
      {
        id: 'demo_treasure',
        arcId: 'demo_arc',
        title: 'Treasure Room',
        text: 'You discover a chest filled with gold!',
        effects: { money: 100, stress: -10 },
        conditions: 'observation >= 1 OR stress < 20', // Conditional access
        choices: [
          {
            id: 'choice_take',
            text: 'Take the treasure',
            kind: 'Effect',
            toId: null,
            effect: { money: 200, greed: 1 }
          },
          {
            id: 'choice_leave',
            text: 'Leave and exit',
            kind: 'Link',
            toId: 'demo_end'
          }
        ],
        clueIds: []
      },
      {
        id: 'demo_end',
        arcId: 'demo_arc',
        title: 'The End',
        text: 'Your adventure comes to an end.',
        end: true,
        choices: [],
        clueIds: []
      }
    ];

    for (const storylet of storylets) {
      await db.storylets.put(storylet);
    }

    // Create demo clue
    const clue: Clue = {
      id: 'demo_clue',
      title: 'Ancient Map Fragment',
      writeup: 'A piece of an old treasure map showing the cave system.',
      introduction: 'You find a torn piece of parchment.',
      miniGameRef: 'demo_minigame'
    };
    await db.clues.put(clue);

    // Create demo mini-game
    const miniGame: MiniGame = {
      id: 'demo_minigame',
      name: 'Memory Challenge',
      template: 'sequence-recall',
      params: { length: 3, mistakes: 1 },
      successStoryletId: 'demo_treasure',
      failureStoryletId: 'demo_cave'
    };
    await db.minigames.put(miniGame);

    console.log('✓ Demo data created');
  }

  private async testSessionManagement(): Promise<void> {
    console.log('🎯 Testing session management...');
    
    // Start a new session
    const session = await this.engine.startSession('demo_arc');
    
    console.log(`✓ Session started: ${session.id}`);
    console.log(`✓ Current arc: ${session.arcId}`);
    console.log(`✓ Start storylet: ${session.currentStoryletId}`);
    
    // Verify initial state
    const playerState = this.engine.getPlayerState().getState();
    console.log(`✓ Initial stress: ${playerState.stress}`);
    console.log(`✓ Initial money: ${playerState.money}`);
  }

  private async testStoryletNavigation(): Promise<void> {
    console.log('🧭 Testing storylet navigation...');
    
    // Navigate to cave (should succeed)
    const caveResult = await this.engine.navigateToStorylet('demo_cave');
    console.log(`✓ Navigation to cave: ${caveResult.success ? 'SUCCESS' : 'FAILED'}`);
    
    if (caveResult.success) {
      const playerState = this.engine.getPlayerState().getState();
      console.log(`✓ Stress after entering cave: ${playerState.stress}`);
      console.log(`✓ Visited storylets: ${playerState.visitedStoryletIds.size}`);
    }

    // Try to navigate to treasure (might be blocked by conditions)
    const treasureResult = await this.engine.navigateToStorylet('demo_treasure');
    if (!treasureResult.success) {
      console.log(`✓ Treasure room blocked by: ${treasureResult.blockedBy}`);
    } else {
      console.log(`✓ Treasure room accessible`);
    }
  }

  private async testConditionEvaluation(): Promise<void> {
    console.log('🔍 Testing condition evaluation...');
    
    const evaluator = this.engine.getConditionEvaluator();
    
    // Test simple conditions
    console.log(`✓ 'stress > 0': ${evaluator.evaluate('stress > 0')}`);
    console.log(`✓ 'money >= 100': ${evaluator.evaluate('money >= 100')}`);
    
    // Test complex conditions
    console.log(`✓ 'stress < 50 AND money >= 90': ${evaluator.evaluate('stress < 50 AND money >= 90')}`);
    
    // Test validation
    const validation = evaluator.validate('invalid condition syntax');
    console.log(`✓ Invalid condition detected: ${!validation.valid}`);
    
    // Test variable extraction
    const variables = evaluator.getReferencedVariables('stress > 10 AND money < 50');
    console.log(`✓ Variables found: ${variables.join(', ')}`);
  }

  private async testChoiceHandling(): Promise<void> {
    console.log('🎲 Testing choice handling...');
    
    // Test Effect choice
    const effectChoice: Choice = {
      id: 'choice_examine',
      text: 'Examine the entrance',
      kind: 'Effect',
      toId: null,
      effect: { stress: -2, observation: 1 }
    };
    
    const effectResult = await this.engine.makeChoice(effectChoice, 'demo_start');
    console.log(`✓ Effect choice: ${effectResult.success ? 'SUCCESS' : 'FAILED'}`);
    
    if (effectResult.success && effectResult.effectsApplied) {
      console.log(`✓ Effects applied: ${JSON.stringify(effectResult.effectsApplied)}`);
    }

    // Test Link choice
    const linkChoice: Choice = {
      id: 'choice_enter',
      text: 'Enter the cave',
      kind: 'Link',
      toId: 'demo_cave'
    };
    
    const linkResult = await this.engine.makeChoice(linkChoice, 'demo_start');
    console.log(`✓ Link choice: ${linkResult.success ? 'SUCCESS' : 'FAILED'}`);
    
    if (linkResult.success && linkResult.nextStorylet) {
      console.log(`✓ Navigated to: ${linkResult.nextStorylet.title}`);
    }

    // Test Clue choice
    const clueChoice: Choice = {
      id: 'choice_clue',
      text: 'Search for clues',
      kind: 'Clue',
      toId: null,
      clueId: 'demo_clue'
    };
    
    const clueResult = await this.engine.makeChoice(clueChoice, 'demo_cave');
    console.log(`✓ Clue choice: ${clueResult.success ? 'SUCCESS' : 'FAILED'}`);
    
    if (clueResult.success && clueResult.cluesAcquired) {
      console.log(`✓ Clues acquired: ${clueResult.cluesAcquired.join(', ')}`);
      console.log(`✓ Mini-game triggered: ${clueResult.miniGameTriggered || 'none'}`);
    }
  }

  private async testMiniGameIntegration(): Promise<void> {
    console.log('🎮 Testing mini-game integration...');
    
    // Start mini-game
    const miniGame = await this.engine.startMiniGame('demo_minigame');
    if (miniGame) {
      console.log(`✓ Mini-game started: ${miniGame.name}`);
      console.log(`✓ Template: ${miniGame.template}`);
      console.log(`✓ Parameters: ${JSON.stringify(miniGame.params)}`);
      
      // Simulate successful completion
      const successResult = await this.engine.completeMiniGame('demo_minigame', true, 5000);
      console.log(`✓ Success completion: ${successResult.success ? 'SUCCESS' : 'FAILED'}`);
      
      if (successResult.success && successResult.storylet) {
        console.log(`✓ Success leads to: ${successResult.storylet.title}`);
      }
      
      // Check mini-game result was recorded
      const playerState = this.engine.getPlayerState().getState();
      console.log(`✓ Mini-game results recorded: ${playerState.miniGameResults.length}`);
    }
  }

  private async testStatePersistence(): Promise<void> {
    console.log('💾 Testing state persistence...');
    
    // Export current session
    const exported = this.engine.exportSession();
    if (exported) {
      console.log(`✓ Session exported: ${exported.id}`);
      console.log(`✓ History length: ${exported.history.length}`);
      
      // Create new engine and import
      const newEngine = new GameEngine();
      const imported = await newEngine.importSession(exported);
      console.log(`✓ Session imported: ${imported ? 'SUCCESS' : 'FAILED'}`);
      
      if (imported) {
        const importedSession = newEngine.getCurrentSession();
        console.log(`✓ Imported session matches: ${importedSession?.id === exported.id}`);
      }
    }

    // Test snapshots
    const playerState = this.engine.getPlayerState();
    playerState.createSnapshot('demo_cave', 'test_snapshot');
    
    const snapshots = playerState.getSnapshots();
    console.log(`✓ Snapshots created: ${snapshots.length}`);
    
    // Modify state and restore
    playerState.setVariable('stress', 100);
    const restored = playerState.restoreSnapshot(0);
    console.log(`✓ Snapshot restoration: ${restored ? 'SUCCESS' : 'FAILED'}`);
    
    if (restored) {
      const restoredStress = playerState.getVariable('stress');
      console.log(`✓ Stress after restoration: ${restoredStress}`);
    }
  }

  private async testRuntimeStoreIntegration(): Promise<void> {
    console.log('🔄 Testing runtime store integration...');
    
    // Test sync to runtime store format
    const syncData = this.engine.syncWithRuntimeStore();
    console.log(`✓ Vars synced: ${Object.keys(syncData.vars).length} variables`);
    console.log(`✓ Clues synced: ${syncData.journalClueIds.length} clues`);
    console.log(`✓ Current arc: ${syncData.currentArcId}`);
    console.log(`✓ Current storylet: ${syncData.currentStoryletId}`);
    
    // Test import from runtime store format
    const testVars = { stress: 25, money: 150, newVar: 5 };
    const testClues = ['demo_clue', 'test_clue'];
    
    this.engine.updateFromRuntimeStore(testVars, testClues, 'demo_arc', 'demo_end');
    
    const playerState = this.engine.getPlayerState();
    console.log(`✓ Stress imported: ${playerState.getVariable('stress')} (expected: 25)`);
    console.log(`✓ Money imported: ${playerState.getVariable('money')} (expected: 150)`);
    console.log(`✓ Clues imported: ${playerState.hasClue('demo_clue')} (expected: true)`);
  }

  private async cleanupDemoData(): Promise<void> {
    console.log('🧹 Cleaning up demo data...');
    
    try {
      await db.arcs.where('id').equals('demo_arc').delete();
      await db.storylets.where('arcId').equals('demo_arc').delete();
      await db.clues.where('id').equals('demo_clue').delete();
      await db.minigames.where('id').equals('demo_minigame').delete();
      
      console.log('✓ Demo data cleaned up');
    } catch (error) {
      console.warn('⚠️ Cleanup warning:', error);
    }
  }

  /**
   * Get detailed state information for debugging
   */
  getEngineState(): any {
    const session = this.engine.getCurrentSession();
    const playerState = this.engine.getPlayerState().getState();
    const history = this.engine.getActionHistory();
    const snapshots = this.engine.getPlayerState().getSnapshots();

    return {
      session: session ? {
        id: session.id,
        arcId: session.arcId,
        currentStoryletId: session.currentStoryletId,
        startTime: session.startTime,
        historyLength: session.history.length
      } : null,
      playerState: {
        stress: playerState.stress,
        money: playerState.money,
        flags: playerState.flags,
        counters: playerState.counters,
        visitedStorylets: Array.from(playerState.visitedStoryletIds),
        acquiredClues: Array.from(playerState.acquiredClueIds),
        completedArcs: Array.from(playerState.completedArcIds),
        miniGameResults: playerState.miniGameResults
      },
      historyLength: history.length,
      snapshotsCount: snapshots.length
    };
  }
}

// Export convenience function for browser console testing
export async function runGameEngineDemo(): Promise<void> {
  const demo = new GameEngineDemo();
  await demo.runDemo();
}

// For browser console access
if (typeof window !== 'undefined') {
  (window as any).runGameEngineDemo = runGameEngineDemo;
}