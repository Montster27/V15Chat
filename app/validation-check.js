// Validation Check Script - Run this in the browser console
// This will identify and help fix validation errors in your content

async function checkAndFixValidation() {
  const { db } = await import('./src/db/dexie');
  
  // Get all content
  const [arcs, storylets, clues, minigames] = await Promise.all([
    db.arcs.toArray(),
    db.storylets.toArray(),
    db.clues.toArray(),
    db.minigames.toArray()
  ]);
  
  console.log('📊 Content Summary:');
  console.log(`   Arcs: ${arcs.length}`);
  console.log(`   Storylets: ${storylets.length}`);
  console.log(`   Clues: ${clues.length}`);
  console.log(`   Minigames: ${minigames.length}`);
  console.log('');
  
  const errors = {
    minigame: [],
    storylet: [],
    clue: []
  };
  
  // Check minigame errors
  console.log('🎮 Checking Minigames...');
  for (const mg of minigames) {
    if (mg.successStoryletId) {
      const exists = storylets.some(s => s.id === mg.successStoryletId);
      if (!exists) {
        errors.minigame.push({
          type: 'missing_success_storylet',
          minigame: mg,
          message: `Minigame '${mg.name}' (${mg.id}) references non-existent success storylet: ${mg.successStoryletId}`
        });
      }
    }
    if (mg.failureStoryletId) {
      const exists = storylets.some(s => s.id === mg.failureStoryletId);
      if (!exists) {
        errors.minigame.push({
          type: 'missing_failure_storylet',
          minigame: mg,
          message: `Minigame '${mg.name}' (${mg.id}) references non-existent failure storylet: ${mg.failureStoryletId}`
        });
      }
    }
  }
  
  // Check storylet errors
  console.log('📖 Checking Storylets...');
  for (const storylet of storylets) {
    // Check arc reference
    const arcExists = arcs.some(a => a.id === storylet.arcId);
    if (!arcExists) {
      errors.storylet.push({
        type: 'missing_arc',
        storylet: storylet,
        message: `Storylet '${storylet.title}' (${storylet.id}) references non-existent arc: ${storylet.arcId}`
      });
    }
    
    // Check choice references
    for (const choice of storylet.choices || []) {
      if (choice.kind === 'Link' && choice.toId) {
        const targetExists = storylets.some(s => s.id === choice.toId);
        if (!targetExists) {
          errors.storylet.push({
            type: 'missing_choice_target',
            storylet: storylet,
            choice: choice,
            message: `Choice '${choice.text}' in storylet '${storylet.title}' links to non-existent storylet: ${choice.toId}`
          });
        }
      }
      if (choice.kind === 'Clue' && choice.clueId) {
        const clueExists = clues.some(c => c.id === choice.clueId);
        if (!clueExists) {
          errors.storylet.push({
            type: 'missing_clue_in_choice',
            storylet: storylet,
            choice: choice,
            message: `Choice '${choice.text}' in storylet '${storylet.title}' references non-existent clue: ${choice.clueId}`
          });
        }
      }
    }
    
    // Check clue references in storylet
    for (const clueId of storylet.clueIds || []) {
      const clueExists = clues.some(c => c.id === clueId);
      if (!clueExists) {
        errors.storylet.push({
          type: 'missing_clue_reference',
          storylet: storylet,
          message: `Storylet '${storylet.title}' references non-existent clue: ${clueId}`
        });
      }
    }
  }
  
  // Check clue errors
  console.log('🔍 Checking Clues...');
  for (const clue of clues) {
    if (clue.miniGameRef) {
      const exists = minigames.some(mg => mg.id === clue.miniGameRef);
      if (!exists) {
        errors.clue.push({
          type: 'missing_minigame',
          clue: clue,
          message: `Clue '${clue.title}' (${clue.id}) references non-existent minigame: ${clue.miniGameRef}`
        });
      }
    }
  }
  
  // Display results
  console.log('\n❌ VALIDATION ERRORS FOUND:');
  console.log('============================');
  
  if (errors.minigame.length > 0) {
    console.log(`\n🎮 Minigame Errors (${errors.minigame.length}):`);
    errors.minigame.forEach(e => console.log(`   - ${e.message}`));
  }
  
  if (errors.storylet.length > 0) {
    console.log(`\n📖 Storylet Errors (${errors.storylet.length}):`);
    errors.storylet.forEach(e => console.log(`   - ${e.message}`));
  }
  
  if (errors.clue.length > 0) {
    console.log(`\n🔍 Clue Errors (${errors.clue.length}):`);
    errors.clue.forEach(e => console.log(`   - ${e.message}`));
  }
  
  // Offer fixes
  const totalErrors = errors.minigame.length + errors.storylet.length + errors.clue.length;
  
  if (totalErrors > 0) {
    console.log('\n🔧 AVAILABLE FIXES:');
    console.log('===================');
    console.log('Run these commands to fix the errors:\n');
    
    // Fix minigame errors
    if (errors.minigame.length > 0) {
      console.log('// Fix minigame errors by clearing invalid references:');
      console.log('await fixMinigameErrors()');
    }
    
    // Fix storylet errors  
    if (errors.storylet.length > 0) {
      console.log('// Fix storylet errors by clearing invalid references:');
      console.log('await fixStoryletErrors()');
    }
    
    // Fix clue errors
    if (errors.clue.length > 0) {
      console.log('// Fix clue errors by clearing invalid references:');
      console.log('await fixClueErrors()');
    }
    
    console.log('\n// Or fix all errors at once:');
    console.log('await fixAllValidationErrors()');
  } else {
    console.log('\n✅ No validation errors found! Your content is clean.');
  }
  
  return errors;
}

// Fix minigame errors
async function fixMinigameErrors() {
  const { db } = await import('./src/db/dexie');
  
  const [storylets, minigames] = await Promise.all([
    db.storylets.toArray(),
    db.minigames.toArray()
  ]);
  
  let fixed = 0;
  
  for (const mg of minigames) {
    let updates = {};
    
    if (mg.successStoryletId) {
      const exists = storylets.some(s => s.id === mg.successStoryletId);
      if (!exists) {
        console.log(`   Clearing invalid success storylet reference in minigame '${mg.name}'`);
        updates.successStoryletId = null;
        fixed++;
      }
    }
    
    if (mg.failureStoryletId) {
      const exists = storylets.some(s => s.id === mg.failureStoryletId);
      if (!exists) {
        console.log(`   Clearing invalid failure storylet reference in minigame '${mg.name}'`);
        updates.failureStoryletId = null;
        fixed++;
      }
    }
    
    if (Object.keys(updates).length > 0) {
      await db.minigames.update(mg.id, updates);
    }
  }
  
  console.log(`✅ Fixed ${fixed} minigame error(s)`);
  return fixed;
}

// Fix storylet errors
async function fixStoryletErrors() {
  const { db } = await import('./src/db/dexie');
  
  const [arcs, storylets, clues] = await Promise.all([
    db.arcs.toArray(),
    db.storylets.toArray(),
    db.clues.toArray()
  ]);
  
  let fixed = 0;
  
  for (const storylet of storylets) {
    let updates = {};
    
    // Check arc reference - can't fix this, need to delete or reassign storylet
    const arcExists = arcs.some(a => a.id === storylet.arcId);
    if (!arcExists) {
      console.log(`   ⚠️  Storylet '${storylet.title}' references non-existent arc. Consider deleting or reassigning.`);
      continue;
    }
    
    // Fix choice references
    let choicesUpdated = false;
    const fixedChoices = (storylet.choices || []).map(choice => {
      let choiceFixed = false;
      
      if (choice.kind === 'Link' && choice.toId) {
        const targetExists = storylets.some(s => s.id === choice.toId);
        if (!targetExists) {
          console.log(`   Clearing invalid link in choice '${choice.text}' in storylet '${storylet.title}'`);
          choice.toId = null;
          choiceFixed = true;
          fixed++;
        }
      }
      
      if (choice.kind === 'Clue' && choice.clueId) {
        const clueExists = clues.some(c => c.id === choice.clueId);
        if (!clueExists) {
          console.log(`   Clearing invalid clue reference in choice '${choice.text}' in storylet '${storylet.title}'`);
          choice.clueId = null;
          choiceFixed = true;
          fixed++;
        }
      }
      
      if (choiceFixed) choicesUpdated = true;
      return choice;
    });
    
    if (choicesUpdated) {
      updates.choices = fixedChoices;
    }
    
    // Fix clue references
    const validClueIds = (storylet.clueIds || []).filter(clueId => {
      const exists = clues.some(c => c.id === clueId);
      if (!exists) {
        console.log(`   Removing invalid clue reference '${clueId}' from storylet '${storylet.title}'`);
        fixed++;
        return false;
      }
      return true;
    });
    
    if (validClueIds.length !== (storylet.clueIds || []).length) {
      updates.clueIds = validClueIds;
    }
    
    if (Object.keys(updates).length > 0) {
      await db.storylets.update(storylet.id, updates);
    }
  }
  
  console.log(`✅ Fixed ${fixed} storylet error(s)`);
  return fixed;
}

// Fix clue errors
async function fixClueErrors() {
  const { db } = await import('./src/db/dexie');
  
  const [clues, minigames] = await Promise.all([
    db.clues.toArray(),
    db.minigames.toArray()
  ]);
  
  let fixed = 0;
  
  for (const clue of clues) {
    if (clue.miniGameRef) {
      const exists = minigames.some(mg => mg.id === clue.miniGameRef);
      if (!exists) {
        console.log(`   Clearing invalid minigame reference in clue '${clue.title}'`);
        await db.clues.update(clue.id, { miniGameRef: null });
        fixed++;
      }
    }
  }
  
  console.log(`✅ Fixed ${fixed} clue error(s)`);
  return fixed;
}

// Fix all validation errors at once
async function fixAllValidationErrors() {
  console.log('🔧 Fixing all validation errors...\n');
  
  const mgFixed = await fixMinigameErrors();
  const stFixed = await fixStoryletErrors();
  const clFixed = await fixClueErrors();
  
  const total = mgFixed + stFixed + clFixed;
  console.log(`\n✅ Total fixes applied: ${total}`);
  console.log('   Run checkAndFixValidation() again to verify all errors are resolved.');
  
  return total;
}

// Make functions globally available
window.checkAndFixValidation = checkAndFixValidation;
window.fixMinigameErrors = fixMinigameErrors;
window.fixStoryletErrors = fixStoryletErrors;
window.fixClueErrors = fixClueErrors;
window.fixAllValidationErrors = fixAllValidationErrors;

console.log('🔍 Validation Check Script Loaded!');
console.log('   Run: checkAndFixValidation() to check for errors');
console.log('   Run: fixAllValidationErrors() to fix all errors');