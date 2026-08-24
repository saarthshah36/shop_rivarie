import path from 'node:path';
import * as exporters from './export/index.js';
import * as importers from './import/index.js';
import {applyOperations} from './import/shared.js';
import {ResourceMap} from './mapping/resourceMap.js';
import {planByStableKey, summarizePlan} from './planner.js';
import {buildValidationReport, writeValidationReport} from './validate.js';
import {ensureOutputDir, writeJson} from './utils.js';

const PUBLICATIONS_QUERY = `#graphql query Publications($first: Int!, $after: String) { publications(first: $first, after: $after) { nodes { id name catalogType } pageInfo { hasNextPage endCursor } } }`;

export async function runSync({config, clients}) {
  ensureOutputDir(config.outputDir);
  printSummary(config);
  const report = {unsupported: [], unresolved: [], errors: [], applied: []};
  const source = await exportStore(clients.source, config.stages, report);
  const destination = await exportStore(clients.destination, config.stages, report);
  writeJson(path.join(config.outputDir, 'source-snapshot.json'), source);
  writeJson(path.join(config.outputDir, 'destination-snapshot.json'), destination);

  const plans = buildPlans(source, destination, config.stages);
  const summary = summarizePlan(plans);
  writeJson(path.join(config.outputDir, 'sync-plan.json'), {mode: config.apply ? 'apply' : 'dry-run', destination: config.destination, summary, plans: serializablePlans(plans), unsupported: report.unsupported});
  console.log(JSON.stringify(summary, null, 2));

  const resourceMap = new ResourceMap(path.join(config.outputDir, 'resource-map.json'));
  seedExistingMappings(plans, resourceMap);
  seedReferenceMappings(plans, resourceMap);
  if (config.apply) await applyPlans({plans, clients, resourceMap, report});
  resourceMap.save();

  const validation = buildValidationReport({source, destination, plans: summary, unsupported: report.unsupported, unresolved: report.unresolved, errors: report.errors});
  const validationFile = writeValidationReport(config.outputDir, validation);
  writeJson(path.join(config.outputDir, 'execution-report.json'), {...report, mode: config.apply ? 'apply' : 'dry-run', destination: config.destination});
  console.log(`${config.apply ? 'Apply' : 'Dry-run'} complete. Validation report: ${validationFile}`);
  return {source, destination, plans, summary, report};
}

export async function runValidation({config, clients}) {
  printSummary({...config, apply: false, dryRun: true});
  const report = {unsupported: [], unresolved: [], errors: [], applied: []};
  const source = await exportStore(clients.source, config.stages, report);
  const destination = await exportStore(clients.destination, config.stages, report);
  const plans = buildPlans(source, destination, config.stages);
  const validation = buildValidationReport({source, destination, plans: summarizePlan(plans), unsupported: report.unsupported, unresolved: report.unresolved});
  const file = writeValidationReport(config.outputDir, validation);
  console.log(`Validation complete: ${file}`);
  return validation;
}

function printSummary(config) {
  console.log('Rivarie Shopify store sync');
  console.log(`Mode: ${config.apply ? 'APPLY (writes enabled)' : 'DRY RUN (no writes)'}`);
  console.log(`Source (strictly read-only): ${config.source}`);
  console.log(`Destination: ${config.destination}`);
  console.log(`Stages: ${config.stages.join(', ')}`);
}

async function exportStore(client, stages, report) {
  const snapshot = {shopId: null, products: [], collections: [], pages: [], menus: [], files: [], metafieldDefinitions: [], metaobjectDefinitions: [], metaobjects: [], shopMetafields: [], publications: []};
  const needsProducts = stages.some((stage) => ['products', 'metafields', 'publications'].includes(stage));
  const needsCollections = stages.some((stage) => ['collections', 'metafields', 'publications'].includes(stage));
  const needsPages = stages.some((stage) => ['pages', 'metafields'].includes(stage));
  if (stages.includes('files')) snapshot.files = await exporters.exportFiles(client, report);
  if (needsProducts) snapshot.products = await exporters.exportProducts(client, report);
  if (needsCollections) snapshot.collections = await exporters.exportCollections(client, report);
  if (needsPages) snapshot.pages = await exporters.exportPages(client, report);
  if (stages.includes('menus')) snapshot.menus = await exporters.exportMenus(client, report);
  if (stages.includes('definitions') || stages.includes('metafields')) snapshot.metafieldDefinitions = await exporters.exportMetafieldDefinitions(client);
  if (stages.includes('metafields')) {
    snapshot.shopId = (await client.query(`query ShopId { shop { id } }`)).shop.id;
    snapshot.shopMetafields = await exporters.exportShopMetafields(client);
  }
  if (stages.includes('definitions') || stages.includes('metaobjects')) snapshot.metaobjectDefinitions = await exporters.exportMetaobjectDefinitions(client);
  if (stages.includes('metaobjects')) snapshot.metaobjects = await exporters.exportMetaobjects(client, snapshot.metaobjectDefinitions, report);
  if (stages.includes('publications')) snapshot.publications = await client.paginate({query: PUBLICATIONS_QUERY, connectionPath: 'publications', pageSize: 100});
  return snapshot;
}

function buildPlans(source, destination, stages) {
  const plans = [];
  const add = (stage, sourceItems, destinationItems, key) => { if (stages.includes(stage)) plans.push({stage, ...planByStableKey({stage, source: sourceItems, destination: destinationItems, key, comparable: comparableResource})}); };
  add('files', source.files, destination.files, fileKey);
  add('products', source.products, destination.products, ({handle}) => handle);
  add('collections', source.collections, destination.collections, ({handle}) => handle);
  add('pages', source.pages, destination.pages, ({handle}) => handle);
  if (stages.includes('definitions')) {
    add('metafieldDefinitions', source.metafieldDefinitions, destination.metafieldDefinitions, (item) => `${item.ownerType}:${item.namespace}:${item.key}`);
    add('metaobjectDefinitions', source.metaobjectDefinitions, destination.metaobjectDefinitions, ({type}) => type);
  }
  add('metaobjects', source.metaobjects, destination.metaobjects, (item) => `${item.type}:${item.handle}`);
  add('menus', source.menus, destination.menus, ({handle}) => handle);
  if (stages.includes('metafields')) plans.push({
    stage: 'metafields', operations: [], conflicts: [],
    sourceShopMetafields: source.shopMetafields,
    destinationShopId: destination.shopId,
    sourceResources: {products: source.products, collections: source.collections, pages: source.pages},
    destinationResources: {products: destination.products, collections: destination.collections, pages: destination.pages},
  });
  if (stages.includes('publications')) plans.push({stage: 'publications', operations: [], conflicts: [], source, destination});
  return plans;
}

function comparableResource(value) {
  if (Array.isArray(value)) return value.map(comparableResource);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !['id', 'createdAt', 'updatedAt', 'pageInfo', 'fileStatus', 'status'].includes(key)).map(([key, item]) => [key, comparableResource(item)]));
}
function fileKey(file) { return `${file.__typename || 'File'}:${file.filename || file.alt || file.url?.split('/').pop() || file.id}`; }
function serializablePlans(plans) { return plans.map(({stage, operations, conflicts}) => ({stage, operations: operations.map(({action, key}) => ({action, key})), conflicts})); }

function seedExistingMappings(plans, map) {
  for (const plan of plans) for (const operation of plan.operations) if (operation.destination?.id) map.set(mapType(plan.stage), operation.source.id, {destinationId: operation.destination.id, stableKey: operation.key});
}

function seedReferenceMappings(plans, map) {
  const metafields = plans.find(({stage}) => stage === 'metafields');
  if (metafields) {
    for (const type of ['products', 'collections', 'pages']) {
      seedByHandle(type, metafields.sourceResources[type], metafields.destinationResources[type], map);
    }
  }
  const publications = plans.find(({stage}) => stage === 'publications');
  if (publications) {
    seedByHandle('products', publications.source.products, publications.destination.products, map);
    seedByHandle('collections', publications.source.collections, publications.destination.collections, map);
  }
}

function seedByHandle(type, source, destination, map) {
  const byHandle = new Map((destination || []).map((item) => [item.handle, item]));
  for (const item of source || []) {
    const match = byHandle.get(item.handle);
    if (!match) continue;
    map.set(type, item.id, {destinationId: match.id, stableKey: item.handle});
    if (type === 'products') mapProductVariants(item, match, map);
  }
}

async function applyPlans({plans, clients, resourceMap, report}) {
  for (const plan of plans) {
    const handler = handlerFor(plan.stage, resourceMap, report);
    if (!handler) continue;
    await applyOperations({client: clients.destination, plan, handler: async (client, operation) => {
      const result = await handler(client, operation);
      if (result?.id) {
        resourceMap.set(mapType(plan.stage), operation.source.id, {destinationId: result.id, stableKey: operation.key});
        if (plan.stage === 'products') mapProductVariants(operation.source, result, resourceMap);
      }
      return result;
    }, report, continueOnError: plan.stage === 'files'});
    resourceMap.save();
  }
  if (plans.some(({stage}) => stage === 'metafields')) await applyMetafields({plans, client: clients.destination, resourceMap, report});
  if (plans.some(({stage}) => stage === 'publications')) await applyPublications({plans, client: clients.destination, resourceMap, report});
}

function handlerFor(stage, map, report) {
  return ({files: importers.createFile, products: importers.upsertProduct,
    collections: (client, operation) => importers.upsertCollection(client, operation, map),
    pages: importers.upsertPage,
    metafieldDefinitions: importers.createMetafieldDefinition,
    metaobjectDefinitions: importers.createMetaobjectDefinition,
    metaobjects: (client, operation) => importers.upsertMetaobject(client, operation, map, report.unresolved),
    menus: (client, operation) => importers.upsertMenu(client, operation, map),
  })[stage];
}

async function applyMetafields({plans, client, resourceMap, report}) {
  const metafieldPlan = plans.find(({stage}) => stage === 'metafields');
  for (const type of ['products', 'collections', 'pages']) for (const source of metafieldPlan.sourceResources[type] || []) {
    const ownerId = resourceMap.destinationId(type, source.id);
    const metafields = source.metafields?.nodes || [];
    if (ownerId && metafields.length) await importers.setMetafields(client, {ownerId, metafields, resourceMap, unresolved: report.unresolved});
    if (!ownerId && metafields.length) report.unresolved.push({stage: 'metafields', resource: source.id, reason: 'missing_destination_owner'});
    if (type === 'products') for (const variant of source.variants?.nodes || []) {
      const variantOwnerId = resourceMap.destinationId('variants', variant.id);
      if (variantOwnerId && variant.metafields?.nodes?.length) await importers.setMetafields(client, {ownerId: variantOwnerId, metafields: variant.metafields.nodes, resourceMap, unresolved: report.unresolved});
      if (!variantOwnerId && variant.metafields?.nodes?.length) report.unresolved.push({stage: 'metafields', resource: variant.id, reason: 'missing_destination_variant'});
    }
  }
  if (metafieldPlan?.destinationShopId && metafieldPlan.sourceShopMetafields?.length) {
    await importers.setMetafields(client, {ownerId: metafieldPlan.destinationShopId, metafields: metafieldPlan.sourceShopMetafields, resourceMap, unresolved: report.unresolved});
  }
}

async function applyPublications({plans, client, resourceMap, report}) {
  const publicationPlan = plans.find(({stage}) => stage === 'publications');
  for (const [type, resources] of [['products', publicationPlan.source.products], ['collections', publicationPlan.source.collections]]) {
    for (const resource of resources) {
      const destinationId = resourceMap.destinationId(type, resource.id);
      if (!destinationId) { report.unresolved.push({stage: 'publications', resource: resource.id, reason: 'missing_destination_mapping'}); continue; }
      await importers.publishResource(client, {destinationId, sourcePublications: resource.resourcePublicationsV2?.nodes || [], destinationPublications: publicationPlan.destination.publications, unsupported: report.unsupported});
    }
  }
}

function mapProductVariants(sourceProduct, destinationProduct, resourceMap) {
  const destinationVariants = destinationProduct.variants?.nodes || [];
  for (const sourceVariant of sourceProduct.variants?.nodes || []) {
    const optionKey = JSON.stringify(sourceVariant.selectedOptions || []);
    const match = destinationVariants.find((variant) => JSON.stringify(variant.selectedOptions || []) === optionKey)
      || (sourceVariant.sku ? destinationVariants.find((variant) => variant.sku === sourceVariant.sku) : null);
    if (match) resourceMap.set('variants', sourceVariant.id, {destinationId: match.id, stableKey: `${sourceProduct.handle}:${optionKey}`});
  }
}

function mapType(stage) { return ({metafieldDefinitions: 'metafieldDefinitions', metaobjectDefinitions: 'metaobjectDefinitions'})[stage] || stage; }
