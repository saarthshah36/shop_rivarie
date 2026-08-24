import {assertDestinationMutation, assertNoSourceMutation, assertSafeRedirect} from './safety.js';

export class ShopifyClient {
  constructor({hostname, token, apiVersion = '2026-07', role, apply = false, fetchImpl = globalThis.fetch}) {
    this.hostname = hostname;
    this.token = token;
    this.apiVersion = apiVersion;
    this.role = role;
    this.apply = apply;
    this.fetch = fetchImpl;
  }

  async query(query, variables = {}) {
    return this.request({query, variables, mutation: false});
  }

  async mutate(query, variables = {}) {
    if (this.role === 'source') assertNoSourceMutation(this.hostname);
    assertDestinationMutation({hostname: this.hostname, apply: this.apply});
    return this.request({query, variables, mutation: true});
  }

  async request({query, variables, mutation}) {
    if (mutation) assertDestinationMutation({hostname: this.hostname, apply: this.apply});
    const endpoint = new URL(`https://${this.hostname}/admin/api/${this.apiVersion}/graphql.json`);
    if (endpoint.hostname !== this.hostname) throw new Error('Shopify endpoint hostname mismatch.');
    const response = await this.fetch(endpoint, {
      method: 'POST',
      redirect: 'manual',
      headers: {'Content-Type': 'application/json', 'X-Shopify-Access-Token': this.token},
      body: JSON.stringify({query, variables}),
    });
    if (response.status >= 300 && response.status < 400) {
      assertSafeRedirect(response.headers.get('location'), this.hostname);
      throw new Error(`Unexpected Shopify redirect (${response.status}).`);
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(`Shopify ${this.role} request failed (${response.status}).`);
    if (payload?.errors?.length) throw new Error(payload.errors.map(({message}) => message).join('; '));
    return payload?.data;
  }

  async paginate({query, variables = {}, connectionPath, pageSize = 100}) {
    const nodes = [];
    let after = null;
    do {
      const data = await this.query(query, {...variables, first: pageSize, after});
      const connection = connectionPath.split('.').reduce((value, key) => value?.[key], data);
      if (!connection) throw new Error(`Missing GraphQL connection: ${connectionPath}`);
      nodes.push(...(connection.nodes || []));
      after = connection.pageInfo?.hasNextPage ? connection.pageInfo.endCursor : null;
    } while (after);
    return nodes;
  }
}

export function createClients(config, fetchImpl) {
  return {
    source: new ShopifyClient({hostname: config.source, token: config.sourceToken, apiVersion: config.apiVersion, role: 'source', apply: false, fetchImpl}),
    destination: new ShopifyClient({hostname: config.destination, token: config.destinationToken, apiVersion: config.apiVersion, role: 'destination', apply: config.apply, fetchImpl}),
  };
}
