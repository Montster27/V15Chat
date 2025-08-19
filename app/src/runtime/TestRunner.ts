import { runMiniGameIntegrationTest, runMiniGamePerformanceTest } from './MiniGameIntegrationTest';
import { validateDemoMiniGames } from './DemoMiniGames';

/**
 * Run all mini-game tests
 */
export async function runAllMiniGameTests(): Promise<void> {
  console.log('🎮 Mini-Game System Test Suite');
  console.log('=====================================\n');

  try {
    // Validate demo configurations
    const validation = await validateDemoMiniGames();
    if (validation.valid) {
      console.log('✅ Demo mini-game configurations validated\n');
    } else {
      console.error('❌ Demo validation failed:', validation.errors);
      return;
    }

    // Run integration tests
    await runMiniGameIntegrationTest();
    
    // Run performance tests
    await runMiniGamePerformanceTest();
    
    console.log('🎉 All tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Test suite failed:', error);
    throw error;
  }
}

// Export for browser console usage
(globalThis as any).runAllMiniGameTests = runAllMiniGameTests;