const TYPE_TO_MAP = {
  product_reference: 'products', variant_reference: 'variants', collection_reference: 'collections',
  page_reference: 'pages', file_reference: 'files', metaobject_reference: 'metaobjects',
};

export function rewriteMetafieldValue({type, value, resourceMap}) {
  const isList = type.startsWith('list.');
  const baseType = isList ? type.slice(5) : type;
  const mapType = TYPE_TO_MAP[baseType];
  if (!mapType) return rewriteEmbeddedGids(value, resourceMap);
  let parsed;
  try { parsed = isList ? JSON.parse(value) : value; } catch { return unresolved(value, ['invalid_json']); }
  const sourceIds = isList ? parsed : [parsed];
  const unresolvedIds = [];
  const mapped = sourceIds.map((id) => {
    const destinationId = resourceMap.destinationId(mapType, id);
    if (!destinationId) unresolvedIds.push(id);
    return destinationId || id;
  });
  return {value: isList ? JSON.stringify(mapped) : mapped[0], unresolved: unresolvedIds};
}

export function rewriteEmbeddedGids(value, resourceMap) {
  if (typeof value !== 'string' || !value.includes('gid://shopify/')) return {value, unresolved: []};
  const unresolvedIds = [];
  const rewritten = value.replace(/gid:\/\/shopify\/(ProductVariant|Product|Collection|Page|GenericFile|MediaImage|Video|Metaobject)\/\d+/g, (id, kind) => {
    const type = ({Product: 'products', ProductVariant: 'variants', Collection: 'collections', Page: 'pages', GenericFile: 'files', MediaImage: 'files', Video: 'files', Metaobject: 'metaobjects'})[kind];
    const destinationId = resourceMap.destinationId(type, id);
    if (!destinationId) unresolvedIds.push(id);
    return destinationId || id;
  });
  return {value: rewritten, unresolved: [...new Set(unresolvedIds)]};
}

function unresolved(value, unresolvedIds) { return {value, unresolved: unresolvedIds}; }
