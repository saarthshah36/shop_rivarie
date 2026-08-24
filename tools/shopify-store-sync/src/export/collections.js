import {METAFIELD_FIELDS, PAGE_INFO} from './shared.js';

const QUERY = `#graphql
  query Collections($first: Int!, $after: String) {
    collections(first: $first, after: $after, sortKey: ID) {
      nodes {
        id title handle descriptionHtml sortOrder templateSuffix
        image { id url altText width height }
        seo { title description }
        ruleSet { appliedDisjunctively rules { column relation condition conditionObject { ... on CollectionRuleMetafieldCondition { metafieldDefinition { id namespace key ownerType } } } } }
        products(first: 250) { nodes { id handle } ${PAGE_INFO} }
        metafields(first: 100) { nodes { ${METAFIELD_FIELDS} } ${PAGE_INFO} }
        resourcePublicationsV2(first: 100) { nodes { publication { id name catalogType } isPublished publishDate } ${PAGE_INFO} }
      }
      ${PAGE_INFO}
    }
  }`;

export async function exportCollections(client, report) {
  const collections = await client.paginate({query: QUERY, connectionPath: 'collections', pageSize: 50});
  for (const collection of collections) {
    if (collection.products?.pageInfo?.hasNextPage) report.unsupported.push({stage: 'collections', resource: collection.id, reason: 'membership_over_250_requires_followup_pagination'});
    if (collection.metafields?.pageInfo?.hasNextPage) report.unsupported.push({stage: 'collections', resource: collection.id, reason: 'metafields_over_100'});
  }
  return collections;
}
