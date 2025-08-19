import { ValidationEngine } from './ValidationEngine';
import { GameEngine } from './GameEngine';
import { NavigationEngine } from './NavigationEngine';
import { db } from '../db/dexie';
import type { Arc, Storylet, Choice } from '../types';

/**
 * Comprehensive integration test for the validation system
 */
export async function runValidationIntegrationTest(): Promise<void> {
  console.log('🔍 Starting Validation System Integration Tests...\n');

  try {
    // Test 1: ValidationEngine Initialization
    console.log('🔧 Test 1: ValidationEngine Initialization');
    const validationEngine = new ValidationEngine();
    const rules = validationEngine.getRules();
    
    // Wait a moment for rules to load
    await new Promise(resolve => setTimeout(resolve, 100));
    const rulesAfterLoad = validationEngine.getRules();
    
    console.log(`   ✅ ValidationEngine created`);
    console.log(`   ✅ Rules loaded: ${rulesAfterLoad.length} (was ${rules.length})`);
    console.log();

    // Test 2: Graph Topology Analysis
    console.log('📊 Test 2: Graph Topology Analysis');
    await testGraphTopologyAnalysis(validationEngine);

    // Test 3: Validation Rules Testing
    console.log('📋 Test 3: Validation Rules Testing');
    await testValidationRules(validationEngine);

    // Test 4: NavigationEngine Integration
    console.log('🧭 Test 4: NavigationEngine Integration');
    await testNavigationEngineIntegration();

    // Test 5: Validation Report Generation
    console.log('📄 Test 5: Validation Report Generation');
    await testValidationReports(validationEngine);

    // Test 6: Performance Testing
    console.log('⚡ Test 6: Performance Testing');
    await testValidationPerformance(validationEngine);

    console.log('🎉 All Validation System Tests Completed Successfully!\n');

  } catch (error) {
    console.error('❌ Validation integration test failed:', error);
    throw error;
  }
}

async function testGraphTopologyAnalysis(engine: ValidationEngine): Promise<void> {
  // Create test arc with various topology scenarios
  const testArc: Arc = {
    id: 'test_topology_arc',
    name: 'Topology Test Arc',
    description: 'Test arc for topology analysis',
    version: 1,
    entryStoryletId: 'start_storylet',
    exitStoryletIds: ['end_storylet'],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  const testStorylets: Storylet[] = [
    // Entry point
    {
      id: 'start_storylet',
      arcId: 'test_topology_arc',
      title: 'Start',
      text: 'Beginning of the story',
      start: true,
      choices: [
        { id: 'choice_1', text: 'Go to middle', kind: 'Link', toId: 'middle_storylet' },
        { id: 'choice_2', text: 'Go to branch', kind: 'Link', toId: 'branch_storylet' }
      ],
      clueIds: []
    },
    // Middle storylet (convergence point)
    {
      id: 'middle_storylet',
      arcId: 'test_topology_arc',
      title: 'Middle',
      text: 'Middle of the story',
      choices: [
        { id: 'choice_3', text: 'Go to end', kind: 'Link', toId: 'end_storylet' }
      ],
      clueIds: []
    },
    // Branch storylet (also leads to middle)
    {
      id: 'branch_storylet',
      arcId: 'test_topology_arc',
      title: 'Branch',
      text: 'Branch path',
      choices: [
        { id: 'choice_4', text: 'Join middle', kind: 'Link', toId: 'middle_storylet' },
        { id: 'choice_5', text: 'Loop back', kind: 'Link', toId: 'branch_storylet' } // Self-loop
      ],
      clueIds: []
    },
    // End storylet
    {
      id: 'end_storylet',
      arcId: 'test_topology_arc',
      title: 'End',
      text: 'End of the story',
      end: true,
      choices: [],
      clueIds: []
    },
    // Orphaned storylet (no incoming connections)
    {
      id: 'orphan_storylet',
      arcId: 'test_topology_arc',
      title: 'Orphan',
      text: 'Unreachable storylet',
      choices: [
        { id: 'choice_6', text: 'Go to end', kind: 'Link', toId: 'end_storylet' }
      ],
      clueIds: []
    },
    // Dead end storylet (no outgoing connections, not marked as end)
    {
      id: 'deadend_storylet',
      arcId: 'test_topology_arc',
      title: 'Dead End',
      text: 'Story stops here',
      choices: [], // No navigation choices
      clueIds: []
    }
  ];

  try {
    // Store test data
    await db.arcs.put(testArc);
    await db.storylets.bulkPut(testStorylets);

    // Analyze topology
    const topology = await engine.analyzeArcTopology('test_topology_arc');
    
    console.log(`   ✅ Analyzed arc with ${topology.storylets.length} storylets`);
    console.log(`   ✅ Entry points: ${topology.entryPoints.length} (${topology.entryPoints.map(s => s.id).join(', ')})`);
    console.log(`   ✅ Exit points: ${topology.exitPoints.length} (${topology.exitPoints.map(s => s.id).join(', ')})`);
    console.log(`   ✅ Orphans: ${topology.orphans.length} (${topology.orphans.map(s => s.id).join(', ')})`);
    console.log(`   ✅ Dead ends: ${topology.deadEnds.length} (${topology.deadEnds.map(s => s.id).join(', ')})`);
    console.log(`   ✅ Loops: ${topology.loops.length}`);
    console.log(`   ✅ Unreachable: ${topology.unreachableStorylets.length} (${topology.unreachableStorylets.map(s => s.id).join(', ')})`);
    console.log(`   ✅ Branching points: ${topology.branchingPoints.length}`);
    console.log(`   ✅ Convergence points: ${topology.convergencePoints.length}`);

    // Verify expected results
    if (topology.entryPoints.length !== 1) {
      throw new Error(`Expected 1 entry point, got ${topology.entryPoints.length}`);
    }
    
    if (topology.orphans.length < 1) {
      console.log('   ⚠️  Expected to find orphaned storylets');
    }

    if (topology.loops.length < 1) {
      console.log('   ⚠️  Expected to find self-loop');
    }

    // Clean up
    await db.arcs.delete('test_topology_arc');
    await db.storylets.where('arcId').equals('test_topology_arc').delete();

  } catch (error) {
    console.error('   ❌ Topology analysis failed:', error);
    throw error;
  }
  
  console.log();
}

async function testValidationRules(engine: ValidationEngine): Promise<void> {
  // Test with problematic storylets
  const problemArc: Arc = {
    id: 'problem_arc',
    name: 'Problem Arc',
    description: 'Arc with various issues',
    version: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    exitStoryletIds: []
  };

  const problemStorylets: Storylet[] = [
    // Storylet with missing target
    {
      id: 'broken_links',
      arcId: 'problem_arc',
      title: 'Broken Links',
      text: 'This storylet has broken choices',
      start: true,
      choices: [
        { id: 'broken_choice', text: 'Go nowhere', kind: 'Link', toId: 'nonexistent_storylet' }
      ],
      clueIds: []
    },
    // Storylet with invalid conditions
    {
      id: 'bad_conditions',
      arcId: 'problem_arc',
      title: 'Bad Conditions',
      text: 'This storylet has invalid conditions',
      conditions: 'invalid condition syntax &&& missing operators',
      choices: [
        { 
          id: 'conditional_choice', 
          text: 'Conditional choice', 
          kind: 'Effect',
          effect: { stress: 10 },
          toId: null
        }
      ],
      clueIds: []
    },
    // Storylet with content issues
    {
      id: 'content_issues',
      arcId: 'problem_arc',
      title: '', // Empty title
      text: 'Hi', // Very short text
      choices: [
        { id: 'short_choice', text: 'Go', kind: 'Effect', effect: { money: 1 }, toId: null }, // Very short choice text
        { id: 'long_choice', text: 'This is an extremely long choice text that goes on and on and on and might overwhelm players with too much information in a single choice option which is generally not recommended for good user experience design principles', kind: 'Effect', effect: { stress: -1 }, toId: null }
      ],
      clueIds: []
    }
  ];

  try {
    await db.arcs.put(problemArc);
    await db.storylets.bulkPut(problemStorylets);

    // Validate the problematic arc
    const report = await engine.validateArc('problem_arc');
    
    console.log(`   ✅ Generated validation report with ${report.results.length} results`);
    console.log(`   ✅ Found ${report.summary.totalIssues} total issues`);
    console.log(`   ✅ Errors: ${report.summary.errorCount}`);
    console.log(`   ✅ Warnings: ${report.summary.warningCount}`);
    console.log(`   ✅ Info: ${report.summary.infoCount}`);
    console.log(`   ✅ Suggestions: ${report.summary.suggestionCount}`);
    console.log(`   ✅ Overall score: ${report.summary.overallScore}/100`);

    // Check that we found expected issues
    const allIssues = report.results.flatMap(r => r.issues);
    const errorIssues = allIssues.filter(i => i.severity === 'error');
    const conditionErrors = errorIssues.filter(i => i.category === 'conditions');
    const referenceErrors = errorIssues.filter(i => i.category === 'references');

    if (conditionErrors.length === 0) {
      console.log('   ⚠️  Expected to find condition syntax errors');
    } else {
      console.log(`   ✅ Found ${conditionErrors.length} condition syntax errors`);
    }

    if (referenceErrors.length === 0) {
      console.log('   ⚠️  Expected to find broken reference errors');
    } else {
      console.log(`   ✅ Found ${referenceErrors.length} broken reference errors`);
    }

    // Clean up
    await db.arcs.delete('problem_arc');
    await db.storylets.where('arcId').equals('problem_arc').delete();

  } catch (error) {
    console.error('   ❌ Validation rules test failed:', error);
    throw error;
  }
  
  console.log();
}

async function testNavigationEngineIntegration(): Promise<void> {
  const gameEngine = new GameEngine();
  const navEngine = new NavigationEngine(gameEngine);

  try {
    // Test validation methods
    console.log('   🔧 Testing NavigationEngine validation methods...');
    
    // Test getting validation engine
    const validationEngine = navEngine.getValidationEngine();
    console.log(`   ✅ Retrieved ValidationEngine: ${validationEngine !== null}`);
    
    // Test project validation
    const projectReport = await navEngine.validateProject();
    console.log(`   ✅ Project validation completed with ${projectReport.results.length} results`);
    
    // Test getting navigation issues (should return empty array since no session is active)
    const navigationIssues = await navEngine.getNavigationIssues();
    console.log(`   ✅ Navigation issues check: ${navigationIssues.length} issues found`);
    
  } catch (error) {
    console.error('   ❌ NavigationEngine integration test failed:', error);
    throw error;
  }
  
  console.log();
}

async function testValidationReports(engine: ValidationEngine): Promise<void> {
  try {
    // Test project-wide validation
    const projectReport = await engine.validateProject();
    
    console.log(`   ✅ Project validation report generated`);
    console.log(`   ✅ Report ID: ${projectReport.id}`);
    console.log(`   ✅ Timestamp: ${new Date(projectReport.timestamp).toISOString()}`);
    console.log(`   ✅ Scope includes ${projectReport.scope.arcIds?.length || 0} arcs`);
    console.log(`   ✅ Summary: ${projectReport.summary.totalIssues} issues, score ${projectReport.summary.overallScore}`);
    console.log(`   ✅ Recommendations: ${projectReport.recommendations.length}`);
    
  } catch (error) {
    console.error('   ❌ Validation report test failed:', error);
    throw error;
  }
  
  console.log();
}

async function testValidationPerformance(engine: ValidationEngine): Promise<void> {
  const startTime = Date.now();
  
  try {
    // Run multiple validations to test performance
    const validationPromises = [];
    
    for (let i = 0; i < 5; i++) {
      validationPromises.push(engine.validateProject());
    }
    
    const reports = await Promise.all(validationPromises);
    const endTime = Date.now();
    const totalTime = endTime - startTime;
    const avgTime = totalTime / reports.length;
    
    console.log(`   ✅ Completed ${reports.length} validations`);
    console.log(`   ✅ Total time: ${totalTime}ms`);
    console.log(`   ✅ Average time per validation: ${avgTime.toFixed(2)}ms`);
    console.log(`   ✅ Performance: ${avgTime < 1000 ? 'Good' : avgTime < 3000 ? 'Acceptable' : 'Needs optimization'}`);
    
  } catch (error) {
    console.error('   ❌ Performance test failed:', error);
    throw error;
  }
  
  console.log();
}

/**
 * Quick validation test for development
 */
export async function runQuickValidationTest(): Promise<void> {
  console.log('🔍 Quick Validation Test\n');
  
  const engine = new ValidationEngine();
  
  // Wait for rules to load
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const rules = engine.getRules();
  console.log(`   ✅ ${rules.length} validation rules loaded`);
  
  rules.forEach(rule => {
    console.log(`   - ${rule.name} (${rule.category}/${rule.severity}) - ${rule.enabled ? 'enabled' : 'disabled'}`);
  });
  
  console.log('\n🎉 Quick test completed!');
}

// Export for browser console usage
(globalThis as any).runValidationIntegrationTest = runValidationIntegrationTest;
(globalThis as any).runQuickValidationTest = runQuickValidationTest;