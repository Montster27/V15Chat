# Orphaned Content Cleanup

This directory contains utilities for cleaning up orphaned content (storylets, clues, and minigames) in your Interactive Fiction project.

## What is Orphaned Content?

### Orphaned Storylets
Storylets that:
- Are not referenced by any arc as entry points or exit points
- Are not marked as start storylets (`start: true`)
- Cannot be reached through any choices from other storylets

### Orphaned Clues
Clues that:
- Are not referenced in any storylet's `clueIds` array
- Are not referenced by any choice's `clueId` field

### Orphaned Minigames
Minigames that:
- Are not referenced by any storylet's `miniGameRef` field
- Are not referenced by any clue's `miniGameRef` field

All may be left over from editing or development.

## Cleanup Options

### 1. 🖥️ **UI Cleaner (Recommended)**
Click the **🧹 Clean Content** button in the top navigation bar to:
- Automatically scan for all orphaned content (storylets, clues, minigames)
- Preview what will be deleted with detailed reasons organized by type
- Delete individual items or all at once
- Safe operation with confirmation prompts

### 2. 🔧 **Command Line Script**
Run the automated cleanup script:
```bash
npx tsx scripts/cleanupOrphanedStorylets.ts
```

This script will:
- Find and analyze the specific orphaned storylets from your error message
- Check for any remaining references to ensure safe deletion
- Delete confirmed orphaned storylets from the database
- Scan for any additional orphaned content

## Safety Features

Both cleanup methods include safety checks:
- ✅ Verify content is truly orphaned before deletion
- ✅ Clean up any references that might point to deleted content (storylet choices, clue references, etc.)
- ✅ Reload affected stores to ensure UI consistency
- ✅ Confirmation prompts to prevent accidental deletion
- ✅ Detailed logging of what was deleted

## Specific Storylets to Clean

Your validation identified these orphaned storylets:
- `0AXUWr58W5d7g9LmsigSK`
- `0D0NsVexp_GdaBxiMFeev` 
- `DVhh6-pqukHY8q8CN8kpa`
- `MZ71krZIbIU9AoafYXr2X`
- `NeU0oNXFROyuQKB8J2PN0`
- `T4cg54Jr7chbHXKuuR8o9`
- `T74V7u1qzVz4qBd2q79OX`
- `gRVHihUu48IecKsMDzh8O`
- `nnwvHsW9jlQWYICYsL2yy`
- `wsgznE2LQTfypJ9xFnuxl`
- `wzuZC-lzao8RzjQJgFFIV`

## After Cleanup

Once you've cleaned up the orphaned content:
1. Run bundle validation again to confirm all errors are resolved
2. Test your story flow to ensure no broken links remain
3. Consider adding proper connections for any content you want to keep

## Prevention Tips

To avoid future orphaned content:
- **For Storylets**: Always connect new storylets to existing story flow, mark entry storylets with `start: true`, or set proper `entryStoryletId` on arcs
- **For Clues**: Reference clues in storylet `clueIds` arrays or choice `clueId` fields  
- **For Minigames**: Reference minigames in storylet or clue `miniGameRef` fields
- Use the validation tools regularly during development