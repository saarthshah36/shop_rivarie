import test from 'node:test';
import assert from 'node:assert/strict';
import {assertDestinationMutation, assertStorePair} from '../src/safety.js';
import {ShopifyClient} from '../src/shopifyClient.js';

test('only the exact approved store pair is accepted', () => {
  assert.deepEqual(assertStorePair('rivarie.myshopify.com', 'rivarie-dev.myshopify.com'), {
    source: 'rivarie.myshopify.com', destination: 'rivarie-dev.myshopify.com',
  });
  assert.throws(() => assertStorePair('rivarie.myshopify.com', 'rivarie.myshopify.com'), /unexpected destination/);
});

test('destination mutation requires explicit apply', () => {
  assert.throws(() => assertDestinationMutation({hostname: 'rivarie-dev.myshopify.com', apply: false}), /--apply/);
  assert.throws(() => assertDestinationMutation({hostname: 'rivarie.myshopify.com', apply: true}), /expected rivarie-dev/);
});

test('source client refuses mutation before fetch', async () => {
  let calls = 0;
  const client = new ShopifyClient({
    hostname: 'rivarie.myshopify.com', token: 'redacted', role: 'source', apply: false,
    fetchImpl: async () => { calls += 1; throw new Error('must not fetch'); },
  });
  await assert.rejects(client.mutate('mutation { test }'), /strictly read-only/);
  assert.equal(calls, 0);
});

test('dry-run destination refuses mutation before fetch', async () => {
  let calls = 0;
  const client = new ShopifyClient({
    hostname: 'rivarie-dev.myshopify.com', token: 'redacted', role: 'destination', apply: false,
    fetchImpl: async () => { calls += 1; throw new Error('must not fetch'); },
  });
  await assert.rejects(client.mutate('mutation { test }'), /--apply/);
  assert.equal(calls, 0);
});

test('apply request targets only the exact dev GraphQL endpoint', async () => {
  let requested;
  const client = new ShopifyClient({
    hostname: 'rivarie-dev.myshopify.com', token: 'redacted', role: 'destination', apply: true,
    fetchImpl: async (url) => {
      requested = url;
      return {ok: true, status: 200, json: async () => ({data: {ok: true}})};
    },
  });
  await client.mutate('mutation { test }');
  assert.equal(requested.hostname, 'rivarie-dev.myshopify.com');
  assert.equal(requested.pathname, '/admin/api/2026-07/graphql.json');
});
