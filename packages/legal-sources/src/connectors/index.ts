/**
 * Public surface of the connector subsystem.
 *
 * Kept narrow: callers either need types (for storage / display), the
 * connector classes (to build their own registry), the chunk/normalize
 * utilities (to extend a custom connector), or the prebuilt Turkey
 * placeholder registry. They never need internal helpers.
 */
export * from './types.js';
export * from './connector.js';
export * from './registry.js';
export * from './checksum.js';
export * from './validate.js';
export * from './cache.js';
export * from './rate-limit.js';
export * from './normalize/index.js';
export * from './chunk/index.js';
export * from './impl/index.js';
export * from './fixtures/index.js';
export * from './configs/index.js';
