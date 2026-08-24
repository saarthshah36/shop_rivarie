export const PAGE_SIZE = 8;

export const ORDERS_QUERY = `#graphql
  query RivarieOrders($first: Int!, $after: String) {
    customer {
      orders(first: $first, after: $after, reverse: true) {
        nodes {
          id
          name
          cancelledAt
          financialStatus
          fulfillmentStatus
          statusPageUrl
          totalPrice { amount currencyCode }
          lineItems(first: 20) {
            nodes { id name image { url altText } }
          }
          fulfillments(first: 20) {
            nodes {
              id
              latestShipmentStatus
              trackingInformation { url }
            }
          }
        }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`;
