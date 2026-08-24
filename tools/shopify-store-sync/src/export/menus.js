import {PAGE_INFO} from './shared.js';

const QUERY = `#graphql
  query Menus($first: Int!, $after: String) {
    menus(first: $first, after: $after) {
      nodes { id title handle items { id title type url resourceId tags items { id title type url resourceId tags items { id title type url resourceId tags } } } }
      ${PAGE_INFO}
    }
  }`;
export const exportMenus = (client) => client.paginate({query: QUERY, connectionPath: 'menus', pageSize: 50});
