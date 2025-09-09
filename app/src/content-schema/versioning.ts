/**
 * Current content schema version
 * Increment this when making breaking changes to the bundle format
 */
export const SCHEMA_VERSION = "1.0.0";

/**
 * Supported schema versions for backwards compatibility
 */
export const SUPPORTED_SCHEMA_VERSIONS = ["1.0.0"];

/**
 * Check if a schema version is supported
 */
export function isSchemaVersionSupported(version: string): boolean {
  return SUPPORTED_SCHEMA_VERSIONS.includes(version);
}

/**
 * Version compatibility matrix
 */
export const VERSION_COMPATIBILITY = {
  "1.0.0": {
    canRead: ["1.0.0"],
    canWrite: ["1.0.0"]
  }
} as const;

/**
 * Check if we can read a bundle with the given schema version
 */
export function canReadSchemaVersion(version: string): boolean {
  return VERSION_COMPATIBILITY[SCHEMA_VERSION as keyof typeof VERSION_COMPATIBILITY]?.canRead.includes(version as any) ?? false;
}

/**
 * Check if we can write a bundle with the given schema version
 */
export function canWriteSchemaVersion(version: string): boolean {
  return VERSION_COMPATIBILITY[SCHEMA_VERSION as keyof typeof VERSION_COMPATIBILITY]?.canWrite.includes(version as any) ?? false;
}