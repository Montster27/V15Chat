// Demo script for Session 5: Integrated Playtest System
// To be run in browser console after the app loads

async function demoSession5Playtest() {
  console.log('🎮 Session 5 Playtest System Demo\n');
  
  try {
    // Import required modules
    const { db } = await import('./db/dexie.js');
    const { nanoid } = await import('nanoid');
    
    // Create a demo arc with various storylets for testing
    const demoArcId = nanoid();
    const demoArc = {
      id: demoArcId,
      name: 'Session 5 Playtest Demo',
      description: 'Demo arc for testing the integrated playtest system',
      version: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exitStoryletIds: []
    };
    
    await db.arcs.add(demoArc);
    console.log('✅ Created demo arc');
    
    // Create interconnected storylets with different choice types
    const startStorylet = {
      id: nanoid(),
      arcId: demoArcId,
      title: 'Welcome to the Playtest Demo',
      text: 'This is the start of our playtest demo. You can use the floating playtest panel to navigate and test different scenarios.\n\nTry the following:\n• Use debug mode to adjust variables\n• Jump to different storylets\n• Test the GameEngine integration',
      start: true,
      choices: [],
      clueIds: [],
      x: 50,
      y: 100
    };

    const effectStorylet = {
      id: nanoid(),
      arcId: demoArcId,
      title: 'Variable Testing',
      text: 'This storylet tests variable effects. Choose different options to see how stress and money change.',
      choices: [],
      clueIds: [],
      x: 300,
      y: 100
    };

    const clueStorylet = {
      id: nanoid(),
      arcId: demoArcId,
      title: 'Clue Discovery',
      text: 'This storylet demonstrates clue collection. You will discover important information here.',
      choices: [],
      clueIds: ['demo_clue_1', 'demo_clue_2'],
      x: 550,
      y: 100
    };

    const endStorylet = {
      id: nanoid(),
      arcId: demoArcId,
      title: 'Demo Complete',
      text: 'Congratulations! You have completed the Session 5 playtest demo.\n\nFeatures you tested:\n• Real-time content preview\n• Variable manipulation\n• Clue collection\n• Navigation controls\n• Debug tools',
      end: true,
      choices: [],
      clueIds: [],
      x: 300,
      y: 250
    };

    // Add choices to connect the storylets
    startStorylet.choices = [
      {
        id: nanoid(),
        text: 'Test variable effects',
        kind: 'Link',
        toId: effectStorylet.id
      },
      {
        id: nanoid(),
        text: 'Discover clues',
        kind: 'Link',
        toId: clueStorylet.id
      },
      {
        id: nanoid(),
        text: 'Skip to end',
        kind: 'Link',
        toId: endStorylet.id
      }
    ];

    effectStorylet.choices = [
      {
        id: nanoid(),
        text: 'Reduce stress (-10)',
        kind: 'Effect',
        effect: { stress: -10 },
        toId: null
      },
      {
        id: nanoid(),
        text: 'Gain money (+50)',
        kind: 'Effect',
        effect: { money: 50 },
        toId: null
      },
      {
        id: nanoid(),
        text: 'Continue to clues',
        kind: 'Link',
        toId: clueStorylet.id
      }
    ];

    clueStorylet.choices = [
      {
        id: nanoid(),
        text: 'Proceed to conclusion',
        kind: 'Link',
        toId: endStorylet.id
      }
    ];

    endStorylet.choices = [
      {
        id: nanoid(),
        text: 'Start over',
        kind: 'Link',
        toId: startStorylet.id
      }
    ];

    // Create demo clues
    const clues = [
      {
        id: 'demo_clue_1',
        title: 'Playtest System Architecture',
        writeup: 'The integrated playtest system allows real-time content preview and testing without leaving the editor.',
        keywords: ['playtest', 'architecture', 'real-time']
      },
      {
        id: 'demo_clue_2',
        title: 'Debug Tools',
        writeup: 'Debug mode provides advanced controls for variable manipulation and state inspection.',
        keywords: ['debug', 'variables', 'state']
      }
    ];

    // Save all data
    await db.storylets.bulkAdd([startStorylet, effectStorylet, clueStorylet, endStorylet]);
    await db.clues.bulkAdd(clues);
    
    console.log('✅ Created demo storylets and clues');
    
    console.log('\n🎯 How to Test Session 5 Features:');
    console.log('1. Switch to the "Session 5 Playtest Demo" arc');
    console.log('2. Click the 🎮 Playtest button in the bottom-right corner');
    console.log('3. Click "▶️ Start Current Arc" to begin playtesting');
    console.log('4. Try these features:');
    console.log('   • Navigate through the storylets using choices');
    console.log('   • Click "🎯 Jump to Selected" to jump to any storylet');
    console.log('   • Click "Debug" to access advanced controls');
    console.log('   • In debug mode, modify variables in JSON format');
    console.log('   • Use "🔄 Reset State" to clear variables and clues');
    console.log('   • Try "Enable GameEngine" for enhanced features');
    
    console.log('\n🚀 Session 5 Key Features Demonstrated:');
    console.log('• Embedded playtest panel with floating/expanded modes');
    console.log('• Real-time content preview as you edit');
    console.log('• Debug tools with custom variable manipulation');
    console.log('• GameEngine integration for advanced state management');
    console.log('• Quick navigation and testing controls');
    console.log('• Persistent playtest state across sessions');
    
    console.log('\n✨ Demo content created! Try the playtest system now.');
    
  } catch (error) {
    console.error('❌ Session 5 demo creation failed:', error);
  }
}

// Cleanup function
async function cleanupSession5Demo() {
  try {
    const { db } = await import('./db/dexie.js');
    
    // Find and delete demo arc and its content
    const demoArc = await db.arcs.where('name').equals('Session 5 Playtest Demo').first();
    if (demoArc) {
      await db.storylets.where('arcId').equals(demoArc.id).delete();
      await db.arcs.delete(demoArc.id);
      await db.clues.where('id').anyOf(['demo_clue_1', 'demo_clue_2']).delete();
      console.log('🧹 Session 5 demo cleaned up');
    } else {
      console.log('ℹ️ No Session 5 demo to clean up');
    }
  } catch (error) {
    console.error('❌ Session 5 cleanup failed:', error);
  }
}

// Make functions available globally
globalThis.demoSession5Playtest = demoSession5Playtest;
globalThis.cleanupSession5Demo = cleanupSession5Demo;

console.log('🎮 Session 5 Playtest System Demo loaded!');
console.log('Run: demoSession5Playtest() to create demo content');
console.log('Run: cleanupSession5Demo() to remove demo content');