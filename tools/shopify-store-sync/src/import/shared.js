import {redactError} from '../utils.js';

export async function applyOperations({client, plan, handler, report, continueOnError = false}) {
  for (const operation of plan.operations) {
    if (operation.action === 'skip') continue;
    try {
      const result = await handler(client, operation);
      report.applied.push({stage: plan.stage, action: operation.action, key: operation.key, result});
    } catch (error) {
      report.errors.push({stage: plan.stage, action: operation.action, key: operation.key, error: redactError(error)});
      if (!continueOnError) throw error;
    }
  }
}

export function throwUserErrors(payload, operation) {
  const errors = payload?.userErrors || [];
  if (errors.length) throw new Error(`${operation}: ${errors.map(({field, message}) => `${field?.join('.') || 'input'} ${message}`).join('; ')}`);
  return payload;
}
