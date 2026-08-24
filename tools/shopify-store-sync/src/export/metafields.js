import {METAFIELD_FIELDS, PAGE_INFO} from './shared.js';

const SHOP_QUERY = `#graphql query ShopMetafields($first: Int!, $after: String) { shop { metafields(first: $first, after: $after) { nodes { ${METAFIELD_FIELDS} } ${PAGE_INFO} } } }`;
export const exportShopMetafields = (client) => client.paginate({query: SHOP_QUERY, connectionPath: 'shop.metafields', pageSize: 100});

const DEFINITIONS_QUERY = `#graphql
  query Definitions($ownerType: MetafieldOwnerType!, $first: Int!, $after: String) {
    metafieldDefinitions(ownerType: $ownerType, first: $first, after: $after) {
      nodes { id name description namespace key ownerType type { name category } validations { name value } access { admin storefront customerAccount } capabilities { adminFilterable { enabled } uniqueValues { enabled } } }
      ${PAGE_INFO}
    }
  }`;

export async function exportMetafieldDefinitions(client) {
  const ownerTypes = ['PRODUCT', 'PRODUCTVARIANT', 'COLLECTION', 'PAGE', 'SHOP'];
  const definitions = [];
  for (const ownerType of ownerTypes) definitions.push(...await client.paginate({query: DEFINITIONS_QUERY, variables: {ownerType}, connectionPath: 'metafieldDefinitions', pageSize: 100}));
  return definitions;
}
