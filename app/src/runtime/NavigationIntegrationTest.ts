/**
 * NavigationEngine Integration Test Suite
 * 
 * Tests the complete navigation flow including:
 * - Basic storylet navigation
 * - Choice processing and effects
 * - Path finding and reachability
 * - Breadcrumb tracking
 * - Arc jumping
 * - Condition validation
 * - Error handling
 */

import { NavigationEngine } from './NavigationEngine';
import { GameEngine } from './GameEngine';
import { db } from '../db/dexie';
import type { Arc, Storylet, Choice, Clue, MiniGame } from '../types';

export class NavigationIntegrationTest {
  private gameEngine!: GameEngine;
  private navigationEngine!: NavigationEngine;
  private testArcId!: string;
  private testStoryletIds!: string[];
  private testChoiceIds!: string[];

  constructor() {}

  /**
   * Run complete integration test suite
   */
  async runAllTests(): Promise<void> {
    console.log('🧪 Starting NavigationEngine Integration Tests');
    
    try {
      await this.setupTestData();
      await this.testBasicNavigation();
      await this.testChoiceProcessing();
      await this.testPathFinding();
      await this.testBreadcrumbTracking();
      await this.testArcJumping();
      await this.testConditionValidation();
      await this.testErrorHandling();
      await this.testPerformance();
      
      console.log('✅ All NavigationEngine tests passed!');
      
    } catch (error) {
      console.error('❌ NavigationEngine tests failed:', error);
      throw error;
    } finally {
      await this.cleanupTestData();
    }
  }

  private async setupTestData(): Promise<void> {
    console.log('📦 Setting up navigation test data...');
    
    // Initialize engines
    this.gameEngine = new GameEngine();
    this.navigationEngine = new NavigationEngine(this.gameEngine);
    
    this.testArcId = 'nav_test_arc_' + Date.now();

    // Create test arc
    const arc: Arc = {
      id: this.testArcId,
      name: 'Navigation Test Arc',
      description: 'Arc for navigation testing',
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exitStoryletIds: ['end_storylet']
    };
    await db.arcs.put(arc);

    // Create complex storylet network for testing
    const storylets: Storylet[] = [
      {
        id: 'start_storylet',
        arcId: this.testArcId,
        title: 'Start',
        text: 'The beginning of your journey.',
        start: true,
        choices: [
          {
            id: 'choice_go_forest',
            text: 'Go to the forest',
            kind: 'Link',
            toId: 'forest_storylet'
          },
          {
            id: 'choice_go_town',
            text: 'Go to town',
            kind: 'Link',
            toId: 'town_storylet'
          },
          {
            id: 'choice_rest',
            text: 'Rest here',
            kind: 'Effect',
            toId: null,
            effect: { stress: -5, energy: 10 }
          }
        ],
        clueIds: []
      },
      {
        id: 'forest_storylet',
        arcId: this.testArcId,
        title: 'Dark Forest',
        text: 'You enter a mysterious forest.',
        effects: { stress: 3 },
        choices: [
          {
            id: 'choice_deep_forest',
            text: 'Go deeper',
            kind: 'Link',
            toId: 'deep_forest_storylet'
          },
          {
            id: 'choice_find_clue',
            text: 'Search for clues',
            kind: 'Clue',
            toId: null,
            clueId: 'forest_clue'
          },
          {
            id: 'choice_return_start',
            text: 'Return to start',
            kind: 'Link',
            toId: 'start_storylet'
          }
        ],
        clueIds: []
      },
      {
        id: 'deep_forest_storylet',
        arcId: this.testArcId,
        title: 'Heart of the Forest',
        text: 'Deep in the forest, you find ancient ruins.',
        conditions: 'energy >= 5', // Requires energy to access
        effects: { discovery: 1 },
        choices: [
          {
            id: 'choice_examine_ruins',
            text: 'Examine the ruins',
            kind: 'Create',
            toId: 'ruins_storylet' // Will be created dynamically
          },
          {
            id: 'choice_leave_forest',
            text: 'Leave the forest',
            kind: 'Link',
            toId: 'town_storylet'
          }
        ],
        clueIds: []
      },
      {
        id: 'town_storylet',
        arcId: this.testArcId,
        title: 'Bustling Town',
        text: 'A busy market town with many opportunities.',
        choices: [
          {
            id: 'choice_visit_inn',
            text: 'Visit the inn',
            kind: 'Link',
            toId: 'inn_storylet'
          },
          {
            id: 'choice_buy_supplies',
            text: 'Buy supplies',
            kind: 'Effect',
            toId: null,
            effect: { money: -20, supplies: 1 }
          },
          {
            id: 'choice_to_castle',
            text: 'Go to castle',
            kind: 'ArcJump',
            toId: null,
            targetArcId: 'castle_arc' // Will create this arc
          }
        ],
        clueIds: []
      },
      {
        id: 'inn_storylet',
        arcId: this.testArcId,
        title: 'The Prancing Pony Inn',
        text: 'A cozy inn where travelers gather.',
        conditions: 'money >= 10', // Need money to enter
        choices: [
          {
            id: 'choice_buy_room',
            text: 'Buy a room for the night',
            kind: 'Effect',
            toId: null,
            effect: { money: -10, stress: -10, energy: 20 }
          },
          {
            id: 'choice_gather_info',
            text: 'Gather information',
            kind: 'Clue',
            toId: null,
            clueId: 'inn_rumors'
          },
          {
            id: 'choice_leave_inn',
            text: 'Leave the inn',
            kind: 'Link',
            toId: 'town_storylet'
          }
        ],
        clueIds: []
      },
      {
        id: 'ruins_storylet',
        arcId: this.testArcId,
        title: 'Ancient Ruins',
        text: 'You examine the mysterious ruins.',
        miniGameRef: 'ruins_puzzle',
        choices: [
          {
            id: 'choice_end_journey',
            text: 'End your journey',
            kind: 'Link',
            toId: 'end_storylet'
          }
        ],
        clueIds: ['ruins_clue']
      },
      {
        id: 'end_storylet',
        arcId: this.testArcId,
        title: 'Journey\'s End',
        text: 'Your adventure comes to an end.',
        end: true,
        choices: [],
        clueIds: []
      }
    ];

    this.testStoryletIds = storylets.map(s => s.id);
    this.testChoiceIds = storylets.flatMap(s => s.choices.map(c => c.id));

    for (const storylet of storylets) {
      await db.storylets.put(storylet);
    }

    // Create target arc for arc jumping
    const castleArc: Arc = {
      id: 'castle_arc',
      name: 'Castle Arc',
      description: 'Target arc for testing arc jumps',
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exitStoryletIds: []
    };
    await db.arcs.put(castleArc);

    const castleStorylet: Storylet = {
      id: 'castle_entrance',
      arcId: 'castle_arc',
      title: 'Castle Entrance',
      text: 'You arrive at the castle gates.',
      start: true,
      choices: [],
      clueIds: []
    };
    await db.storylets.put(castleStorylet);

    // Create test clues
    const clues: Clue[] = [
      {
        id: 'forest_clue',
        title: 'Mysterious Tracks',
        writeup: 'Strange animal tracks leading deeper into the forest.'
      },
      {
        id: 'inn_rumors',
        title: 'Tavern Gossip',
        writeup: 'Local rumors about treasure hidden in ancient ruins.'
      },
      {
        id: 'ruins_clue',
        title: 'Ancient Inscription',
        writeup: 'Cryptic writing on the ruins that hints at a great secret.'
      }
    ];

    for (const clue of clues) {
      await db.clues.put(clue);
    }

    // Create test mini-game
    const miniGame: MiniGame = {
      id: 'ruins_puzzle',
      name: 'Ruins Puzzle',
      template: 'pattern-match',
      params: { difficulty: 2 },
      successStoryletId: 'end_storylet',
      failureStoryletId: 'deep_forest_storylet'
    };
    await db.minigames.put(miniGame);

    console.log('✓ Test data created');
  }

  private async testBasicNavigation(): Promise<void> {
    console.log('🧭 Testing basic navigation...');

    // Start session
    await this.gameEngine.startSession(this.testArcId);
    
    // Test direct navigation to forest
    const forestResult = await this.navigationEngine.navigateToStorylet('forest_storylet');
    
    if (!forestResult.success) {
      throw new Error(`Failed to navigate to forest: ${forestResult.error}`);
    }

    console.log('✓ Direct navigation successful');
    console.log(`✓ Navigated from ${forestResult.fromStorylet?.title} to ${forestResult.toStorylet?.title}`);

    // Verify effects were applied
    const playerState = this.gameEngine.getPlayerState();
    const stress = playerState.getVariable('stress');
    if (stress !== 3) {
      throw new Error(`Expected stress 3, got ${stress}`);
    }

    console.log('✓ Storylet effects applied correctly');

    // Test storylet with conditions - should fail without energy
    const deepForestResult = await this.navigationEngine.navigateToStorylet('deep_forest_storylet');
    if (deepForestResult.success) {
      throw new Error('Deep forest should be blocked by conditions');
    }

    console.log('✓ Condition blocking works correctly');
    console.log(`✓ Blocked by: ${deepForestResult.conditionsBlocked?.[0]}`);

    // Give player energy and try again
    playerState.setVariable('energy', 10);
    const deepForestResult2 = await this.navigationEngine.navigateToStorylet('deep_forest_storylet');
    if (!deepForestResult2.success) {
      throw new Error(`Deep forest navigation failed: ${deepForestResult2.error}`);
    }

    console.log('✓ Condition satisfaction allows navigation');
  }

  private async testChoiceProcessing(): Promise<void> {
    console.log('🎲 Testing choice processing...');

    // Navigate to start for clean state
    await this.navigationEngine.navigateToStorylet('start_storylet');

    // Test Effect choice
    const restChoice: Choice = {
      id: 'choice_rest',
      text: 'Rest here',
      kind: 'Effect',
      toId: null,
      effect: { stress: -5, energy: 10 }
    };

    const restResult = await this.navigationEngine.makeChoice(restChoice, 'start_storylet');
    if (!restResult.success) {
      throw new Error(`Rest choice failed: ${restResult.error}`);
    }

    console.log('✓ Effect choice processed');
    console.log(`✓ Effects applied: ${JSON.stringify(restResult.effectsApplied)}`);

    // Verify effects
    const playerState = this.gameEngine.getPlayerState();
    if (playerState.getVariable('energy') !== 10) {
      throw new Error(`Expected energy 10, got ${playerState.getVariable('energy')}`);
    }

    // Test Link choice
    const forestChoice: Choice = {
      id: 'choice_go_forest',
      text: 'Go to the forest',
      kind: 'Link',
      toId: 'forest_storylet'
    };

    const forestResult = await this.navigationEngine.makeChoice(forestChoice, 'start_storylet');
    if (!forestResult.success) {
      throw new Error(`Forest choice failed: ${forestResult.error}`);
    }

    console.log('✓ Link choice processed');
    console.log(`✓ Navigated to: ${forestResult.toStorylet?.title}`);

    // Test Clue choice
    const clueChoice: Choice = {
      id: 'choice_find_clue',
      text: 'Search for clues',
      kind: 'Clue',
      toId: null,
      clueId: 'forest_clue'
    };

    const clueResult = await this.navigationEngine.makeChoice(clueChoice, 'forest_storylet');
    if (!clueResult.success) {
      throw new Error(`Clue choice failed: ${clueResult.error}`);
    }

    console.log('✓ Clue choice processed');
    console.log(`✓ Clues granted: ${clueResult.cluesGranted?.join(', ')}`);

    // Verify clue was acquired
    if (!playerState.hasClue('forest_clue')) {
      throw new Error('Forest clue was not acquired');
    }
  }

  private async testPathFinding(): Promise<void> {
    console.log('🗺️ Testing path finding...');

    // Test path from start to end
    const path = await this.navigationEngine.findPath('start_storylet', 'end_storylet', 10);
    
    if (!path) {
      throw new Error('No path found from start to end');
    }

    console.log('✓ Path finding successful');
    console.log(`✓ Path length: ${path.totalDistance}`);
    console.log(`✓ Path: ${path.storylets.map(s => s.title).join(' → ')}`);
    console.log(`✓ Conditions required: ${path.conditionsRequired.join(', ')}`);

    // Test impossible path
    const impossiblePath = await this.navigationEngine.findPath('end_storylet', 'start_storylet');
    if (impossiblePath) {
      throw new Error('Found impossible path');
    }

    console.log('✓ Impossible path correctly detected');

    // Test reachability
    const canReachEnd = await this.navigationEngine.canReach('end_storylet', 10);
    if (!canReachEnd) {
      throw new Error('End storylet should be reachable');
    }

    console.log('✓ Reachability test passed');

    // Test possible destinations
    await this.navigationEngine.navigateToStorylet('start_storylet');
    const destinations = await this.navigationEngine.getPossibleDestinations();
    
    if (destinations.length === 0) {
      throw new Error('No destinations found from start');
    }

    console.log(`✓ Found ${destinations.length} possible destinations`);
    destinations.forEach(dest => {
      console.log(`  - ${dest.storylet.title} (${dest.accessible ? 'accessible' : 'blocked'})`);
    });
  }

  private async testBreadcrumbTracking(): Promise<void> {
    console.log('🍞 Testing breadcrumb tracking...');

    // Clear existing breadcrumbs
    this.navigationEngine.clearBreadcrumbs();

    // Navigate through several storylets
    await this.navigationEngine.navigateToStorylet('start_storylet');
    await this.navigationEngine.navigateToStorylet('forest_storylet');
    await this.navigationEngine.navigateToStorylet('town_storylet');
    
    const breadcrumbs = this.navigationEngine.getBreadcrumbs();
    if (breadcrumbs.length !== 3) {
      throw new Error(`Expected 3 breadcrumbs, got ${breadcrumbs.length}`);
    }

    console.log('✓ Breadcrumbs recorded correctly');
    breadcrumbs.forEach((crumb, i) => {
      console.log(`  ${i + 1}. ${crumb.storyletTitle}`);
    });

    // Test navigation back
    const backResult = await this.navigationEngine.navigateBack(2);
    if (!backResult.success) {
      throw new Error(`Navigate back failed: ${backResult.error}`);
    }

    console.log('✓ Navigate back successful');
    console.log(`✓ Returned to: ${backResult.toStorylet?.title}`);

    // Verify breadcrumbs were trimmed
    const newBreadcrumbs = this.navigationEngine.getBreadcrumbs();
    if (newBreadcrumbs.length !== 1) {
      throw new Error(`Expected 1 breadcrumb after going back, got ${newBreadcrumbs.length}`);
    }

    // Test navigation stats
    const stats = this.navigationEngine.getNavigationStats();
    console.log('✓ Navigation stats:', {
      totalVisits: stats.totalStoryletVisits,
      uniqueVisits: stats.uniqueStoryletsVisited,
      arcsVisited: stats.arcsVisited
    });
  }

  private async testArcJumping(): Promise<void> {
    console.log('🚀 Testing arc jumping...');

    // Navigate to town where arc jump is available
    await this.navigationEngine.navigateToStorylet('town_storylet');
    
    // Give player money for inn access
    this.gameEngine.getPlayerState().setVariable('money', 100);

    // Test arc jump choice
    const arcJumpChoice: Choice = {
      id: 'choice_to_castle',
      text: 'Go to castle',
      kind: 'ArcJump',
      toId: null,
      targetArcId: 'castle_arc'
    };

    const jumpResult = await this.navigationEngine.makeChoice(arcJumpChoice, 'town_storylet');
    if (!jumpResult.success) {
      throw new Error(`Arc jump failed: ${jumpResult.error}`);
    }

    console.log('✓ Arc jump successful');
    console.log(`✓ Arc changed: ${jumpResult.arcChanged?.fromArcId} → ${jumpResult.arcChanged?.toArcId}`);
    console.log(`✓ Landed at: ${jumpResult.toStorylet?.title}`);

    // Verify we're in the new arc
    const session = this.gameEngine.getCurrentSession();
    if (session?.arcId !== 'castle_arc') {
      throw new Error(`Expected to be in castle_arc, but in ${session?.arcId}`);
    }

    // Verify previous arc was marked as completed
    const playerState = this.gameEngine.getPlayerState();
    if (!playerState.hasCompletedArc(this.testArcId)) {
      throw new Error('Previous arc was not marked as completed');
    }
  }

  private async testConditionValidation(): Promise<void> {
    console.log('🔍 Testing condition validation...');

    // Test storylet with money requirement
    this.gameEngine.getPlayerState().setVariable('money', 5); // Not enough for inn

    const innResult = await this.navigationEngine.navigateToStorylet('inn_storylet');
    if (innResult.success) {
      throw new Error('Inn should be blocked by money condition');
    }

    console.log('✓ Money condition blocking works');

    // Give enough money and try again
    this.gameEngine.getPlayerState().setVariable('money', 15);
    
    const innResult2 = await this.navigationEngine.navigateToStorylet('inn_storylet');
    if (!innResult2.success) {
      throw new Error(`Inn navigation failed: ${innResult2.error}`);
    }

    console.log('✓ Money condition satisfaction works');

    // Test complex condition evaluation
    const evaluator = this.gameEngine.getConditionEvaluator();
    const complexCondition = 'money >= 10 AND energy > 5 AND stress < 20';
    const result = evaluator.evaluate(complexCondition);
    
    console.log(`✓ Complex condition '${complexCondition}': ${result}`);
  }

  private async testErrorHandling(): Promise<void> {
    console.log('❌ Testing error handling...');

    // Test navigation to non-existent storylet
    const badNavResult = await this.navigationEngine.navigateToStorylet('nonexistent_storylet');
    if (badNavResult.success) {
      throw new Error('Navigation to non-existent storylet should fail');
    }

    console.log('✓ Non-existent storylet error handled');

    // Test choice from non-existent storylet
    const badChoice: Choice = {
      id: 'bad_choice',
      text: 'Bad choice',
      kind: 'Link',
      toId: 'anywhere'
    };

    const badChoiceResult = await this.navigationEngine.makeChoice(badChoice, 'nonexistent_storylet');
    if (badChoiceResult.success) {
      throw new Error('Choice from non-existent storylet should fail');
    }

    console.log('✓ Non-existent source storylet error handled');

    // Test invalid choice for storylet
    const invalidChoiceResult = await this.navigationEngine.makeChoice(badChoice, 'start_storylet');
    if (invalidChoiceResult.success) {
      throw new Error('Invalid choice for storylet should fail');
    }

    console.log('✓ Invalid choice error handled');

    // Test navigate back beyond breadcrumbs
    this.navigationEngine.clearBreadcrumbs();
    const backResult = await this.navigationEngine.navigateBack(5);
    if (backResult.success) {
      throw new Error('Navigate back beyond breadcrumbs should fail');
    }

    console.log('✓ Navigate back bounds error handled');
  }

  private async testPerformance(): Promise<void> {
    console.log('⚡ Testing performance...');

    // Test path finding performance
    const start = Date.now();
    for (let i = 0; i < 10; i++) {
      await this.navigationEngine.findPath('start_storylet', 'end_storylet', 15);
    }
    const pathFindingTime = Date.now() - start;
    
    console.log(`✓ 10 path findings completed in ${pathFindingTime}ms (avg: ${pathFindingTime / 10}ms)`);

    // Test navigation performance
    const navStart = Date.now();
    for (let i = 0; i < 20; i++) {
      await this.navigationEngine.navigateToStorylet('start_storylet');
      await this.navigationEngine.navigateToStorylet('forest_storylet');
    }
    const navTime = Date.now() - navStart;

    console.log(`✓ 40 navigations completed in ${navTime}ms (avg: ${navTime / 40}ms)`);

    // Test breadcrumb performance with many entries
    this.navigationEngine.clearBreadcrumbs();
    const breadcrumbStart = Date.now();
    for (let i = 0; i < 100; i++) {
      await this.navigationEngine.navigateToStorylet(i % 2 === 0 ? 'start_storylet' : 'forest_storylet');
    }
    const breadcrumbTime = Date.now() - breadcrumbStart;

    console.log(`✓ 100 breadcrumb navigations in ${breadcrumbTime}ms`);
    console.log(`✓ Breadcrumb count: ${this.navigationEngine.getBreadcrumbs().length} (should be capped at 50)`);
  }

  private async cleanupTestData(): Promise<void> {
    console.log('🧹 Cleaning up test data...');

    try {
      await db.arcs.where('id').equals(this.testArcId).delete();
      await db.arcs.where('id').equals('castle_arc').delete();
      await db.storylets.where('arcId').equals(this.testArcId).delete();
      await db.storylets.where('arcId').equals('castle_arc').delete();
      await db.clues.where('id').anyOf(['forest_clue', 'inn_rumors', 'ruins_clue']).delete();
      await db.minigames.where('id').equals('ruins_puzzle').delete();
      
      console.log('✓ Test data cleaned up');
    } catch (error) {
      console.warn('⚠️ Cleanup warning:', error);
    }
  }
}

// Export convenience function
export async function runNavigationIntegrationTest(): Promise<void> {
  const test = new NavigationIntegrationTest();
  await test.runAllTests();
}

// Make available in browser console
if (typeof window !== 'undefined') {
  (window as any).runNavigationIntegrationTest = runNavigationIntegrationTest;
}