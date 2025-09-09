# Content Bundles System

The MMV Player uses a comprehensive content bundle system for managing and distributing interactive fiction content. This document covers the bundle architecture, validation system, testing procedures, and troubleshooting.

## Bundle Architecture

### Directory Layout

Content bundles are stored in a structured directory hierarchy within the application data directory:

```
{APP_DATA_DIR}/
└── content/
    ├── active                           # Points to active bundle directory
    ├── bundle-name_2024-01-15T10:30:00Z/    # Timestamped bundle directory
    │   ├── manifest.json               # Bundle metadata and file registry
    │   ├── arcs.json                   # Story arcs data
    │   ├── storylets.json              # Individual story segments
    │   ├── clues.json                  # Discoverable clues
    │   ├── minigames.json              # Interactive mini-games
    │   └── checksums.json              # SHA-256 integrity hashes
    └── another-bundle_2024-01-16T14:22:15Z/
        └── ...
```

**Key Components:**

- **Bundle Directory**: Named with format `{bundle-id}_{ISO-timestamp}` for versioning
- **Active File**: Text file containing the name of the currently active bundle directory
- **Content Files**: JSON files containing structured game content
- **Manifest**: Bundle metadata including version, dependencies, and file registry
- **Checksums**: SHA-256 hashes for integrity verification

### Atomic Operations Flow

The bundle system ensures data integrity through atomic operations:

1. **Temporary Creation**: New bundles are first created in a `.temp-{uuid}` directory
2. **Content Writing**: All bundle files are written to the temporary location
3. **Checksum Generation**: SHA-256 hashes are calculated for all content files
4. **Atomic Move**: `atomic_move_dir()` renames temp directory to final location
5. **Active Update**: Only after successful creation, the `active` file is updated
6. **Cleanup**: Failed operations automatically clean up temporary directories

```typescript
// Atomic bundle creation workflow
const dirs = await bundleService.prepareBundleDirs(bundleId);
try {
  await bundleService.writeBundleFiles(dirs.tempDir, files);
  await bundleService.finalizeBundle(dirs.tempDir, dirs.finalDir);
  await bundleService.setActive(dirs.finalDirName);
} catch (error) {
  // Temp directory is automatically cleaned up
  throw error;
}
```

## Validation System

### Schema Validation

The bundle system uses comprehensive validation with cross-reference checking:

```typescript
interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    arcs: number;
    storylets: number;
    clues: number;
    minigames: number;
    totalChoices: number;
    brokenReferences: number;
  };
}
```

**Validation Guarantees:**

- **Structure Validation**: All required fields present and correctly typed
- **Reference Integrity**: All storylet → arc, choice → storylet/clue/arc references are valid
- **Entry/Exit Points**: Every arc has valid entry storylets and exit conditions
- **Content Completeness**: No orphaned or unreachable content segments
- **File Integrity**: SHA-256 checksums match for all content files

### Schema Versioning

Bundle manifests include schema version information for compatibility:

```json
{
  "bundleId": "my-story",
  "version": "1.0.0",
  "engineVersion": "1.0.0",
  "schemaVersion": "1.0.0",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "files": {
    "arcs.json": { "size": 1024, "hash": "sha256-abc123..." },
    "storylets.json": { "size": 2048, "hash": "sha256-def456..." }
  }
}
```

**Version Compatibility:**
- **Major Version Changes**: Breaking schema changes, require bundle regeneration
- **Minor Version Changes**: Backward-compatible additions, automatic migration
- **Patch Version Changes**: Bug fixes, no content impact

## Testing Procedures

### Unit Tests

Run the comprehensive test suite:

```bash
pnpm test
```

**Test Coverage:**
- Bundle creation and validation workflows
- Content collection from Zustand stores
- Atomic file operations and error handling
- Schema validation with edge cases
- Checksum generation and verification

**Key Test Files:**
- `tests/publish.spec.ts` - Core publishing functionality
- `tests/validation.spec.ts` - Content validation logic
- `tests/bundle-service.spec.ts` - Bundle file operations

### End-to-End Tests

Run Playwright integration tests:

```bash
pnpm test:e2e
```

**E2E Test Coverage:**
- Complete authoring → publishing → loading workflow
- UI interaction with BundleExportDialog
- Bundle switching and content refresh
- Error handling and recovery scenarios

**Test Scenarios:**
- Create content, publish bundle, verify files created
- Import bundle, verify content loads correctly
- Handle validation errors in UI
- Test bundle directory cleanup on failures

### Smoke Testing

Run automated smoke tests for publishing workflow:

```bash
pnpm smoke:publish
```

**Smoke Test Verification:**
- Creates sample content programmatically
- Publishes bundle using PublishService
- Verifies all expected files exist with correct structure
- Validates checksums and manifest integrity
- Tests bundle loading and store hydration

## Troubleshooting Matrix

### Validation Errors

| Error Type | Symptoms | Resolution |
|------------|----------|------------|
| **Broken References** | "storylet references non-existent arc" | Use BundleExportDialog's jump-to-item feature to navigate to broken reference and fix |
| **Missing Entry Points** | "Arc has no entry storylet" | Set arc.entryStoryletId or mark a storylet with start: true |
| **Orphaned Content** | "Storylet not reachable from any arc" | Add choice linking to orphaned storylet or remove unused content |
| **Invalid Choice Links** | "Choice links to non-existent storylet" | Update choice.toId to valid storylet ID or remove choice |
| **Missing Required Fields** | "Arc name is required" | Fill in all required fields in authoring UI |

### File System Errors

| Error Type | Symptoms | Resolution |
|------------|----------|------------|
| **Permission Denied** | "Failed to create bundle directory" | Check app permissions to write to {APP_DATA_DIR}/content/ |
| **Disk Space** | "No space left on device" | Free up disk space, bundles typically require 1-10MB |
| **Corrupted Bundle** | "Checksum mismatch for arcs.json" | Delete corrupted bundle directory and republish from authoring |
| **Missing Active File** | "No active bundle found" | App will auto-install default bundle, or manually create active file |
| **Temp Directory Cleanup** | ".temp-uuid directory exists" | Safe to manually delete, indicates interrupted bundle creation |

### Bundle Loading Issues

| Issue | Symptoms | Diagnosis | Solution |
|-------|----------|-----------|----------|
| **Empty Content** | No arcs/storylets visible in playtest | Check console for loading errors | Verify bundle files exist and contain valid JSON |
| **Runtime Errors** | App crashes on storylet navigation | Invalid storylet references | Run content validation and fix broken links |
| **Checksum Warnings** | Console warnings about hash mismatches | File corruption or manual editing | Republish bundle from clean authoring state |
| **Store Hydration Failed** | Runtime state not initialized | Bundle loading succeeded but store update failed | Check for circular references in content |

### Performance Issues

| Symptom | Likely Cause | Optimization |
|---------|--------------|--------------|
| **Slow Bundle Creation** | Large number of storylets (>1000) | Consider splitting into multiple arcs |
| **Memory Usage** | All content loaded into memory | Normal for current architecture |
| **Startup Delay** | Bundle verification on every load | Checksums can be disabled for development |

## Development Workflow

### Creating New Bundles

1. **Author Content**: Use the visual editor to create arcs, storylets, clues, and minigames
2. **Validate Early**: Use "Dry Run" feature to check for issues before publishing
3. **Publish Bundle**: Use BundleExportDialog with descriptive name and version
4. **Test Loading**: Verify bundle loads correctly and content is accessible

### Bundle Distribution

1. **Export to ZIP**: Use exportBundleToZip() for sharing (TODO: not yet implemented)
2. **Manual Sharing**: Copy bundle directory from {APP_DATA_DIR}/content/
3. **Remote Publishing**: Use publishToRemote() for online distribution (TODO: not yet implemented)

### Content Updates

1. **Version Management**: Increment version numbers for content changes
2. **Backward Compatibility**: Ensure schema changes don't break existing bundles
3. **Migration**: Implement content migration for schema upgrades
4. **Testing**: Verify updates work with existing save states

## API Reference

### PublishService

```typescript
// Validate and preview bundle without creating files
const dryRunResult = await publishService.dryRun(options);

// Create and publish new bundle
const publishResult = await publishService.publish(options);

// Listen for bundle changes
const unsubscribe = bundleEventEmitter.onBundleChanged(() => {
  // Reload content in UI
});
```

### ContentLoader

```typescript
// Initialize and load active bundle
await contentLoader.initialize();
await contentLoader.loadActive();

// Access loaded content
const arcs = await contentLoader.getArcs();
const storylets = await contentLoader.getStorylets(arcId);
```

### Bundle Store

```typescript
// Monitor bundle loading state
const { status, activeDirName, error } = useBundle();

// Status values: 'idle' | 'loading' | 'ready' | 'error'
```

## Security Considerations

- **Content Validation**: All user content is validated before bundle creation
- **File Integrity**: SHA-256 checksums prevent tampering
- **Path Traversal**: Bundle operations are restricted to content directory
- **Input Sanitization**: All content fields are sanitized during validation

## Future Enhancements

- **Compression**: Bundle compression to reduce file sizes
- **Incremental Updates**: Patch-based bundle updates
- **Remote Sync**: Cloud-based bundle distribution
- **Asset Management**: Support for images, audio, and other media files
- **Bundle Signing**: Cryptographic signatures for publisher verification