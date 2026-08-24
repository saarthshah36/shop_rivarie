import {throwUserErrors} from './shared.js';

const CREATE = `#graphql mutation CreateMenu($title: String!, $handle: String!, $items: [MenuItemCreateInput!]!) { menuCreate(title: $title, handle: $handle, items: $items) { menu { id handle } userErrors { field message code } } }`;
const UPDATE = `#graphql mutation UpdateMenu($id: ID!, $title: String!, $handle: String, $items: [MenuItemUpdateInput!]!) { menuUpdate(id: $id, title: $title, handle: $handle, items: $items) { menu { id handle } userErrors { field message code } } }`;

export async function upsertMenu(client, operation, resourceMap) {
  const source = operation.source;
  const variables = {id: operation.destination?.id, title: source.title, handle: source.handle, items: source.items.map((item) => remapItem(item, resourceMap))};
  const data = operation.action === 'create' ? await client.mutate(CREATE, variables) : await client.mutate(UPDATE, variables);
  const payload = operation.action === 'create' ? data.menuCreate : data.menuUpdate;
  return throwUserErrors(payload, `menu${operation.action}`).menu;
}

function remapItem({id, resourceId, items, ...item}, map) {
  const type = gidMapType(resourceId);
  return {...item, resourceId: resourceId ? map.destinationId(type, resourceId) || undefined : undefined,
    items: (items || []).map((child) => remapItem(child, map))};
}
function gidMapType(gid = '') {
  if (gid.includes('/Product/')) return 'products';
  if (gid.includes('/Collection/')) return 'collections';
  if (gid.includes('/Page/')) return 'pages';
  return 'unknown';
}
