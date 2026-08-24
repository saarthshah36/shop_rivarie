import {PAGE_INFO} from './shared.js';

const QUERY = `#graphql
  query Files($first: Int!, $after: String) {
    files(first: $first, after: $after, sortKey: ID) {
      nodes {
        __typename id alt createdAt fileStatus preview { image { url width height } status }
        ... on MediaImage { image { url width height } mimeType }
        ... on Video { filename originalFileSize duration sources { url format mimeType width height } }
        ... on GenericFile { filename url mimeType originalFileSize }
        ... on Model3d { filename originalFileSize sources { url format mimeType filesize } }
        ... on ExternalVideo { originUrl embedUrl host }
      }
      ${PAGE_INFO}
    }
  }`;

export async function exportFiles(client, report) {
  const files = await client.paginate({query: QUERY, connectionPath: 'files', pageSize: 100});
  for (const file of files) {
    const kind = file.__typename || inferFileKind(file);
    if (!['MediaImage', 'Video', 'GenericFile', 'Model3d', 'ExternalVideo'].includes(kind)) report.unsupported.push({stage: 'files', resource: file.id, reason: `unsupported_file_type:${kind}`});
  }
  return files;
}
function inferFileKind(file) {
  if (file.originUrl) return 'ExternalVideo';
  if (file.sources?.some(({format}) => String(format).includes('glb'))) return 'Model3d';
  if (file.sources) return 'Video';
  if (file.url) return 'GenericFile';
  if (file.image) return 'MediaImage';
  return 'Unknown';
}
