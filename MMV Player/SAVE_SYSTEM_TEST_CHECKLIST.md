# Save System Manual Test Checklist

## Prerequisites
- [ ] Ensure Tauri app is built and running
- [ ] Verify database files are in the correct location (AppData directory)
- [ ] Check that all dependencies are installed (`npm install`)

## Database Initialization Tests

### Test 1: Database Creation
- [ ] Launch the application for the first time
- [ ] Verify no error messages appear on startup
- [ ] Check that SQLite database file `player.db` is created
- [ ] Confirm all tables are created (profiles, saves, save_state, journal_entries, content_index)

**Expected Result**: Database initializes successfully without errors.

### Test 2: Database Schema Validation  
- [ ] Open the database file with a SQLite viewer
- [ ] Verify all required tables exist with correct columns
- [ ] Check that indexes are created properly
- [ ] Confirm foreign key constraints are in place

**Expected Result**: All tables, columns, and constraints match the schema definition.

## Profile Management Tests

### Test 3: Create New Profile
- [ ] Click "New Game" from main menu
- [ ] Enter a profile name (e.g., "Test Player")
- [ ] Click "Create & Start"
- [ ] Verify profile is created and game starts
- [ ] Check that profile appears in database

**Expected Result**: Profile is created successfully and game begins.

### Test 4: Duplicate Profile Name
- [ ] Try to create a profile with an existing name
- [ ] Verify error message appears
- [ ] Confirm original profile is not affected

**Expected Result**: Error message displayed, no duplicate profile created.

### Test 5: Profile List Display
- [ ] Create multiple profiles with different names
- [ ] Navigate to "Load Game" from main menu
- [ ] Verify all profiles are displayed
- [ ] Check that creation dates and playtimes are shown

**Expected Result**: All profiles displayed with correct metadata.

## Save/Load System Tests

### Test 6: Autosave Functionality
- [ ] Start a new game with a profile
- [ ] Make several choices to progress through the story
- [ ] Check that autosaves are created after each navigation
- [ ] Verify autosave appears in the saves list with "AUTO" badge
- [ ] Confirm save slot is 0 for autosaves

**Expected Result**: Autosave created after each story progression.

### Test 7: Manual Save Creation
- [ ] Implement manual save functionality (if available)
- [ ] Create a manual save with custom label
- [ ] Verify it appears in saves list
- [ ] Check that it uses a different slot than autosave

**Expected Result**: Manual save created with custom label and slot.

### Test 8: Load from Save
- [ ] Create a save at a specific story point
- [ ] Note the current storylet, variables, and clues
- [ ] Load the save file
- [ ] Verify game state matches the saved state
- [ ] Check storylet content, available choices, and progress

**Expected Result**: Game state perfectly restored from save.

### Test 9: Save Overwriting
- [ ] Create multiple saves in the same slot
- [ ] Verify older save states are preserved (up to limit)
- [ ] Check that only the latest save is shown in UI
- [ ] Confirm database contains historical save states

**Expected Result**: Save overwritten correctly, history maintained.

### Test 10: Continue Game
- [ ] Exit and restart the application
- [ ] Click "Continue" from main menu
- [ ] Verify it loads the most recent autosave
- [ ] Check that game state is correct

**Expected Result**: Most recent autosave loaded automatically.

## Game State Persistence Tests

### Test 11: Variable Persistence
- [ ] Play to a point where game variables are set
- [ ] Save and reload the game
- [ ] Verify all flags/variables are preserved
- [ ] Test that choices dependent on these variables work correctly

**Expected Result**: All game variables persist correctly.

### Test 12: Clue Persistence
- [ ] Discover several clues during gameplay
- [ ] Save and reload the game
- [ ] Check that all discovered clues are retained
- [ ] Verify clues panel shows correct information

**Expected Result**: All discovered clues are preserved.

### Test 13: History Tracking
- [ ] Make multiple story choices
- [ ] Save and reload the game
- [ ] Verify complete choice history is preserved
- [ ] Check that history affects future story availability

**Expected Result**: Complete navigation history maintained.

### Test 14: Current Position Persistence
- [ ] Navigate to a specific storylet
- [ ] Note the current arc and storylet ID
- [ ] Save and reload
- [ ] Verify exact same position is restored

**Expected Result**: Exact game position maintained.

## Save System Edge Cases

### Test 15: Large Save Data
- [ ] Play for an extended time to accumulate large history
- [ ] Create saves with many variables and clues
- [ ] Verify saves load correctly despite size
- [ ] Check performance of save/load operations

**Expected Result**: Large saves handled efficiently.

### Test 16: Corrupted Save Data
- [ ] Manually edit save data in database to corrupt it
- [ ] Attempt to load the corrupted save
- [ ] Verify graceful error handling
- [ ] Check that other saves are unaffected

**Expected Result**: Corrupted saves handled gracefully with error message.

### Test 17: Database Cleanup
- [ ] Create many save states for the same save slot
- [ ] Run save cleanup functionality (if available)
- [ ] Verify old save states are removed
- [ ] Check that recent states are preserved

**Expected Result**: Old save states cleaned up, recent ones kept.

### Test 18: Multiple Profiles
- [ ] Create multiple profiles
- [ ] Create saves for each profile
- [ ] Switch between profiles
- [ ] Verify saves don't cross between profiles
- [ ] Check data isolation

**Expected Result**: Perfect isolation between profiles.

## Performance Tests

### Test 19: Save Performance
- [ ] Measure time to create autosave
- [ ] Verify it completes within reasonable time (<500ms)
- [ ] Check that gameplay is not interrupted
- [ ] Test under various game state sizes

**Expected Result**: Saves complete quickly without interrupting gameplay.

### Test 20: Load Performance
- [ ] Measure time to load saves
- [ ] Test with various save sizes
- [ ] Verify UI remains responsive during load
- [ ] Check that loads complete within reasonable time (<1s)

**Expected Result**: Loads complete quickly with responsive UI.

## User Interface Tests

### Test 21: Menu Navigation
- [ ] Test all menu navigation paths
- [ ] Verify "Back" buttons work correctly
- [ ] Check that menu state is preserved properly
- [ ] Test keyboard navigation if supported

**Expected Result**: Smooth navigation throughout all menus.

### Test 22: Save List Display
- [ ] Create saves with various labels and types
- [ ] Verify preview text is displayed correctly
- [ ] Check that save timestamps are accurate
- [ ] Test scrolling with many saves

**Expected Result**: Save list displays all information clearly.

### Test 23: Error Messages
- [ ] Trigger various error conditions
- [ ] Verify appropriate error messages are shown
- [ ] Check that errors don't crash the application
- [ ] Test recovery from error states

**Expected Result**: Clear error messages, graceful error handling.

## Integration Tests

### Test 24: Content Loading with Saves
- [ ] Load different content bundles
- [ ] Create saves with each bundle
- [ ] Verify saves work correctly with their content
- [ ] Test loading saves from different content versions

**Expected Result**: Saves work correctly with their associated content.

### Test 25: Minigame State Persistence
- [ ] Complete minigames during gameplay
- [ ] Save and reload the game
- [ ] Verify minigame completion status is preserved
- [ ] Check that rewards are maintained

**Expected Result**: Minigame state fully preserved.

### Test 26: Journal Integration
- [ ] Progress through story to generate journal entries
- [ ] Save and reload the game
- [ ] Verify journal entries are preserved
- [ ] Check that new entries can be added after reload

**Expected Result**: Journal functionality works with saves.

## Final Validation

### Test 27: End-to-End Workflow
- [ ] Complete entire game workflow: profile creation → play → save → exit → continue
- [ ] Verify each step works as expected
- [ ] Check that no data is lost at any stage
- [ ] Test multiple complete workflows

**Expected Result**: Complete workflow functions perfectly.

### Test 28: Data Integrity
- [ ] After extensive testing, verify database integrity
- [ ] Check for orphaned records
- [ ] Verify all foreign key relationships
- [ ] Confirm no data corruption occurred

**Expected Result**: Database maintains perfect integrity.

## Regression Tests

### Test 29: Backwards Compatibility
- [ ] Create saves with current version
- [ ] Test loading with future code changes
- [ ] Verify saves remain compatible
- [ ] Check for version migration needs

**Expected Result**: Save format remains stable across versions.

### Test 30: Cross-Platform Testing
- [ ] Test on different operating systems
- [ ] Verify database files work across platforms
- [ ] Check path handling differences
- [ ] Test permissions and access rights

**Expected Result**: Save system works identically across platforms.

## Sign-Off

- [ ] All tests completed successfully
- [ ] No critical issues identified
- [ ] Performance meets requirements
- [ ] User experience is smooth and intuitive
- [ ] Data integrity is maintained
- [ ] Error handling is comprehensive

**Test Completion Date**: ___________
**Tested By**: ___________
**Overall Result**: PASS / FAIL
**Notes**: _________________________________