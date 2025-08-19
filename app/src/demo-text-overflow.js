// Demo script for text overflow improvements
// To be run in browser console after the app loads

async function demoTextOverflow() {
  console.log('📝 Text Overflow Demo - Creating test storylets...\n');
  
  try {
    // Import required modules
    const { db } = await import('./db/dexie.js');
    const { nanoid } = await import('nanoid');
    
    // Create a demo arc
    const demoArcId = nanoid();
    const demoArc = {
      id: demoArcId,
      name: 'Text Overflow Demo',
      description: 'Demonstrates text wrapping and ellipsis functionality',
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exitStoryletIds: []
    };
    
    await db.arcs.add(demoArc);
    console.log('✅ Created demo arc');
    
    // Test storylets with different text lengths and scenarios
    const testStorylets = [
      {
        id: nanoid(),
        arcId: demoArcId,
        title: 'Short Title',
        text: 'Short text content.',
        choices: [],
        clueIds: [],
        x: 50,
        y: 50,
        start: true
      },
      {
        id: nanoid(),
        arcId: demoArcId,
        title: 'Medium Length Title Here',
        text: 'This is a medium-length text that should wrap to multiple lines but fit within the storylet box nicely.',
        choices: [],
        clueIds: [],
        x: 300,
        y: 50
      },
      {
        id: nanoid(),
        arcId: demoArcId,
        title: 'Very Long Title That Should Probably Wrap Or Get Truncated With Ellipsis',
        text: 'This is a very long text content that will definitely need to wrap to multiple lines and should demonstrate the ellipsis functionality when the text exceeds the available height in the storylet node container.',
        choices: [],
        clueIds: [],
        x: 550,
        y: 50
      },
      {
        id: nanoid(),
        arcId: demoArcId,
        title: 'With Clues',
        text: 'This storylet has clues attached, so it should have less space for text content and demonstrate text truncation with the clue indicator at the bottom.',
        choices: [],
        clueIds: ['demo-clue-1', 'demo-clue-2'],
        x: 50,
        y: 200
      },
      {
        id: nanoid(),
        arcId: demoArcId,
        title: 'SupercalifragilisticexpialidociousTitle',
        text: 'Antidisestablishmentarianism pseudopseudohypoparathyroidism floccinaucinihilipilification',
        choices: [],
        clueIds: [],
        x: 300,
        y: 200
      },
      {
        id: nanoid(),
        arcId: demoArcId,
        title: 'Empty Content',
        text: '',
        choices: [],
        clueIds: [],
        x: 550,
        y: 200,
        end: true
      }
    ];
    
    await db.storylets.bulkAdd(testStorylets);
    console.log(`✅ Created ${testStorylets.length} test storylets with various text scenarios`);
    
    console.log('\n📋 Test Scenarios Created:');
    console.log('1. Short title and text - should fit normally');
    console.log('2. Medium-length content - should wrap appropriately');
    console.log('3. Very long title and text - should truncate with ellipsis');
    console.log('4. Text with clues - reduced space, should handle accordingly');
    console.log('5. Very long words - should handle word breaking');
    console.log('6. Empty content - should handle gracefully');
    
    console.log('\n🎯 What to Look For:');
    console.log('• Text wraps to multiple lines within storylet bounds');
    console.log('• Long text shows ellipsis (...) when truncated');
    console.log('• No text overflows outside storylet boxes');
    console.log('• Titles are properly constrained to one line');
    console.log('• Clue indicators don\'t interfere with text layout');
    
    console.log('\n✨ Demo storylets created! Switch to the "Text Overflow Demo" arc to see them.');
    
  } catch (error) {
    console.error('❌ Demo creation failed:', error);
  }
}

// Cleanup function
async function cleanupTextOverflowDemo() {
  try {
    const { db } = await import('./db/dexie.js');
    
    // Find and delete demo arc and its storylets
    const demoArc = await db.arcs.where('name').equals('Text Overflow Demo').first();
    if (demoArc) {
      await db.storylets.where('arcId').equals(demoArc.id).delete();
      await db.arcs.delete(demoArc.id);
      console.log('🧹 Text overflow demo cleaned up');
    } else {
      console.log('ℹ️ No demo to clean up');
    }
  } catch (error) {
    console.error('❌ Cleanup failed:', error);
  }
}

// Make functions available globally
globalThis.demoTextOverflow = demoTextOverflow;
globalThis.cleanupTextOverflowDemo = cleanupTextOverflowDemo;

console.log('📝 Text Overflow Demo loaded!');
console.log('Run: demoTextOverflow() to create demo storylets');
console.log('Run: cleanupTextOverflowDemo() to remove them');