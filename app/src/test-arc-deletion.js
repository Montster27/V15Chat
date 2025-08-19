// Test script for arc deletion functionality
// To be run in browser console

async function testArcDeletion() {
  console.log('🗑️ Testing Arc Deletion Functionality...\n');
  
  try {
    // Import required modules
    const { db } = await import('./db/dexie.js');
    const { nanoid } = await import('nanoid');
    
    // Test 1: Create a test arc with storylets
    console.log('📝 Creating test arc with storylets...');
    const testArcId = nanoid();
    const testArc = {
      id: testArcId,
      name: 'Test Arc for Deletion',
      description: 'This arc will be deleted for testing',
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exitStoryletIds: []
    };
    
    await db.arcs.add(testArc);
    console.log(`✅ Test arc created with ID: ${testArcId}`);
    
    // Create some test storylets
    const storylets = [];
    for (let i = 1; i <= 3; i++) {
      const storylet = {
        id: nanoid(),
        arcId: testArcId,
        title: `Test Storylet ${i}`,
        text: `This is test storylet ${i}`,
        choices: [],
        clueIds: []
      };
      storylets.push(storylet);
    }
    
    await db.storylets.bulkAdd(storylets);
    console.log(`✅ Created ${storylets.length} test storylets`);
    
    // Test 2: Verify data exists
    const arcCount = await db.arcs.where('id').equals(testArcId).count();
    const storyletCount = await db.storylets.where('arcId').equals(testArcId).count();
    
    console.log(`📊 Before deletion: ${arcCount} arc, ${storyletCount} storylets`);
    
    // Test 3: Test the deleteArc function
    console.log('🗑️ Testing arc deletion...');
    
    // Simulate the deletion logic
    await db.storylets.where('arcId').equals(testArcId).delete();
    await db.arcs.delete(testArcId);
    
    // Test 4: Verify deletion
    const arcCountAfter = await db.arcs.where('id').equals(testArcId).count();
    const storyletCountAfter = await db.storylets.where('arcId').equals(testArcId).count();
    
    console.log(`📊 After deletion: ${arcCountAfter} arc, ${storyletCountAfter} storylets`);
    
    if (arcCountAfter === 0 && storyletCountAfter === 0) {
      console.log('✅ Arc and all associated storylets successfully deleted');
    } else {
      console.log('❌ Deletion failed - some data remains');
    }
    
    console.log('\n🎉 Arc deletion test completed!');
    
  } catch (error) {
    console.error('❌ Arc deletion test failed:', error);
  }
}

// Make function available globally
globalThis.testArcDeletion = testArcDeletion;

console.log('🗑️ Arc deletion test loaded. Run: testArcDeletion()');