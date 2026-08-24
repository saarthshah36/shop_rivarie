export const PAGE_INFO = 'pageInfo { hasNextPage endCursor }';
export const METAFIELD_FIELDS = `id namespace key type value ownerType definition { id }`;

export async function paginateNested(client, {query, root, id, path, pageSize = 100}) {
  return client.paginate({query, variables: {id}, connectionPath: `${root}.${path}`, pageSize});
}
