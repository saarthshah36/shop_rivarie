import {METAFIELD_FIELDS, PAGE_INFO} from './shared.js';

const QUERY = `#graphql
  query Products($first: Int!, $after: String) {
    products(first: $first, after: $after, sortKey: ID) {
      nodes {
        id title handle descriptionHtml vendor productType tags status templateSuffix
        seo { title description }
        options { id name position optionValues { id name hasVariants } }
        variants(first: 100) { nodes { id title sku barcode price compareAtPrice position inventoryPolicy taxable
          selectedOptions { name value }
          inventoryItem { id tracked requiresShipping measurement { weight { value unit } } countryCodeOfOrigin harmonizedSystemCode }
          metafields(first: 100) { nodes { ${METAFIELD_FIELDS} } ${PAGE_INFO} }
        } ${PAGE_INFO} }
        media(first: 100) { nodes { id alt mediaContentType status ... on MediaImage { image { url width height } } ... on Video { sources { url format mimeType width height } } ... on ExternalVideo { originUrl embedUrl host } ... on Model3d { sources { url format mimeType filesize } } } ${PAGE_INFO} }
        metafields(first: 100) { nodes { ${METAFIELD_FIELDS} } ${PAGE_INFO} }
        resourcePublicationsV2(first: 100) { nodes { publication { id name catalogType } isPublished publishDate } ${PAGE_INFO} }
      }
      ${PAGE_INFO}
    }
  }`;

export async function exportProducts(client, report) {
  const products = await client.paginate({query: QUERY, connectionPath: 'products', pageSize: 50});
  for (const product of products) {
    for (const field of ['variants', 'media', 'metafields', 'resourcePublicationsV2']) {
      if (product[field]?.pageInfo?.hasNextPage) report.unsupported.push({stage: 'products', resource: product.id, reason: `${field}_over_100_requires_followup_pagination`});
    }
    for (const variant of product.variants?.nodes || []) if (variant.metafields?.pageInfo?.hasNextPage) report.unsupported.push({stage: 'products', resource: variant.id, reason: 'variant_metafields_over_100'});
  }
  return products;
}
