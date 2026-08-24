import path from 'node:path';
import {writeJson} from './utils.js';

export function buildValidationReport({source, destination, plans, unsupported, unresolved, errors = []}) {
  const counts = {
    products: compare(source.products, destination.products),
    variants: compare(flatten(source.products, 'variants'), flatten(destination.products, 'variants')),
    collections: compare(source.collections, destination.collections),
    pages: compare(source.pages, destination.pages),
    menus: compare(source.menus, destination.menus),
    files: compare(source.files, destination.files),
    metafieldDefinitions: compare(source.metafieldDefinitions, destination.metafieldDefinitions),
    metaobjectDefinitions: compare(source.metaobjectDefinitions, destination.metaobjectDefinitions),
    metaobjects: compare(source.metaobjects, destination.metaobjects),
    shopMetafields: compare(source.shopMetafields, destination.shopMetafields),
    productMetafields: compare(flattenNodes(source.products, 'metafields'), flattenNodes(destination.products, 'metafields')),
    variantMetafields: compare(flattenVariants(source.products, 'metafields'), flattenVariants(destination.products, 'metafields')),
    collectionMetafields: compare(flattenNodes(source.collections, 'metafields'), flattenNodes(destination.collections, 'metafields')),
    pageMetafields: compare(flattenNodes(source.pages, 'metafields'), flattenNodes(destination.pages, 'metafields')),
  };
  return {generatedAt: new Date().toISOString(), counts, plans, missingMedia: unsupported.filter(({stage}) => stage === 'files' || stage === 'products'), unresolvedReferences: unresolved, unsupported, errors};
}

export function writeValidationReport(outputDir, report) {
  const file = path.join(outputDir, 'validation-report.json');
  writeJson(file, report);
  return file;
}

function compare(source = [], destination = []) { return {source: source?.length || 0, destination: destination?.length || 0, difference: (destination?.length || 0) - (source?.length || 0)}; }
function flatten(products = [], field) { return products.flatMap((product) => product[field]?.nodes || []); }
function flattenNodes(resources = [], field) { return resources.flatMap((resource) => resource[field]?.nodes || []); }
function flattenVariants(products = [], field) { return products.flatMap((product) => product.variants?.nodes || []).flatMap((variant) => variant[field]?.nodes || []); }
