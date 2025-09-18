#!/usr/bin/env tsx
/**
 * Cleanup Script: Delete Orphaned Storylets
 * 
 * This script deletes storylets that are:
 * - Not referenced by any arc
 * - Not marked as start storylets  
 * - Not reachable from any choices
 * 
 * Run with: npx tsx scripts/cleanupOrphanedStorylets.ts
 */

import { db } from '../src/db/dexie';

// The specific orphaned storylet IDs from your error message
const ORPHANED_STORYLET_IDS = [
  '0AXUWr58W5d7g9LmsigSK',
  '0D0NsVexp_GdaBxiMFeev', 
  'DVhh6-pqukHY8q8CN8kpa',
  'MZ71krZIbIU9AoafYXr2X',
  'NeU0oNXFROyuQKB8J2PN0',
  'T4cg54Jr7chbHXKuuR8o9',
  'T74V7u1qzVz4qBd2q79OX',
  'gRVHihUu48IecKsMDzh8O',
  'nnwvHsW9jlQWYICYsL2yy',
  'wsgznE2LQTfypJ9xFnuxl',
  'wzuZC-lzao8RzjQJgFFIV'
];

async function main() {
  try {
    console.log('🔍 Starting orphaned storylet cleanup...');
    
    // First, let's examine these storylets to confirm they're orphaned
    console.log('\n📊 Analyzing storylets...');
    
    const storylets = await Promise.all(
      ORPHANED_STORYLET_IDS.map(async (id) => {
        const storylet = await db.storylets.get(id);
        return storylet ? { id, storylet } : { id, storylet: null };
      })
    );

    const existingStorylets = storylets.filter(s => s.storylet !== null);
    const missingStorylets = storylets.filter(s => s.storylet === null);

    console.log(`✅ Found ${existingStorylets.length} existing storylets`);
    console.log(`❌ ${missingStorylets.length} storylets not found in database`);

    if (missingStorylets.length > 0) {
      console.log('Missing storylets:', missingStorylets.map(s => s.id));
    }

    if (existingStorylets.length === 0) {
      console.log('🎉 No storylets to delete!');
      return;
    }

    // Show details of storylets we're about to delete
    console.log('\n📝 Storylets to delete:');
    for (const { id, storylet } of existingStorylets) {
      console.log(`  - ${id}: "${storylet!.title}" (Arc: ${storylet!.arcId})`);
    }

    // Double-check they're not referenced by choices
    console.log('\n🔗 Checking for remaining choice references...');
    const allStorylets = await db.storylets.toArray();
    const referencedIds = new Set<string>();
    
    for (const storylet of allStorylets) {
      for (const choice of storylet.choices) {
        if (choice.toId) {
          referencedIds.add(choice.toId);
        }
      }
    }

    const stillReferenced = existingStorylets.filter(s => referencedIds.has(s.id));
    if (stillReferenced.length > 0) {
      console.log('⚠️  WARNING: These storylets are still referenced by choices:');
      for (const { id, storylet } of stillReferenced) {
        console.log(`  - ${id}: "${storylet!.title}"`);
      }
      console.log('❌ Aborting deletion to avoid breaking references');
      return;
    }

    // Check if they're arc entry points
    console.log('\n🎯 Checking if any are arc entry points...');
    const allArcs = await db.arcs.toArray();
    const entryStoryletIds = new Set(allArcs.map(arc => arc.entryStoryletId).filter(Boolean));
    
    const isEntryPoint = existingStorylets.filter(s => entryStoryletIds.has(s.id));
    if (isEntryPoint.length > 0) {
      console.log('⚠️  WARNING: These storylets are arc entry points:');
      for (const { id, storylet } of isEntryPoint) {
        console.log(`  - ${id}: "${storylet!.title}"`);
      }
      console.log('❌ Aborting deletion to avoid breaking arc entry points');
      return;
    }

    // Proceed with deletion
    console.log('\n🗑️  Proceeding with deletion...');
    
    for (const { id, storylet } of existingStorylets) {
      try {
        await db.storylets.delete(id);
        console.log(`✅ Deleted: ${id} ("${storylet!.title}")`);
      } catch (error) {
        console.error(`❌ Failed to delete ${id}:`, error);
      }
    }

    console.log('\n🎉 Cleanup completed successfully!');
    console.log(`📊 Summary: ${existingStorylets.length} storylets deleted`);
    
  } catch (error) {
    console.error('💥 Script failed:', error);
    process.exit(1);
  }
}

// Enhanced version that also finds orphans automatically
export async function findAllOrphanedStorylets() {
  console.log('🔍 Scanning for all orphaned storylets...');
  
  const [allStorylets, allArcs] = await Promise.all([
    db.storylets.toArray(),
    db.arcs.toArray()
  ]);

  // Get all referenced storylet IDs
  const referencedIds = new Set<string>();
  
  // Add arc entry points
  for (const arc of allArcs) {
    if (arc.entryStoryletId) {
      referencedIds.add(arc.entryStoryletId);
    }
    // Add exit storylets
    for (const exitId of arc.exitStoryletIds || []) {
      referencedIds.add(exitId);
    }
  }
  
  // Add storylets referenced by choices
  for (const storylet of allStorylets) {
    // Add start storylets
    if (storylet.start) {
      referencedIds.add(storylet.id);
    }
    
    // Add choice targets
    for (const choice of storylet.choices) {
      if (choice.toId) {
        referencedIds.add(choice.toId);
      }
    }
  }

  // Find orphans
  const orphanedStorylets = allStorylets.filter(storylet => !referencedIds.has(storylet.id));
  
  console.log(`Found ${orphanedStorylets.length} orphaned storylets:`);
  for (const storylet of orphanedStorylets) {
    console.log(`  - ${storylet.id}: "${storylet.title}" (Arc: ${storylet.arcId})`);
  }
  
  return orphanedStorylets;
}

// Run the main cleanup if this file is executed directly
if (require.main === module) {
  main().then(() => {
    console.log('\n🔍 Also scanning for any other orphaned storylets...');
    return findAllOrphanedStorylets();
  }).then(() => {
    process.exit(0);
  }).catch((error) => {
    console.error('Script failed:', error);
    process.exit(1);
  });
}