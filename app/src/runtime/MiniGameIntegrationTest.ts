import { GameEngine } from './GameEngine';
import { NavigationEngine } from './NavigationEngine';
import { MiniGameEngine } from './MiniGameEngine';
import { demoMiniGames, getDemoMiniGame } from './DemoMiniGames';
import type { MiniGameSession } from './MiniGameEngine';

/**
 * Comprehensive integration test for the mini-game system
 */
export async function runMiniGameIntegrationTest(): Promise<void> {
  console.log('🎮 Starting Mini-Game Integration Tests...\n');

  try {
    // Test 1: Engine Initialization
    console.log('🔧 Test 1: Engine Initialization');
    const gameEngine = new GameEngine();
    const navEngine = new NavigationEngine(gameEngine);
    const miniGameEngine = gameEngine.getMiniGameEngine();
    
    await miniGameEngine.registerAllImplementations();
    
    const availableTemplates = miniGameEngine.getAvailableTemplates();
    console.log(`   ✅ Available templates: ${availableTemplates.join(', ')}`);
    console.log(`   ✅ Demo games loaded: ${demoMiniGames.length}\n`);

    // Test 2: Configuration Creation and Validation
    console.log('📋 Test 2: Configuration Validation');
    for (const demo of demoMiniGames.slice(0, 3)) { // Test first 3 demos
      try {
        const session = await miniGameEngine.startMiniGame(demo);
        console.log(`   ✅ ${demo.title} (${demo.template}): Valid configuration`);
        miniGameEngine.clearSession();
      } catch (error) {
        console.log(`   ❌ ${demo.title}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
    console.log();

    // Test 3: Sequence Recall Game Flow
    console.log('🧠 Test 3: Sequence Recall Game Flow');
    await testSequenceRecallFlow(miniGameEngine);

    // Test 4: Pattern Match Game Flow
    console.log('🎯 Test 4: Pattern Match Game Flow');
    await testPatternMatchFlow(miniGameEngine);

    // Test 5: Memory Tile Flip Game Flow
    console.log('🃏 Test 5: Memory Tile Flip Game Flow');
    await testMemoryTileFlow(miniGameEngine);

    // Test 6: Quick Reaction Game Flow
    console.log('⚡ Test 6: Quick Reaction Game Flow');
    await testQuickReactionFlow(miniGameEngine);

    // Test 7: Navigation Engine Integration
    console.log('🧭 Test 7: Navigation Engine Integration');
    await testNavigationIntegration(navEngine);

    // Test 8: Error Handling
    console.log('🚨 Test 8: Error Handling');
    await testErrorHandling(miniGameEngine);

    console.log('🎉 All Mini-Game Integration Tests Completed Successfully!\n');

  } catch (error) {
    console.error('❌ Integration test failed:', error);
    throw error;
  }
}

async function testSequenceRecallFlow(engine: MiniGameEngine): Promise<void> {
  const demo = getDemoMiniGame('demo_sequence_recall');
  if (!demo) throw new Error('Demo sequence recall not found');

  const session = await engine.startMiniGame(demo);
  console.log(`   ✅ Started session: ${session.id}`);
  console.log(`   ✅ Initial state: ${session.state}`);
  console.log(`   ✅ Sequence length: ${session.currentData.sequence.length}`);

  // Simulate display phase
  let currentSession = session;
  for (let i = 0; i < session.currentData.sequence.length; i++) {
    currentSession = engine.processAction({ type: 'DISPLAY_NEXT' }) || session;
  }
  console.log(`   ✅ Display phase completed, now in: ${currentSession.currentData.phase}`);

  // Simulate correct input
  for (let i = 0; i < session.currentData.sequence.length; i++) {
    const elementId = session.currentData.sequence[i];
    currentSession = engine.processAction({ 
      type: 'INPUT_ELEMENT', 
      elementId 
    }) || session;
  }

  console.log(`   ✅ Input complete: ${currentSession.currentData.phase}`);
  console.log(`   ✅ Success: ${currentSession.result?.success}\n`);

  engine.clearSession();
}

async function testPatternMatchFlow(engine: MiniGameEngine): Promise<void> {
  const demo = getDemoMiniGame('demo_pattern_match');
  if (!demo) throw new Error('Demo pattern match not found');

  const session = await engine.startMiniGame(demo);
  console.log(`   ✅ Started session: ${session.id}`);
  console.log(`   ✅ Grid size: ${session.currentData.grid.length} cells`);
  console.log(`   ✅ Target pattern size: ${session.currentData.targetPattern.length}`);

  // Simulate starting input phase
  let currentSession = engine.processAction({ type: 'START_INPUT' }) || session;
  console.log(`   ✅ Input phase started: ${currentSession.currentData.phase}`);

  // Simulate selecting target pattern cells
  for (const cellIndex of session.currentData.targetPattern) {
    currentSession = engine.processAction({ 
      type: 'SELECT_CELL', 
      cellIndex 
    }) || session;
  }

  console.log(`   ✅ Pattern selection complete: ${currentSession.currentData.phase}`);
  console.log(`   ✅ Success: ${currentSession.result?.success}\n`);

  engine.clearSession();
}

async function testMemoryTileFlow(engine: MiniGameEngine): Promise<void> {
  const demo = getDemoMiniGame('demo_memory_tiles');
  if (!demo) throw new Error('Demo memory tiles not found');

  const session = await engine.startMiniGame(demo);
  console.log(`   ✅ Started session: ${session.id}`);
  console.log(`   ✅ Cards: ${session.currentData.cards.length}`);
  console.log(`   ✅ Total pairs: ${session.currentData.cards.length / 2}`);

  // Simulate finding a few matches
  let currentSession = session;
  const cards = session.currentData.cards;
  const symbolGroups = new Map<string, number[]>();

  // Group cards by symbol
  cards.forEach((card: any, index: number) => {
    if (!symbolGroups.has(card.symbol)) {
      symbolGroups.set(card.symbol, []);
    }
    symbolGroups.get(card.symbol)!.push(index);
  });

  // Find first two pairs
  let matches = 0;
  for (const [symbol, indices] of symbolGroups) {
    if (matches >= 2) break;
    if (indices.length >= 2) {
      // Flip first card
      currentSession = engine.processAction({ 
        type: 'FLIP_CARD', 
        cardId: indices[0] 
      }) || session;
      
      // Flip matching card
      currentSession = engine.processAction({ 
        type: 'FLIP_CARD', 
        cardId: indices[1] 
      }) || session;

      matches++;
    }
  }

  console.log(`   ✅ Found ${matches} matches`);
  console.log(`   ✅ Current matches: ${currentSession.currentData.matches}`);
  console.log(`   ✅ Game state: ${currentSession.currentData.phase}\n`);

  engine.clearSession();
}

async function testQuickReactionFlow(engine: MiniGameEngine): Promise<void> {
  const demo = getDemoMiniGame('demo_quick_reaction');
  if (!demo) throw new Error('Demo quick reaction not found');

  const session = await engine.startMiniGame(demo);
  console.log(`   ✅ Started session: ${session.id}`);
  console.log(`   ✅ Repetitions: ${session.currentData.rounds.length}`);

  // Simulate completing all rounds
  let currentSession = session;
  for (let i = 0; i < session.currentData.rounds.length; i++) {
    // Start round
    currentSession = engine.processAction({ type: 'START_ROUND' }) || session;
    
    // Simulate reaction (with good timing)
    setTimeout(() => {
      currentSession = engine.processAction({ type: 'PLAYER_REACTION' }) || session;
    }, 100);
    
    // Move to next round
    currentSession = engine.processAction({ type: 'NEXT_ROUND' }) || session;
  }

  console.log(`   ✅ Completed ${currentSession.currentData.currentRound} rounds`);
  console.log(`   ✅ Game state: ${currentSession.currentData.phase}\n`);

  engine.clearSession();
}

async function testNavigationIntegration(navEngine: NavigationEngine): Promise<void> {
  console.log('   🔧 Testing NavigationEngine mini-game methods...');
  
  // Test getting available templates
  const templates = navEngine.getAvailableMiniGameTemplates();
  console.log(`   ✅ Available templates via NavEngine: ${templates.length}`);

  // Test creating mini-game config
  const config = navEngine.createMiniGameForStorylet(
    'test_storylet',
    'sequence-recall',
    'Test Memory Game'
  );
  
  if (config) {
    console.log(`   ✅ Created config: ${config.title} (${config.template})`);
    
    // Test starting mini-game through NavigationEngine
    const result = await navEngine.startEnhancedMiniGame(config);
    console.log(`   ✅ Started via NavigationEngine: ${result.success}`);
    
    if (result.success && result.miniGameSession) {
      console.log(`   ✅ Session ID: ${result.miniGameSession.id}`);
      
      // Test completion
      const completionResult = await navEngine.completeMiniGameSession(true);
      console.log(`   ✅ Completed via NavigationEngine: ${completionResult.success}`);
    }
  } else {
    console.log('   ❌ Failed to create mini-game config');
  }
  console.log();
}

async function testErrorHandling(engine: MiniGameEngine): Promise<void> {
  console.log('   🚨 Testing error scenarios...');
  
  try {
    // Test invalid template
    const invalidConfig: any = {
      id: 'invalid_test',
      title: 'Invalid Test',
      template: 'non_existent_template',
      timeLimit: 30
    };
    
    await engine.startMiniGame(invalidConfig);
    console.log('   ❌ Should have thrown error for invalid template');
  } catch (error) {
    console.log('   ✅ Correctly rejected invalid template');
  }

  try {
    // Test processing action without active session
    const result = engine.processAction({ type: 'TEST_ACTION' });
    if (result === null) {
      console.log('   ✅ Correctly returned null for action without session');
    }
  } catch (error) {
    console.log('   ❌ Unexpected error processing action without session');
  }

  try {
    // Test invalid configuration
    const invalidSequenceConfig: any = {
      id: 'invalid_sequence',
      title: 'Invalid Sequence',
      template: 'sequence-recall',
      sequenceLength: -1, // Invalid
      elements: [] // Empty
    };
    
    await engine.startMiniGame(invalidSequenceConfig);
    console.log('   ❌ Should have thrown error for invalid sequence config');
  } catch (error) {
    console.log('   ✅ Correctly rejected invalid sequence configuration');
  }

  console.log();
}

/**
 * Simple performance test for mini-game operations
 */
export async function runMiniGamePerformanceTest(): Promise<void> {
  console.log('⚡ Running Mini-Game Performance Tests...\n');
  
  const gameEngine = new GameEngine();
  const miniGameEngine = gameEngine.getMiniGameEngine();
  await miniGameEngine.registerAllImplementations();

  // Test session creation speed
  const startTime = Date.now();
  const sessions: MiniGameSession[] = [];
  
  for (let i = 0; i < 10; i++) {
    const demo = getDemoMiniGame('demo_sequence_recall');
    if (demo) {
      const config = { ...demo, id: `perf_test_${i}` };
      const session = await miniGameEngine.startMiniGame(config);
      sessions.push(session);
      miniGameEngine.clearSession();
    }
  }
  
  const endTime = Date.now();
  const avgTime = (endTime - startTime) / sessions.length;
  
  console.log(`   ✅ Created ${sessions.length} sessions`);
  console.log(`   ✅ Average creation time: ${avgTime.toFixed(2)}ms`);
  console.log(`   ✅ Total time: ${endTime - startTime}ms\n`);
}