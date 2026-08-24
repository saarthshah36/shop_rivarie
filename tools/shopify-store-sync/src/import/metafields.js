import {rewriteMetafieldValue} from '../references/rewriteReferences.js';
import {throwUserErrors} from './shared.js';

const SET = `#graphql mutation SetMetafields($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { metafields { id namespace key ownerType } userErrors { field message code } } }`;
const CREATE_DEFINITION = `#graphql mutation CreateDefinition($definition: MetafieldDefinitionInput!) { metafieldDefinitionCreate(definition: $definition) { createdDefinition { id namespace key ownerType } userErrors { field message code } } }`;

export async function createMetafieldDefinition(client, operation) {
  const source = operation.source;
  const definition = {name: source.name, description: source.description, namespace: source.namespace, key: source.key,
    ownerType: source.ownerType, type: source.type.name, validations: source.validations?.map(({name, value}) => ({name, value}))};
  const data = await client.mutate(CREATE_DEFINITION, {definition});
  return throwUserErrors(data.metafieldDefinitionCreate, 'metafieldDefinitionCreate').createdDefinition;
}

export async function setMetafields(client, {ownerId, metafields, resourceMap, unresolved}) {
  const inputs = metafields.map((metafield) => {
    const rewritten = rewriteMetafieldValue({type: metafield.type, value: metafield.value, resourceMap});
    if (rewritten.unresolved.length) unresolved.push({ownerId, namespace: metafield.namespace, key: metafield.key, ids: rewritten.unresolved});
    return {ownerId, namespace: metafield.namespace, key: metafield.key, type: metafield.type, value: rewritten.value};
  });
  const results = [];
  for (let index = 0; index < inputs.length; index += 25) {
    const data = await client.mutate(SET, {metafields: inputs.slice(index, index + 25)});
    results.push(...(throwUserErrors(data.metafieldsSet, 'metafieldsSet').metafields || []));
  }
  return results;
}
