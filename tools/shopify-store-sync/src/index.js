#!/usr/bin/env node
import {loadConfig} from './config.js';
import {createClients} from './shopifyClient.js';
import {runSync, runValidation} from './sync.js';
import {redactError} from './utils.js';

const command = process.argv[2] || 'sync';
const args = process.argv.slice(3);

try {
  if (!['sync', 'validate'].includes(command)) throw new Error(`Unknown command '${command}'. Use sync or validate.`);
  const config = loadConfig({argv: args});
  const clients = createClients(config);
  if (command === 'sync') await runSync({config, clients});
  else await runValidation({config: {...config, apply: false, dryRun: true}, clients});
} catch (error) {
  console.error(`Error: ${redactError(error)}`);
  process.exitCode = 1;
}
