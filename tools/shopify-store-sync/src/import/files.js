import {throwUserErrors} from './shared.js';

const MUTATION = `#graphql mutation CreateFiles($files: [FileCreateInput!]!) { fileCreate(files: $files) { files { id fileStatus ... on MediaImage { image { url } } ... on GenericFile { url } } userErrors { field message code } } }`;

export async function createFile(client, operation) {
  const source = operation.source;
  const originalSource = bestSource(source);
  if (!originalSource) throw new Error(`No transferable source URL for ${source.id}`);
  const contentType = inferContentType(source);
  if (!contentType) throw new Error(`Unsupported file type for ${source.id}`);
  const data = await client.mutate(MUTATION, {files: [{originalSource, contentType, alt: source.alt || undefined}]});
  return throwUserErrors(data.fileCreate, 'fileCreate').files?.[0];
}

function bestSource(file) { return file.url || file.image?.url || file.sources?.find(({url}) => url)?.url || file.originUrl || null; }
function inferContentType(file) {
  if (file.originUrl) return 'EXTERNAL_VIDEO';
  if (file.image || file.mimeType?.startsWith('image/')) return 'IMAGE';
  if (file.sources?.some(({format}) => ['glb', 'gltf'].includes(String(format).toLowerCase()))) return 'MODEL_3D';
  if (file.sources) return 'VIDEO';
  if (file.url) return 'FILE';
  return null;
}
