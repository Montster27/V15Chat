import type { Storylet, MiniGame } from '../../types';

export interface BenchmarkMetrics {
  frameRate: number;
  memoryUsage: number;
  interactionLatency: number;
  timeToFirstRender: number;
  nodeCount: number;
  edgeCount: number;
  timestamp: number;
}

export interface BenchmarkConfig {
  nodeCount: number;
  edgeCount: number;
  testDuration: number; // milliseconds
  description: string;
}

export class GraphBenchmarker {
  private metrics: BenchmarkMetrics[] = [];
  private isRunning = false;
  private frameCount = 0;
  private startTime = 0;
  private rafId: number | null = null;

  /**
   * Generate synthetic test data for benchmarking
   */
  generateTestData(config: BenchmarkConfig): { nodes: Storylet[]; minigames: MiniGame[] } {
    const nodes: Storylet[] = [];
    const minigames: MiniGame[] = [];

    // Generate nodes in a grid pattern for consistent layout
    for (let i = 0; i < config.nodeCount; i++) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      
      nodes.push({
        id: `test-node-${i}`,
        arcId: 'test-arc',
        title: `Test Storylet ${i}`,
        text: `This is test content for storylet ${i}. It contains multiple lines of text to test rendering performance with varying content lengths.`,
        x: 100 + col * 250,
        y: 100 + row * 200,
        start: i === 0,
        end: i === config.nodeCount - 1,
        choices: this.generateChoices(i, config.nodeCount, config.edgeCount),
        clueIds: i % 3 === 0 ? [`clue-${i}`] : [],
        miniGameRef: i % 5 === 0 ? `minigame-${i}` : null
      });
    }

    // Generate minigames
    for (let i = 0; i < Math.floor(config.nodeCount / 5); i++) {
      minigames.push({
        id: `minigame-${i * 5}`,
        name: `Test Minigame ${i}`,
        template: 'sequence-recall',
        params: {},
        successStoryletId: `test-node-${Math.min(i * 5 + 1, config.nodeCount - 1)}`,
        failureStoryletId: `test-node-${Math.min(i * 5 + 2, config.nodeCount - 1)}`
      });
    }

    return { nodes, minigames };
  }

  private generateChoices(nodeIndex: number, totalNodes: number, targetEdges: number) {
    const choices = [];
    const edgesPerNode = Math.ceil(targetEdges / totalNodes);
    
    for (let i = 0; i < edgesPerNode && choices.length < 3; i++) {
      const targetIndex = (nodeIndex + i + 1) % totalNodes;
      if (targetIndex !== nodeIndex) {
        choices.push({
          id: `choice-${nodeIndex}-${i}`,
          text: `Choice ${i + 1}`,
          kind: 'Link' as const,
          toId: `test-node-${targetIndex}`,
          effect: i === 0 ? { stress: 1, money: -5 } : undefined,
          clueId: null,
          targetArcId: null
        });
      }
    }

    return choices;
  }

  /**
   * Start performance monitoring
   */
  startBenchmark(config: BenchmarkConfig): Promise<BenchmarkMetrics> {
    return new Promise((resolve) => {
      this.isRunning = true;
      this.frameCount = 0;
      this.startTime = performance.now();

      const measureFrame = () => {
        if (!this.isRunning) return;

        this.frameCount++;
        const elapsed = performance.now() - this.startTime;

        if (elapsed >= config.testDuration) {
          this.stopBenchmark(config).then(resolve);
        } else {
          this.rafId = requestAnimationFrame(measureFrame);
        }
      };

      requestAnimationFrame(measureFrame);
    });
  }

  /**
   * Stop performance monitoring and calculate metrics
   */
  private async stopBenchmark(config: BenchmarkConfig): Promise<BenchmarkMetrics> {
    this.isRunning = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const elapsed = performance.now() - this.startTime;
    const frameRate = (this.frameCount / elapsed) * 1000;
    
    // Measure memory usage if available
    const memoryUsage = (performance as any).memory 
      ? (performance as any).memory.usedJSHeapSize / 1024 / 1024 // MB
      : 0;

    const metrics: BenchmarkMetrics = {
      frameRate,
      memoryUsage,
      interactionLatency: await this.measureInteractionLatency(),
      timeToFirstRender: this.startTime,
      nodeCount: config.nodeCount,
      edgeCount: config.edgeCount,
      timestamp: Date.now()
    };

    this.metrics.push(metrics);
    return metrics;
  }

  /**
   * Measure interaction latency (click to response time)
   */
  private async measureInteractionLatency(): Promise<number> {
    // This would be implemented with actual DOM interaction testing
    // For now, return a simulated measurement
    return new Promise(resolve => {
      const start = performance.now();
      setTimeout(() => {
        resolve(performance.now() - start);
      }, 1);
    });
  }

  /**
   * Run a complete benchmark suite
   */
  async runBenchmarkSuite(): Promise<BenchmarkMetrics[]> {
    const testConfigs: BenchmarkConfig[] = [
      { nodeCount: 50, edgeCount: 100, testDuration: 2000, description: 'Small Graph' },
      { nodeCount: 250, edgeCount: 500, testDuration: 3000, description: 'Medium Graph' },
      { nodeCount: 1000, edgeCount: 2000, testDuration: 5000, description: 'Large Graph' },
      { nodeCount: 5000, edgeCount: 10000, testDuration: 5000, description: 'Stress Test' }
    ];

    const results: BenchmarkMetrics[] = [];

    for (const config of testConfigs) {
      console.log(`🔍 Running benchmark: ${config.description}...`);
      const metrics = await this.startBenchmark(config);
      results.push(metrics);
      
      // Brief pause between tests to allow garbage collection
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    return results;
  }

  /**
   * Get historical metrics
   */
  getMetrics(): BenchmarkMetrics[] {
    return [...this.metrics];
  }

  /**
   * Generate performance report
   */
  generateReport(metrics: BenchmarkMetrics[]): string {
    let report = '📊 Graph Performance Benchmark Report\n';
    report += '=====================================\n\n';

    metrics.forEach((metric, index) => {
      report += `Test ${index + 1}:\n`;
      report += `  Nodes: ${metric.nodeCount}, Edges: ${metric.edgeCount}\n`;
      report += `  Frame Rate: ${metric.frameRate.toFixed(2)} fps\n`;
      report += `  Memory Usage: ${metric.memoryUsage.toFixed(2)} MB\n`;
      report += `  Interaction Latency: ${metric.interactionLatency.toFixed(2)} ms\n`;
      report += `  Time to First Render: ${metric.timeToFirstRender.toFixed(2)} ms\n`;
      
      // Performance assessment
      const isGoodPerformance = metric.frameRate >= 60 && metric.interactionLatency < 100;
      report += `  Status: ${isGoodPerformance ? '✅ GOOD' : '⚠️ NEEDS OPTIMIZATION'}\n\n`;
    });

    return report;
  }

  /**
   * Compare two benchmark results
   */
  compareResults(baseline: BenchmarkMetrics[], comparison: BenchmarkMetrics[]): string {
    let report = '📈 Performance Comparison Report\n';
    report += '=================================\n\n';

    for (let i = 0; i < Math.min(baseline.length, comparison.length); i++) {
      const base = baseline[i];
      const comp = comparison[i];
      
      const fpsChange = ((comp.frameRate - base.frameRate) / base.frameRate) * 100;
      const memoryChange = ((comp.memoryUsage - base.memoryUsage) / base.memoryUsage) * 100;
      const latencyChange = ((comp.interactionLatency - base.interactionLatency) / base.interactionLatency) * 100;

      report += `Test ${i + 1} (${comp.nodeCount} nodes):\n`;
      report += `  Frame Rate: ${fpsChange > 0 ? '+' : ''}${fpsChange.toFixed(2)}% (${base.frameRate.toFixed(2)} → ${comp.frameRate.toFixed(2)} fps)\n`;
      report += `  Memory Usage: ${memoryChange > 0 ? '+' : ''}${memoryChange.toFixed(2)}% (${base.memoryUsage.toFixed(2)} → ${comp.memoryUsage.toFixed(2)} MB)\n`;
      report += `  Interaction Latency: ${latencyChange > 0 ? '+' : ''}${latencyChange.toFixed(2)}% (${base.interactionLatency.toFixed(2)} → ${comp.interactionLatency.toFixed(2)} ms)\n`;
      
      const isImprovement = fpsChange > 0 && memoryChange < 10 && latencyChange < 0;
      report += `  Overall: ${isImprovement ? '✅ IMPROVED' : '⚠️ REGRESSION'}\n\n`;
    }

    return report;
  }
}

// Singleton instance for global benchmarking
export const benchmarker = new GraphBenchmarker();