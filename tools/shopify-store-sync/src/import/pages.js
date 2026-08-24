import {throwUserErrors} from './shared.js';

const CREATE = `#graphql mutation CreatePage($page: PageCreateInput!) { pageCreate(page: $page) { page { id handle } userErrors { field message code } } }`;
const UPDATE = `#graphql mutation UpdatePage($id: ID!, $page: PageUpdateInput!) { pageUpdate(id: $id, page: $page) { page { id handle } userErrors { field message code } } }`;
export async function upsertPage(client, operation) {
  const {id, metafields, ...source} = operation.source;
  const page = {title: source.title, handle: source.handle, body: source.body, templateSuffix: source.templateSuffix, isPublished: source.isPublished, publishDate: source.publishDate};
  const data = operation.action === 'create' ? await client.mutate(CREATE, {page}) : await client.mutate(UPDATE, {id: operation.destination.id, page});
  const payload = operation.action === 'create' ? data.pageCreate : data.pageUpdate;
  return throwUserErrors(payload, `page${operation.action}`).page;
}
