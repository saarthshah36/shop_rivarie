import {rewriteMetafieldValue} from '../references/rewriteReferences.js';
import {throwUserErrors} from './shared.js';

const CREATE_DEFINITION = `#graphql mutation CreateMetaobjectDefinition($definition: MetaobjectDefinitionCreateInput!) { metaobjectDefinitionCreate(definition: $definition) { metaobjectDefinition { id type } userErrors { field message code } } }`;
const CREATE = `#graphql mutation CreateMetaobject($metaobject: MetaobjectCreateInput!) { metaobjectCreate(metaobject: $metaobject) { metaobject { id type handle } userErrors { field message code } } }`;
const UPDATE = `#graphql mutation UpdateMetaobject($id: ID!, $metaobject: MetaobjectUpdateInput!) { metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id type handle } userErrors { field message code } } }`;

export async function createMetaobjectDefinition(client, operation) {
  const source = operation.source;
  const definition = {name: source.name, type: source.type, description: source.description, displayNameKey: source.displayNameKey,
    access: source.access, capabilities: source.capabilities,
    fieldDefinitions: source.fieldDefinitions.map(({key, name, description, required, type, validations}) => ({key, name, description, required, type: type.name, validations}))};
  const data = await client.mutate(CREATE_DEFINITION, {definition: stripEmpty(definition)});
  return throwUserErrors(data.metaobjectDefinitionCreate, 'metaobjectDefinitionCreate').metaobjectDefinition;
}

export async function upsertMetaobject(client, operation, resourceMap, unresolved) {
  const source = operation.source;
  const fields = source.fields.map((field) => {
    const rewritten = rewriteMetafieldValue({type: field.type, value: field.value, resourceMap});
    if (rewritten.unresolved.length) unresolved.push({metaobject: source.id, field: field.key, ids: rewritten.unresolved});
    return {key: field.key, value: rewritten.value};
  });
  const metaobject = {type: source.type, handle: source.handle, fields, capabilities: source.capabilities};
  const data = operation.action === 'create' ? await client.mutate(CREATE, {metaobject}) : await client.mutate(UPDATE, {id: operation.destination.id, metaobject: {fields, capabilities: source.capabilities}});
  const payload = operation.action === 'create' ? data.metaobjectCreate : data.metaobjectUpdate;
  return throwUserErrors(payload, `metaobject${operation.action}`).metaobject;
}
function stripEmpty(value) { return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== null && item !== undefined)); }
