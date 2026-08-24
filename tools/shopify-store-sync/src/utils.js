import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

export function fingerprint(value) {
  return crypto.createHash('sha256').update(stableJson(value)).digest('hex');
}

export function ensureOutputDir(directory) { fs.mkdirSync(directory, {recursive: true}); }
export function writeJson(file, value) {
  ensureOutputDir(path.dirname(file));
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, {mode: 0o600});
  fs.renameSync(temporary, file);
}

export function redactError(error) {
  return String(error?.message || error).replace(/shpat_[A-Za-z0-9_-]+/g, '[REDACTED]');
}

export function indexBy(items, keyFn) {
  return new Map(items.map((item) => [keyFn(item), item]));
}
