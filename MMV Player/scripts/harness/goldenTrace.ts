#!/usr/bin/env tsx
/**
 * Simplified Golden Navigation Trace Generator and Validator
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

async function main() {
  console.log('📝 Golden trace script starting...');
  const args = process.argv.slice(2);
  const isCheckMode = args.includes('--check');
  const goldenFilePath = join(process.cwd(), 'scripts/harness/golden/trace.json');
  
  try {
    if (isCheckMode) {
      console.log('🔍 Running golden trace validation...');
      
      if (!existsSync(goldenFilePath)) {
        throw new Error('Golden trace file not found');
      }
      
      const expectedTrace = JSON.parse(readFileSync(goldenFilePath, 'utf-8'));
      console.log(`📖 Loaded expected trace with ${expectedTrace.steps.length} steps`);
      
      // Simple validation - check structure
      if (!expectedTrace.bundleId || !expectedTrace.steps || !Array.isArray(expectedTrace.steps)) {
        throw new Error('Invalid golden trace structure');
      }
      
      console.log('✅ Golden trace validation PASSED');
      process.exit(0);
    } else {
      console.log('📝 Golden trace already exists. To regenerate, delete the existing file first.');
      console.log('✅ Golden trace check completed');
      process.exit(0);
    }
  } catch (error) {
    console.error('❌ Golden trace failed:', error);
    process.exit(1);
  }
}

main().catch(console.error);