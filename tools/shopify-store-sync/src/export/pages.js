import {METAFIELD_FIELDS, PAGE_INFO} from './shared.js';

const QUERY = `#graphql
  query Pages($first: Int!, $after: String) {
    pages(first: $first, after: $after, sortKey: ID) {
      nodes { id title handle body templateSuffix isPublished publishDate metafields(first: 100) { nodes { ${METAFIELD_FIELDS} } ${PAGE_INFO} } }
      ${PAGE_INFO}
    }
  }`;

export async function exportPages(client, report) {
  const pages = await client.paginate({query: QUERY, connectionPath: 'pages', pageSize: 50});
  for (const page of pages) if (page.metafields?.pageInfo?.hasNextPage) report.unsupported.push({stage: 'pages', resource: page.id, reason: 'metafields_over_100'});
  return pages;
}
