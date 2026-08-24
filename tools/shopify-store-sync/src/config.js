import fs from 'node:fs';
import path from 'node:path';
import {assertStorePair} from './safety.js';

export const STAGES = ['files', 'products', 'collections', 'pages', 'definitions', 'metaobjects', 'metafields', 'menus', 'publications'];
export const SELECTABLE_STAGES = ['products', 'collections', 'pages', 'menus', 'metafields', 'metaobjects', 'files', 'definitions', 'publications'];

export function loadEnvFile(file = path.resolve('.env')) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function parseArgs(argv) {
  const result = {apply: false, dryRun: true, only: null, strict: false};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--apply') { result.apply = true; result.dryRun = false; }
    else if (arg === '--dry-run') { result.dryRun = true; result.apply = false; }
    else if (arg === '--strict') result.strict = true;
    else if (arg === '--only') result.only = argv[++index];
    else if (arg.startsWith('--only=')) result.only = arg.slice('--only='.length);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (result.only && !SELECTABLE_STAGES.includes(result.only)) {
    throw new Error(`Invalid --only stage '${result.only}'. Expected one of: ${SELECTABLE_STAGES.join(', ')}`);
  }
  return result;
}

export function loadConfig({argv = [], requireTokens = true} = {}) {
  loadEnvFile();
  const args = parseArgs(argv);
  const stores = assertStorePair(process.env.SHOPIFY_SOURCE_STORE, process.env.SHOPIFY_DEST_STORE);
  const config = {
    ...args,
    ...stores,
    apiVersion: process.env.SHOPIFY_API_VERSION || '2026-07',
    sourceToken: process.env.SHOPIFY_SOURCE_ACCESS_TOKEN,
    destinationToken: process.env.SHOPIFY_DEST_ACCESS_TOKEN,
    stages: args.only ? expandStage(args.only) : STAGES,
    outputDir: path.resolve('output'),
  };
  if (!/^2026-07$/.test(config.apiVersion)) throw new Error('SHOPIFY_API_VERSION must be 2026-07 for this utility.');
  if (requireTokens && (!config.sourceToken || !config.destinationToken)) {
    throw new Error('Both Shopify access tokens are required. Copy .env.example to .env and supply tokens.');
  }
  return config;
}

function expandStage(stage) {
  if (stage === 'metafields') return ['definitions', 'metafields'];
  if (stage === 'metaobjects') return ['definitions', 'metaobjects'];
  return [stage];
}
