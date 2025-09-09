# MMV Player QA Harness

This directory contains the automated regression testing suite for the MMV Interactive Fiction Player. The harness provides comprehensive validation of core functionality to ensure release quality and detect regressions.

## Quick Start

```bash
# Run full QA suite (recommended before releases)
npm run qa

# Run individual test suites
npm run qa:preflight    # Basic system validation
npm run qa:trace        # Navigation regression tests  
npm run qa:saves        # Save/load integrity tests
npm run qa:minigames    # Minigame routing validation
```

## Test Suites Overview

### 1. Preflight Checks (`qa:preflight`)
**Script**: `preflight.ts`  
**Purpose**: Validates system readiness and basic functionality

**What it tests**:
- Runtime core imports and dependencies
- Default bundle presence and schema validation
- Engine initialization (GameEngine, NavigationEngine, etc.)
- Save system basic functionality
- System environment and permissions

**When to run**: Before any release, after major changes, in CI/CD pipeline

**Expected output**:
```
🎉 PREFLIGHT CHECK: PASS
✈️  System ready for Phase-10 deployment
```

---

### 2. Golden Navigation Traces (`qa:trace`)
**Script**: `goldenTrace.ts`  
**Purpose**: Regression testing for storylet navigation and choice handling

**What it tests**:
- Deterministic navigation through storylets
- Choice text and target storylet consistency
- Story progression state integrity
- Bundle loading and validation

**How it works**:
1. Loads a minimal demo bundle with known content
2. Seeds RNG deterministically for reproducible results
3. Follows a fixed path of choices: `['go_left', 'explore_grove']`
4. Generates JSON trace comparing storylet transitions
5. Validates against saved golden trace

**Generating new golden trace**:
```bash
# Generate new expected trace (run once after content changes)
npx tsx scripts/harness/goldenTrace.ts

# Validate against existing golden trace  
npm run qa:trace
```

**Trace format**:
```json
{
  "version": "1.0.0",
  "bundleId": "demo-qa-bundle", 
  "seed": 12345,
  "steps": [
    {
      "storyletId": "start",
      "choiceText": "Take the left path", 
      "nextStoryletId": "choice1",
      "step": 1
    }
  ]
}
```

---

### 3. Save/Load Stress Testing (`qa:saves`)
**Script**: `stressSaves.ts`  
**Purpose**: Validates save system integrity under stress

**What it tests**:
- Save/load cycle reliability (100 iterations by default)
- State serialization/deserialization accuracy
- Hash consistency to detect state drift
- Error handling during save operations

**How it works**:
1. Creates complex test bundle with 20 interconnected storylets
2. Makes deterministic choices while repeatedly saving/loading
3. Calculates SHA256 hash of game state before and after each cycle
4. Detects any state drift or serialization issues

**Options**:
```bash
# Full stress test (100 iterations)
npm run qa:saves

# Quick test (10 iterations)  
npx tsx scripts/harness/stressSaves.ts --quick
```

**Success criteria**: 100% save success rate, 0% hash mismatches

---

### 4. Minigame Route Validation (`qa:minigames`)
**Script**: `minigameRoutes.ts`  
**Purpose**: Ensures minigame success/failure paths navigate correctly

**What it tests**:
- Minigame completion routing to correct storylets
- Success reward application and navigation
- Failure consequence handling and routing  
- Template parameter validation

**Test methodology**:
1. Creates test bundle with 3 different minigame types
2. Forces predetermined success/failure outcomes
3. Validates that navigation goes to expected storylets
4. Checks that rewards are applied correctly

**Minigame templates tested**:
- `memory_sequence`: Memory-based challenges
- `logic_sequence`: Logic puzzle solving
- `reaction_time`: Reflex-based games

---

## Directory Structure

```
scripts/harness/
├── README.md                 # This documentation
├── preflight.ts             # System validation checks
├── goldenTrace.ts           # Navigation regression tests
├── stressSaves.ts           # Save/load integrity tests  
├── minigameRoutes.ts        # Minigame routing validation
└── golden/
    └── trace.json           # Expected navigation trace
```

## Dependencies and Setup

### Node.js Requirements
- Node.js 16+ 
- TypeScript support (`tsx` for running .ts files)
- Access to `@mmv/runtime-core` workspace package

### Installation
The harness uses the same dependencies as the main project:

```bash
# Install project dependencies (includes QA harness deps)
pnpm install

# Build runtime-core (required for testing)
pnpm run prebuild
```

### Environment Requirements
- Unix-like environment (macOS, Linux) preferred
- File system read/write permissions
- Network access not required (all tests run locally)

## Integration with CI/CD

### GitHub Actions Example
```yaml
- name: Run QA Harness
  run: |
    pnpm install
    pnpm run prebuild
    pnpm run qa
```

### Pre-commit Hook
```bash
#!/bin/sh
# Run quick validation before commits
npm run qa:preflight && npm run qa:trace --quick
```

## Interpreting Results

### Exit Codes
- **0**: All tests passed
- **1**: Test failures or critical errors

### Common Failure Patterns

**Preflight failures**:
- Missing runtime-core build: Run `pnpm run prebuild`
- Import errors: Check workspace configuration
- Permission issues: Verify file system access

**Golden trace failures**:
- Content changes: Regenerate golden trace with new expected behavior
- Non-deterministic behavior: Check for uncontrolled randomness
- Engine changes: Validate navigation logic updates

**Save/load failures**:  
- Serialization issues: Check SaveStateBlob interface compatibility
- State drift: Look for mutable shared state or timing issues
- Hash mismatches: Verify deterministic state generation

**Minigame failures**:
- Route misconfiguration: Check minigame reward storylet IDs
- Template issues: Verify minigame template implementations
- Missing storylets: Ensure target storylets exist in test bundle

## Extending the Harness

### Adding New Test Suites

1. Create new test script in `scripts/harness/`
2. Follow existing patterns for error handling and reporting
3. Add corresponding npm script to `package.json`
4. Update main `qa` script to include new test
5. Document the new test in this README

### Test Script Template
```typescript
#!/usr/bin/env tsx
/**
 * New Test Suite
 * Description of what this tests
 */

class NewTestHarness {
  async runTests(): Promise<{ passed: boolean; summary: string }> {
    // Implementation
  }
}

async function main() {
  try {
    const harness = new NewTestHarness();
    const result = await harness.runTests();
    
    console.log(result.summary);
    process.exit(result.passed ? 0 : 1);
  } catch (error) {
    console.error('❌ Test harness failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}
```

## Debugging Test Failures

### Verbose Logging
Most test scripts support debug mode for detailed logging:

```bash
# Enable debug output (if supported)
DEBUG=1 npm run qa:trace
```

### Isolating Failures
Run individual test suites to isolate issues:

```bash
npm run qa:preflight  # Check basic system health
npm run qa:trace      # Check navigation logic
npm run qa:saves      # Check save system
npm run qa:minigames  # Check minigame routing
```

### Manual Validation
For complex failures, manually run the problematic operations:

```bash
# Manual golden trace generation
npx tsx scripts/harness/goldenTrace.ts

# Quick save test
npx tsx scripts/harness/stressSaves.ts --quick
```

## Performance Expectations

**Target execution times** (on modern hardware):
- `qa:preflight`: < 5 seconds
- `qa:trace`: < 3 seconds  
- `qa:saves` (full): < 30 seconds
- `qa:minigames`: < 10 seconds
- **Total QA suite**: < 60 seconds

**Resource usage**:
- Peak memory: < 200MB
- Disk I/O: Minimal (mostly in-memory testing)
- Network: None (fully offline)

## Contributing

When modifying the QA harness:

1. **Maintain backward compatibility** with existing test data
2. **Update documentation** for any new test scenarios
3. **Verify tests pass** before committing changes
4. **Consider golden trace updates** if navigation logic changes
5. **Test on multiple platforms** (macOS Intel/ARM minimum)

## Support

For QA harness issues:
1. Check this README for common solutions
2. Verify system meets requirements (Node 16+, permissions, etc.)
3. Run individual test suites to isolate problems  
4. Check main project dependencies are installed (`pnpm install`)
5. Ensure runtime-core is built (`pnpm run prebuild`)

---

*Last Updated: Phase-10 Release Preparation*