import {throwUserErrors} from './shared.js';

const CREATE = `#graphql mutation CreateCollection($input: CollectionInput!) { collectionCreate(input: $input) { collection { id handle } userErrors { field message code } } }`;
const UPDATE = `#graphql mutation UpdateCollection($input: CollectionInput!) { collectionUpdate(input: $input) { collection { id handle } userErrors { field message code } } }`;

export async function upsertCollection(client, operation, resourceMap) {
  const source = operation.source;
  const products = (source.products?.nodes || []).map(({id}) => resourceMap.destinationId('products', id)).filter(Boolean);
  const input = clean({id: operation.destination?.id, title: source.title, handle: source.handle,
    descriptionHtml: source.descriptionHtml, sortOrder: source.sortOrder, templateSuffix: source.templateSuffix,
    seo: source.seo, image: source.image?.url ? {src: source.image.url, altText: source.image.altText} : undefined,
    products: operation.action === 'create' && !source.ruleSet ? products : undefined,
    ruleSet: remapRuleSet(source.ruleSet, resourceMap),
  });
  const data = operation.action === 'create' ? await client.mutate(CREATE, {input}) : await client.mutate(UPDATE, {input});
  const payload = operation.action === 'create' ? data.collectionCreate : data.collectionUpdate;
  return throwUserErrors(payload, `collection${operation.action}`).collection;
}

function remapRuleSet(ruleSet, map) {
  if (!ruleSet) return undefined;
  return {...ruleSet, rules: ruleSet.rules.map(({conditionObject, ...rule}) => ({...rule,
    conditionObjectId: conditionObject?.metafieldDefinition?.id ? map.destinationId('metafieldDefinitions', conditionObject.metafieldDefinition.id) : undefined,
  }))};
}
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== null && item !== undefined && item !== '').map(([key, item]) => [key, clean(item)]));
}
