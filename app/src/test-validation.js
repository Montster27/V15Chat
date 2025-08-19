// Quick validation system test
// To be run in browser console

async function testValidationSystem() {
  console.log('🔍 Testing Validation System...\n');
  
  try {
    // Test 1: Import ValidationEngine
    const { ValidationEngine } = await import('./runtime/ValidationEngine.js');
    const validationEngine = new ValidationEngine();
    console.log('✅ ValidationEngine imported and created');
    
    // Test 2: Wait for rules to load
    await new Promise(resolve => setTimeout(resolve, 500));
    const rules = validationEngine.getRules();
    console.log(`✅ ${rules.length} validation rules loaded`);
    
    // Test 3: List all rules
    console.log('\n📋 Available validation rules:');
    rules.forEach(rule => {
      console.log(`   - ${rule.name} (${rule.category}/${rule.severity}) - ${rule.enabled ? 'enabled' : 'disabled'}`);
    });
    
    // Test 4: Test project validation
    console.log('\n🔍 Running project validation...');
    const report = await validationEngine.validateProject();
    console.log(`✅ Validation completed with ${report.results.length} results`);
    console.log(`✅ Summary: ${report.summary.totalIssues} issues, score ${report.summary.overallScore}`);
    
    console.log('\n🎉 Validation system test completed successfully!');
    
  } catch (error) {
    console.error('❌ Validation system test failed:', error);
  }
}

// Make function available globally
globalThis.testValidationSystem = testValidationSystem;

console.log('📋 Validation test loaded. Run: testValidationSystem()');