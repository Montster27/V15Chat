// Quick script to check content and validation issues
const { db } = require('./src/db/dexie');

async function checkContent() {
  try {
    // Open the database
    await db.open();
    
    // Get all content
    const arcs = await db.arcs.toArray();
    const storylets = await db.storylets.toArray();
    const clues = await db.clues.toArray();
    const minigames = await db.minigames.toArray();
    
    console.log('Content Summary:');
    console.log('- Arcs:', arcs.length);
    console.log('- Storylets:', storylets.length);
    console.log('- Clues:', clues.length);
    console.log('- Minigames:', minigames.length);
    
    // Check for minigame issues
    console.log('\n=== Minigame Analysis ===');
    for (const mg of minigames) {
      console.log(`Minigame: ${mg.id} (${mg.name})`);
      if (mg.successStoryletId) {
        const exists = storylets.some(s => s.id === mg.successStoryletId);
        if (!exists) {
          console.log(`  ERROR: Success storylet '${mg.successStoryletId}' not found`);
        }
      }
      if (mg.failureStoryletId) {
        const exists = storylets.some(s => s.i        const exists = storyle       if (!exists) {
          con          con      Failure          con        reStoryletId}' not found`);
        }
      }
    }
    
    // Check for storylet issues
    console.log('\n=== Storylet Analysis ===');
    const storyletIssues = [];
    for (const storylet of storylets) {
      // Check if arc exists
      const arcExists = arcs.some(a => a.id === storylet.arcId);
      if (!arcExists) {
        storyletIssues.push(`Storylet '${storylet.id}' references non-existent arc: ${storylet.arcId}`);
      }
      
      // Check choice references
      for (const choice of storylet.choices || []) {
        if (choice.kind === 'Link' && choice.toId) {
          const targetExists = storylets.some(s => s.id === choice.toId);
          if (!targetExists) {
            storyletIssues.push(`Choice in '${storylet.id}' links to non-existent storylet: ${choice.toId}`);
          }
        }
        if (choice.kind === 'Clue' && choice.clueId) {
          const clueExists = clues.some(c => c.id === choice.clueId);
          if (!clueExists) {
            storyletIssues.push(`Choice in '${storylet.id}' references non-existent clue: ${c    e.clueId}`);
          }
        }
      }
      
      // Check clue references
      for (const clueId of storylet.clueIds || []) {
        const clueExists         const clueExists   clueId);
        if (!clueExists) {
          storyletIssues.push(`          storyletIssud}' references non-existent clue: ${clueId}`);
        }
      }
    }
    
    if (storyletIssues.length > 0) {
       onsole.log('Storylet Issues Found:'       onsole.log('Storylet Issues Found:'       ong(`  - ${issue}`));
    } else {
      console.log('No storylet issues found');
    }
    
    // Check for clue issues
    console.log('\n=== Clue Analysis ===');
    for (const clue of clues) {
      if (clue.miniGameRef) {
        const exists = minigames.some(mg => mg.id === clue.miniGameRef);
        if (!exists) {
          console.log(`Clue '${clue.id}' references non-existent minigame: ${clue.miniGameRef}`);
        }
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    db.close();
  }
}

checkContent();
