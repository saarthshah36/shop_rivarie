import {throwUserErrors} from './shared.js';

const PUBLISH = `#graphql mutation Publish($id: ID!, $input: [PublicationInput!]!) { publishablePublish(id: $id, input: $input) { publishable { ... on Node { id } } userErrors { field message } } }`;
export async function publishResource(client, {destinationId, sourcePublications, destinationPublications, unsupported}) {
  const byName = new Map(destinationPublications.map((publication) => [publication.name, publication.id]));
  const input = [];
  for (const item of sourcePublications.filter(({isPublished}) => isPublished)) {
    const destinationPublicationId = byName.get(item.publication.name);
    if (destinationPublicationId) input.push({publicationId: destinationPublicationId, publishDate: item.publishDate || undefined});
    else unsupported.push({stage: 'publications', resource: destinationId, reason: `missing_destination_publication:${item.publication.name}`});
  }
  if (!input.length) return null;
  const data = await client.mutate(PUBLISH, {id: destinationId, input});
  return throwUserErrors(data.publishablePublish, 'publishablePublish').publishable;
}
