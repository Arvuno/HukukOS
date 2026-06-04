export * from './adapter.js';
export * from './registry.js';
export * from './adapters/fixture.js';
export * from './adapters/mevzuat-gov-tr.js';
export * from './adapters/yargitay.js';
export * from './adapters/danistay.js';
export * from './adapters/aym.js';

// The modular connector subsystem (discover → fetch → normalize → chunk → validate).
// Lives next to the existing adapter API; consumers can pick whichever surface
// fits their use case. Adding a new connector here does NOT require any change
// to packages/rag or any other downstream consumer.
export * as connectors from './connectors/index.js';
