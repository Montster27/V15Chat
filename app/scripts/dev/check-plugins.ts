#!/usr/bin/env tsx

/**
 * Runtime sanity check for Tauri plugins
 * Verifies that required plugins are properly installed and exported
 */

interface PluginCheckResult {
  plugin: string;
  success: boolean;
  error?: string;
  exports?: string[];
}

async function checkSqlPlugin(): Promise<PluginCheckResult> {
  try {
    const sqlModule = await import('@tauri-apps/plugin-sql');
    
    // Check for default export (Database class)
    if (!sqlModule.default) {
      return {
        plugin: '@tauri-apps/plugin-sql',
        success: false,
        error: 'Missing default export (Database class)'
      };
    }

    // Verify Database.load method exists
    const Database = sqlModule.default;
    if (typeof Database.load !== 'function') {
      return {
        plugin: '@tauri-apps/plugin-sql',
        success: false,
        error: 'Database.load method not found'
      };
    }

    return {
      plugin: '@tauri-apps/plugin-sql',
      success: true,
      exports: ['Database (default)', 'Database.load']
    };
  } catch (error) {
    return {
      plugin: '@tauri-apps/plugin-sql',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown import error'
    };
  }
}

async function checkFsPlugin(): Promise<PluginCheckResult> {
  try {
    const fsModule = await import('@tauri-apps/plugin-fs');
    
    const requiredExports = ['mkdir', 'remove'];
    const missingExports = requiredExports.filter(exportName => 
      typeof fsModule[exportName] !== 'function'
    );

    if (missingExports.length > 0) {
      return {
        plugin: '@tauri-apps/plugin-fs',
        success: false,
        error: `Missing exports: ${missingExports.join(', ')}`
      };
    }

    const availableExports = Object.keys(fsModule).filter(key => 
      typeof fsModule[key] === 'function'
    );

    return {
      plugin: '@tauri-apps/plugin-fs',
      success: true,
      exports: availableExports
    };
  } catch (error) {
    return {
      plugin: '@tauri-apps/plugin-fs',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown import error'
    };
  }
}

async function checkStorePlugin(): Promise<PluginCheckResult> {
  try {
    const storeModule = await import('@tauri-apps/plugin-store');
    
    // Check for Store class
    if (!storeModule.Store) {
      return {
        plugin: '@tauri-apps/plugin-store',
        success: false,
        error: 'Store class not found'
      };
    }

    const availableExports = Object.keys(storeModule).filter(key => 
      typeof storeModule[key] === 'function' || storeModule[key]?.prototype
    );

    return {
      plugin: '@tauri-apps/plugin-store',
      success: true,
      exports: availableExports
    };
  } catch (error) {
    return {
      plugin: '@tauri-apps/plugin-store',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown import error'
    };
  }
}

function printResult(result: PluginCheckResult): void {
  const status = result.success ? '✅' : '❌';
  console.log(`${status} ${result.plugin}`);
  
  if (result.success && result.exports) {
    console.log(`   Available exports: ${result.exports.join(', ')}`);
  } else if (!result.success && result.error) {
    console.log(`   Error: ${result.error}`);
  }
}

async function main(): Promise<void> {
  console.log('🔍 Checking Tauri plugin availability...\n');

  const checks = await Promise.all([
    checkSqlPlugin(),
    checkFsPlugin(),
    checkStorePlugin()
  ]);

  checks.forEach(printResult);

  const failedChecks = checks.filter(check => !check.success);
  
  console.log(`\n📊 Results: ${checks.length - failedChecks.length}/${checks.length} plugins OK`);

  if (failedChecks.length > 0) {
    console.log('\n❌ Failed checks:');
    failedChecks.forEach(check => {
      console.log(`   • ${check.plugin}: ${check.error}`);
    });
    process.exit(1);
  } else {
    console.log('\n🎉 All plugin checks passed!');
    process.exit(0);
  }
}

// Run the checks
main().catch((error) => {
  console.error('❌ Plugin check script failed:', error);
  process.exit(1);
});