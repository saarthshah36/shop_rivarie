import {throwUserErrors} from './shared.js';

const MUTATION = `#graphql
  mutation SyncProduct($identifier: ProductSetIdentifiers, $input: ProductSetInput!) {
    productSet(identifier: $identifier, input: $input, synchronous: true) {
      product { id handle variants(first: 250) { nodes { id sku selectedOptions { name value } } } }
      userErrors { field message code }
    }
  }`;

export async function upsertProduct(client, operation) {
  const source = operation.source;
  const input = {
    title: source.title, handle: source.handle, descriptionHtml: source.descriptionHtml,
    vendor: source.vendor, productType: source.productType, tags: source.tags,
    status: source.status, templateSuffix: source.templateSuffix,
    seo: clean(source.seo),
    files: (source.media?.nodes || []).map(mediaInput).filter(Boolean),
    productOptions: (source.options || []).map(({name, position, optionValues}) => ({name, position, values: optionValues.map(({name: value}) => ({name: value}))})),
    variants: (source.variants?.nodes || []).map((variant) => ({
      barcode: variant.barcode, sku: variant.sku, price: variant.price,
      compareAtPrice: variant.compareAtPrice, position: variant.position,
      inventoryPolicy: variant.inventoryPolicy, taxable: variant.taxable,
      optionValues: variant.selectedOptions.map(({name: optionName, value: name}) => ({optionName, name})),
      inventoryItem: clean({tracked: variant.inventoryItem?.tracked, requiresShipping: variant.inventoryItem?.requiresShipping,
        measurement: variant.inventoryItem?.measurement?.weight ? {weight: variant.inventoryItem.measurement.weight} : undefined,
        countryCodeOfOrigin: variant.inventoryItem?.countryCodeOfOrigin, harmonizedSystemCode: variant.inventoryItem?.harmonizedSystemCode}),
    })),
  };
  const identifier = operation.destination?.id ? {id: operation.destination.id} : {handle: source.handle};
  const data = await client.mutate(MUTATION, {identifier, input: clean(input)});
  return throwUserErrors(data.productSet, 'productSet').product;
}

function mediaInput(media) {
  const originalSource = media.image?.url || media.sources?.find(({url}) => url)?.url || media.originUrl;
  if (!originalSource) return null;
  const contentType = ({IMAGE: 'IMAGE', VIDEO: 'VIDEO', EXTERNAL_VIDEO: 'EXTERNAL_VIDEO', MODEL_3D: 'MODEL_3D'})[media.mediaContentType];
  return contentType ? {originalSource, contentType, alt: media.alt || undefined} : null;
}

function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== null && item !== undefined && item !== '').map(([key, item]) => [key, clean(item)]));
}
