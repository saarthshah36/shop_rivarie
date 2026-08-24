export const REQUIRED_SOURCE_STORE = 'rivarie.myshopify.com';
export const REQUIRED_DEST_STORE = 'rivarie-dev.myshopify.com';

export function normalizeStoreHostname(value, label = 'store') {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} hostname is required.`);
  const candidate = value.trim().toLowerCase();
  if (candidate.includes('://') || candidate.includes('/') || candidate.includes('?') || candidate.includes('#')) {
    throw new Error(`${label} must be a bare .myshopify.com hostname.`);
  }
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(candidate)) {
    throw new Error(`${label} is not a valid .myshopify.com hostname.`);
  }
  return candidate;
}

export function assertStorePair(source, destination) {
  const normalizedSource = normalizeStoreHostname(source, 'Source store');
  const normalizedDestination = normalizeStoreHostname(destination, 'Destination store');
  if (normalizedSource !== REQUIRED_SOURCE_STORE) {
    throw new Error(`Refusing unexpected source store: ${normalizedSource}`);
  }
  if (normalizedDestination !== REQUIRED_DEST_STORE) {
    throw new Error(`Refusing unexpected destination store: ${normalizedDestination}`);
  }
  if (normalizedSource === normalizedDestination) throw new Error('Source and destination stores must differ.');
  return {source: normalizedSource, destination: normalizedDestination};
}

export function assertDestinationMutation({hostname, apply}) {
  const destination = normalizeStoreHostname(hostname, 'Mutation destination');
  if (!apply) throw new Error('Destination mutation refused: --apply was not explicitly supplied.');
  if (destination !== REQUIRED_DEST_STORE) {
    throw new Error(`Destination mutation refused: expected ${REQUIRED_DEST_STORE}, received ${destination}.`);
  }
  return destination;
}

export function assertNoSourceMutation(hostname) {
  const source = normalizeStoreHostname(hostname, 'Mutation hostname');
  if (source === REQUIRED_SOURCE_STORE) throw new Error('Production is strictly read-only; mutations are forbidden.');
}

export function assertSafeRedirect(location, expectedHostname) {
  if (!location) return;
  const url = new URL(location);
  if (url.hostname.toLowerCase() !== expectedHostname) {
    throw new Error(`Cross-host redirect refused: ${expectedHostname} -> ${url.hostname}`);
  }
}
