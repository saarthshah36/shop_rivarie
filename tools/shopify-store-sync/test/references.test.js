import test from 'node:test';
import assert from 'node:assert/strict';
import {ResourceMap} from '../src/mapping/resourceMap.js';
import {rewriteMetafieldValue} from '../src/references/rewriteReferences.js';

test('resource reference lists are rewritten through the persisted map', () => {
  const map = new ResourceMap('/tmp/rivarie-sync-test-map-do-not-save.json');
  map.set('products', 'gid://shopify/Product/1', {destinationId: 'gid://shopify/Product/9'});
  const result = rewriteMetafieldValue({
    type: 'list.product_reference', value: JSON.stringify(['gid://shopify/Product/1']), resourceMap: map,
  });
  assert.equal(result.value, JSON.stringify(['gid://shopify/Product/9']));
  assert.deepEqual(result.unresolved, []);
});
