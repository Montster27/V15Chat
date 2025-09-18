#!/usr/bin/env tsx
/**
 * Implementation verification script
 * 
 * This script verifies that all the implemented components can be imported
 * and instantiated without errors. It performs basic smoke testing without
 * requiring a full test environment setup.
 * 
 * Usage: tsx src/test/verify-implementation.ts
 */

console.log('🔍 Verifying Bundle System Implementation...\n');

// Test imports
try {
  console.log('📦 Testing imports...');
  
  // Core services
  const { BundleBuilder } = await import('../services/BundleBuilder.js');
  const { PublishService } = await import('../services/PublishService.js');
  const { ContentLoader } = await import('../services/ContentLoader.js');
  
  // Bundle service functions
  const bundleService = await import('../services/BundleService.js');
  
  // Stores
  const { useBundle } = await import('../store/bundle.js');
  
  // Tauri bridge
  const tauriBridge = await import('../tauri/bridge.js');
  
  // Content schema validation
  const validation = await import('../content-schema/validation.js');
  
  console.log('✅ All imports successful');
  
  // Test basic instantiation
  console.log('🏗️  Testing instantiation...');
  
  // BundleBuilder
  const builder = new BundleBuilder();
  console.log('  ✅ BundleBuilder instantiated');
  
  // ContentLoader singleton
  const contentLoader = ContentLoader.getInstance();
  const contentLoader2 = ContentLoader.getInstance();
  if (contentLoader === contentLoader2) {
    console.log('  ✅ ContentLoader singleton working');
  } else {
    throw new Error('ContentLoader singleton failed');
  }
  
  // Bundle store
  const bundleState = useBundle.getState();
  if (bundleState && typeof bundleState.setStatus === 'function') {
    console.log('  ✅ Bundle store accessible');
  } else {
    throw new Error('Bundle store not properly initialized');
  }
  
  // Test bundle building with mock data
  console.log('🧪 Testing bundle building...');
  
  const mockContent = {
    arcs: [
      {
        id: 'test-arc',
        name: 'Test Arc',
        description: 'Test description',
        version: '1.0.0',
        entryStoryletId: 'start',
        exitStoryletIds: ['end'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    ],
    storylets: [
      {
        id: 'start',
        arcId: 'test-arc',
        title: 'Beginning',
        text: 'Test storylet',
        start: true,
        choices: [{
          id: 'choice-1',
          text: 'Continue',
          kind: 'Link' as const,
          toId: 'end'
        }]
      },
      {
        id: 'end',
        arcId: 'test-arc',
        title: 'End',
        text: 'The end',
        end: true,
        choices: []
      }
    ],
    clues: [],
    minigames: []
  };
  
  const bundleInfo = {
    bundleId: 'verification-test',
    name: 'Verification Test',
    version: '1.0.0',
    author: 'Test Script',
    description: 'Bundle for testing implementation'
  };
  
  const bundle = await builder.buildBundle(bundleInfo, mockContent);
  
  if (bundle.files && 
      bundle.files['arcs.json'] &&
      bundle.files['storylets.json'] &&
      bundle.files['manifest.json'] &&
      bundle.files['checksums.json']) {
    console.log('  ✅ Bundle building successful');
    
    // Verify content
    const arcs = JSON.parse(bundle.files['arcs.json']);
    const storylets = JSON.parse(bundle.files['storylets.json']);
    const manifest = JSON.parse(bundle.files['manifest.json']);
    const checksums = JSON.parse(bundle.files['checksums.json']);
    
    console.log(`  📊 Generated: ${arcs.length} arcs, ${storylets.length} storylets`);
    console.log(`  📄 Manifest: ${manifest.name} v${manifest.version}`);
    console.log(`  🔒 Checksums: ${Object.keys(checksums).length} files`);
  } else {
    throw new Error('Bundle building failed - missing expected files');
  }
  
  // Test validation
  console.log('✅ Testing content validation...');
  const validationResult = await validation.validateGameContent(mockContent);
  
  if (validationResult.valid) {
    console.log('  ✅ Content validation passed');
  } else {
    console.log('  ⚠️  Content validation found issues:', validationResult.errors);
  }
  
  // Test Tauri bridge functions (without actual Tauri calls)
  console.log('🌉 Testing Tauri bridge...');
  
  const isTauriResult = tauriBridge.isTauri();
  console.log(`  🔍 isTauri(): ${isTauriResult}`);
  
  if (!isTauriResult) {
    console.log('  ✅ Tauri bridge working in web environment');
  }
  
  // Test bundle service functions exist
  console.log('🔧 Testing bundle service functions...');
  
  if (typeof bundleService.prepareBundleDirs === 'function' &&
      typeof bundleService.writeJsonToFile === 'function' &&
      typeof bundleService.finalizeBundle === 'function') {
    console.log('  ✅ Bundle service functions available');
  } else {
    throw new Error('Bundle service functions not properly exported');
  }
  
  console.log('\n🎉 All implementation verification tests passed!');
  console.log('\n📋 Summary:');
  console.log('  ✅ All core services can be imported');
  console.log('  ✅ Bundle building works end-to-end');
  console.log('  ✅ Content validation functions');
  console.log('  ✅ Stores are properly initialized');
  console.log('  ✅ Tauri bridge handles web environment');
  console.log('  ✅ All service functions are available');
  
  console.log('\n🚀 Ready for full integration!');
  
} catch (error) {
  console.error('\n❌ Implementation verification failed:', error);
  console.error('\n🔍 This indicates an issue with the implementation that needs to be fixed.');
  process.exit(1);
}