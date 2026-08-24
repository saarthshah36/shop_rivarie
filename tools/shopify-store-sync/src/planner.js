import {fingerprint, indexBy} from './utils.js';

export function planByStableKey({stage, source, destination, key, comparable = (item) => item}) {
  const destinationIndex = indexBy(destination, key);
  const operations = [];
  const conflicts = [];
  for (const sourceItem of source) {
    const stableKey = key(sourceItem);
    if (!stableKey) { conflicts.push({stage, reason: 'missing_stable_key', sourceId: sourceItem.id}); continue; }
    const destinationItem = destinationIndex.get(stableKey);
    if (!destinationItem) operations.push({stage, action: 'create', key: stableKey, source: sourceItem});
    else if (fingerprint(comparable(sourceItem)) === fingerprint(comparable(destinationItem))) operations.push({stage, action: 'skip', key: stableKey, source: sourceItem, destination: destinationItem});
    else operations.push({stage, action: 'update', key: stableKey, source: sourceItem, destination: destinationItem});
  }
  return {operations, conflicts};
}

export function summarizePlan(plans) {
  const summary = {};
  for (const plan of plans) {
    summary[plan.stage] ||= {create: 0, update: 0, skip: 0, conflicts: 0, unsupported: 0};
    for (const operation of plan.operations || []) summary[plan.stage][operation.action] += 1;
    summary[plan.stage].conflicts += plan.conflicts?.length || 0;
    summary[plan.stage].unsupported += plan.unsupported?.length || 0;
  }
  return summary;
}
