export * from './turkey/index.js';

import { OfficialSearchPagePlaceholderConnector } from '../impl/official-search-page-placeholder.connector.js';
import { LocalFixtureConnector } from '../impl/local-fixture.connector.js';
import { ConnectorRegistry } from '../registry.js';
import { ALL_FIXTURES } from '../fixtures/index.js';
import {
  ALL_TURKEY_SOURCE_INFOS,
  TR_CONSTITUTION_SOURCE_INFO,
} from './turkey/index.js';

/**
 * Build a registry that pre-loads every Turkey placeholder connector AND
 * a local-fixture connector that serves the bundled Constitution / TBK
 * / KVKK fixtures. Production deployments call this, then replace the
 * placeholders with real connectors as operators wire them up.
 */
export function createTurkeyPlaceholderRegistry(): ConnectorRegistry {
  const r = new ConnectorRegistry();
  for (const info of ALL_TURKEY_SOURCE_INFOS) {
    r.register(new OfficialSearchPagePlaceholderConnector({ info }));
  }
  // Local fixtures are filed under the constitution id so that dev mode
  // ships at least one *working* document — operators ergonomically swap
  // it for a real connector when one becomes available.
  r.unregister(TR_CONSTITUTION_SOURCE_INFO.id);
  r.register(
    new LocalFixtureConnector({
      info: {
        ...TR_CONSTITUTION_SOURCE_INFO,
        connectorType: 'local_fixture',
        requiresNetwork: false,
        termsNotice: {
          ...TR_CONSTITUTION_SOURCE_INFO.termsNotice,
          acknowledged: true,
        },
      },
      fixtures: ALL_FIXTURES,
    }),
  );
  return r;
}
