import { 
  GraphController, 
  FeatureFlagManager, 
  DEFAULT_FEATURE_FLAGS,
  type GraphControllerOptions,
  type InteractionCallbacks 
} from '../index';

/**
 * Example: Basic usage of the new graph visualization system
 */
export async function createBasicGraphExample(): Promise<GraphController> {
  // Create container element
  const container = document.createElement('div');
  container.style.width = '100%';
  container.style.height = '600px';
  container.style.border = '1px solid #ccc';

  // Define interaction callbacks
  const callbacks: InteractionCallbacks = {
    onNodeSelect: (nodeId) => {
      console.log('Node selected:', nodeId);
    },
    onNodeDoubleClick: (nodeId) => {
      console.log('Node double-clicked:', nodeId);
    },
    onCanvasDoubleClick: (position) => {
      console.log('Canvas double-clicked at:', position);
    },
    onNodeDrag: (nodeId, position) => {
      console.log('Node dragged:', nodeId, position);
    },
    onViewportPan: (transform) => {
      console.log('Viewport panned:', transform);
    },
    onViewportZoom: (transform, zoomPoint) => {
      console.log('Viewport zoomed:', transform, zoomPoint);
    }
  };

  // Configure options for production usage
  const options: GraphControllerOptions = {
    renderer: 'canvas', // Prefer Canvas for better performance
    enableBenchmarking: false, // Disable in production
    enableMigration: true, // Enable automatic switching
    interactionCallbacks: callbacks,
    featureFlags: {
      // Production-optimized flags
      useCanvasRenderer: true,
      useSVGRenderer: false,
      enableSpatialIndexing: true,
      enableViewportCulling: true,
      enableAdvancedInteractions: true,
      enableHighDPIRendering: true,
      autoSwitchThreshold: 500, // Auto-switch for medium graphs
      fallbackToSVG: true // Safety fallback
    }
  };

  // Create and initialize graph controller
  const graphController = new GraphController(options);
  await graphController.initialize(container);

  return graphController;
}

/**
 * Example: Development configuration with debugging features
 */
export async function createDevelopmentGraphExample(): Promise<GraphController> {
  const container = document.createElement('div');
  container.style.width = '100%';
  container.style.height = '600px';

  const options: GraphControllerOptions = {
    enableBenchmarking: true, // Enable for development analysis
    enableMigration: true,
    featureFlags: FeatureFlagManager.createPreset('development')
  };

  const graphController = new GraphController(options);
  await graphController.initialize(container);

  return graphController;
}

/**
 * Example: High-performance configuration for large graphs
 */
export async function createPerformanceGraphExample(): Promise<GraphController> {
  const container = document.createElement('div');
  container.style.width = '100%';
  container.style.height = '800px';

  const options: GraphControllerOptions = {
    enableMigration: true,
    featureFlags: FeatureFlagManager.createPreset('performance')
  };

  const graphController = new GraphController(options);
  await graphController.initialize(container);

  return graphController;
}

/**
 * Example: Compatibility mode for older systems
 */
export async function createCompatibilityGraphExample(): Promise<GraphController> {
  const container = document.createElement('div');
  container.style.width = '100%';
  container.style.height = '600px';

  const options: GraphControllerOptions = {
    renderer: 'svg', // Force SVG for compatibility
    enableMigration: false, // Disable migration for stability
    featureFlags: FeatureFlagManager.createPreset('compatibility')
  };

  const graphController = new GraphController(options);
  await graphController.initialize(container);

  return graphController;
}

/**
 * Example: Runtime renderer switching
 */
export async function demonstrateRendererSwitching(): Promise<void> {
  const graphController = await createBasicGraphExample();
  
  // Add some test data
  const testNodes = Array.from({ length: 100 }, (_, i) => ({
    id: `node-${i}`,
    arcId: 'test-arc',
    title: `Node ${i}`,
    text: `This is test node ${i}`,
    x: (i % 10) * 250,
    y: Math.floor(i / 10) * 200,
    start: i === 0,
    end: i === 99,
    choices: [],
    clueIds: [],
    miniGameRef: null
  }));

  graphController.updateGraph(testNodes);

  // Demonstrate runtime switching
  console.log('Current renderer:', graphController.getCurrentRendererType());
  
  // Switch to Canvas
  await graphController.migrateToRenderer('canvas');
  console.log('Switched to:', graphController.getCurrentRendererType());
  
  // Switch to SVG
  await graphController.migrateToRenderer('svg');
  console.log('Switched to:', graphController.getCurrentRendererType());

  // Get performance stats
  const stats = graphController.getStats();
  console.log('Renderer stats:', stats);
}

/**
 * Example: Feature flag management
 */
export function demonstrateFeatureFlags(): void {
  const featureFlags = new FeatureFlagManager();

  // Listen for flag changes
  const unsubscribe = featureFlags.onFlagChange('useCanvasRenderer', (value) => {
    console.log('Canvas renderer flag changed:', value);
  });

  // Update flags dynamically
  featureFlags.setFlag('useCanvasRenderer', true);
  featureFlags.setFlag('autoSwitchThreshold', 2000);

  // Get current configuration
  const config = featureFlags.getMigrationConfig();
  console.log('Migration config:', config);

  // Export for storage
  const exported = featureFlags.export();
  console.log('Exported flags:', exported);

  // Clean up
  unsubscribe();
}

/**
 * Example: Performance monitoring
 */
export async function demonstratePerformanceMonitoring(): Promise<void> {
  const graphController = await createBasicGraphExample();
  
  // Enable benchmarking
  graphController.getFeatureFlags().setFlag('enablePerformanceBenchmarking', true);
  
  // Add progressively more nodes to trigger performance changes
  for (let size = 100; size <= 1000; size += 100) {
    const nodes = Array.from({ length: size }, (_, i) => ({
      id: `node-${i}`,
      arcId: 'test-arc',
      title: `Node ${i}`,
      text: `Content for node ${i}`,
      x: (i % 20) * 250,
      y: Math.floor(i / 20) * 200,
      start: i === 0,
      end: i === size - 1,
      choices: [],
      clueIds: [],
      miniGameRef: null
    }));
    
    graphController.updateGraph(nodes);
    
    // Get performance stats
    const stats = graphController.getStats();
    console.log(`Performance with ${size} nodes:`, {
      frameRate: stats?.frameRate,
      memoryUsage: stats?.memoryUsage,
      visibleNodes: stats?.visibleNodes,
      renderer: graphController.getCurrentRendererType()
    });
    
    // Small delay for measurement
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}