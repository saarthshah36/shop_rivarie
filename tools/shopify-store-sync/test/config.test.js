import test from 'node:test';
import assert from 'node:assert/strict';
import {parseArgs} from '../src/config.js';

test('dry-run is the default', () => {
  assert.deepEqual(parseArgs([]), {apply: false, dryRun: true, only: null, strict: false});
});

test('--apply is required to enable writes', () => {
  assert.equal(parseArgs(['--apply']).apply, true);
  assert.equal(parseArgs(['--apply']).dryRun, false);
});

test('a later --dry-run disables apply', () => {
  assert.equal(parseArgs(['--apply', '--dry-run']).apply, false);
});

test('only accepts supported selective stages', () => {
  assert.equal(parseArgs(['--only', 'products']).only, 'products');
  assert.throws(() => parseArgs(['--only', 'customers']), /Invalid --only stage/);
});
