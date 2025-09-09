#!/usr/bin/env tsx
/**
 * Simplified Phase-10 Preflight Check Script
 */

console.log('🚀 Starting Phase-10 Preflight Checks...\n');

async function main() {
  const checks = [];
  let passed = 0;
  let failed = 0;

  // Runtime Core Import Check
  try {
    console.log('✅ Testing runtime core import...');
    const { GameEngine } = await import('@mmv/runtime-core');
    const engine = new GameEngine({});
    checks.push('Runtime Core Import: PASS');
    passed++;
  } catch (error) {
    checks.push(`Runtime Core Import: FAIL - ${error}`);
    failed++;
  }

  // Database Service Check
  try {
    console.log('✅ Testing database service...');
    const dbModule = await import('../../src/services/database');
    checks.push('Database Service: PASS');
    passed++;
  } catch (error) {
    checks.push(`Database Service: FAIL - ${error}`);
    failed++;
  }

  // Default Bundle Check
  try {
    console.log('✅ Checking default bundle...');
    const fs = await import('fs');
    const path = await import('path');
    const manifestPath = path.join(process.cwd(), 'src-tauri/resources/content/default/manifest.json');
    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      if (manifest.id && manifest.name) {
        checks.push('Default Bundle: PASS');
        passed++;
      } else {
        checks.push('Default Bundle: FAIL - Invalid manifest');
        failed++;
      }
    } else {
      checks.push('Default Bundle: FAIL - Manifest not found');
      failed++;
    }
  } catch (error) {
    checks.push(`Default Bundle: FAIL - ${error}`);
    failed++;
  }

  // Print Results
  console.log('\n' + '='.repeat(60));
  console.log('📋 PHASE-10 PREFLIGHT RESULTS');
  console.log('='.repeat(60));
  
  checks.forEach(check => console.log(`  ${check}`));
  
  console.log('\n' + '='.repeat(60));
  console.log(`📊 SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(60));
  
  if (failed === 0) {
    console.log('🎉 PREFLIGHT CHECK: PASS');
    console.log('✈️  System ready for Phase-10 deployment\n');
    process.exit(0);
  } else {
    console.log('🚫 PREFLIGHT CHECK: FAIL');
    console.log('⚠️  Issues must be resolved before deployment\n');
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('❌ Preflight script failed:', error);
  process.exit(1);
});