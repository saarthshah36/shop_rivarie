import {PAGE_INFO} from './shared.js';

const DEFINITIONS_QUERY = `#graphql
  query MetaobjectDefinitions($first: Int!, $after: String) {
    metaobjectDefinitions(first: $first, after: $after) {
      nodes { id name type description displayNameKey access { admin storefront customerAccount }
        capabilities { publishable { enabled } translatable { enabled } renderable { enabled data { metaTitleKey metaDescriptionKey } } }
        fieldDefinitions { key name description required type { name category } validations { name value } }
      }
      ${PAGE_INFO}
    }
  }`;

const ENTRIES_QUERY = `#graphql
  query Metaobjects($type: String!, $first: Int!, $after: String) {
    metaobjects(type: $type, first: $first, after: $after) {
      nodes { id type handle displayName capabilities { publishable { status } } fields { key type value reference { ... on Node { id } } references(first: 100) { nodes { ... on Node { id } } ${PAGE_INFO} } } }
      ${PAGE_INFO}
    }
  }`;

export const exportMetaobjectDefinitions = (client) => client.paginate({query: DEFINITIONS_QUERY, connectionPath: 'metaobjectDefinitions', pageSize: 50});
export async function exportMetaobjects(client, definitions, report) {
  const entries = [];
  for (const definition of definitions) {
    const values = await client.paginate({query: ENTRIES_QUERY, variables: {type: definition.type}, connectionPath: 'metaobjects', pageSize: 100});
    for (const entry of values) for (const field of entry.fields || []) if (field.references?.pageInfo?.hasNextPage) report.unsupported.push({stage: 'metaobjects', resource: entry.id, field: field.key, reason: 'reference_list_over_100'});
    entries.push(...values);
  }
  return entries;
}
