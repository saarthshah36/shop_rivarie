const SHIPMENT_STATUS_PRIORITY = ['FAILURE', 'DELAYED', 'ATTEMPTED_DELIVERY', 'OUT_FOR_DELIVERY', 'IN_TRANSIT', 'CARRIER_PICKED_UP', 'READY_FOR_PICKUP', 'PICKED_UP'];

const SHIPMENT_LABELS = {
  FAILURE: 'Delivery issue', DELAYED: 'Delayed', ATTEMPTED_DELIVERY: 'Delivery attempted',
  OUT_FOR_DELIVERY: 'Out for delivery', IN_TRANSIT: 'On its way', CARRIER_PICKED_UP: 'On its way',
  READY_FOR_PICKUP: 'Ready for pickup', PICKED_UP: 'Picked up', DELIVERED: 'Delivered',
  CONFIRMED: 'Confirmed', LABEL_PRINTED: 'Processing', LABEL_PURCHASED: 'Processing',
};

const FULFILLMENT_LABELS = {
  FULFILLED: 'Fulfilled', PARTIALLY_FULFILLED: 'Partially shipped', IN_PROGRESS: 'Processing',
  PENDING_FULFILLMENT: 'Processing', ON_HOLD: 'On hold', SCHEDULED: 'Scheduled',
  OPEN: 'Confirmed', UNFULFILLED: 'Confirmed', RESTOCKED: 'Cancelled',
};

export function normalizeOrderConnection(connection) {
  const nodes = Array.isArray(connection?.nodes) ? connection.nodes : [];
  return {
    orders: nodes.filter((order) => order?.id).map(normalizeOrder),
    pageInfo: {
      hasNextPage: Boolean(connection?.pageInfo?.hasNextPage),
      endCursor: connection?.pageInfo?.endCursor || null,
    },
  };
}

function normalizeOrder(order) {
  const lineItems = Array.isArray(order.lineItems?.nodes) ? order.lineItems.nodes : [];
  const fulfillments = Array.isArray(order.fulfillments?.nodes) ? order.fulfillments.nodes : [];
  return {
    id: order.id,
    name: order.name || 'Order',
    status: getFriendlyStatus(order, fulfillments),
    total: normalizeMoney(order.totalPrice),
    statusPageUrl: order.statusPageUrl || null,
    trackingUrl: getSingleTrackingUrl(fulfillments),
    itemCount: lineItems.length,
    images: lineItems.filter((item) => item?.image?.url).slice(0, 4).map((item) => ({
      id: item.id || item.image.url,
      url: item.image.url,
      alt: item.image.altText || item.name || 'Rivarie product',
    })),
  };
}

function normalizeMoney(money) {
  const amount = Number(money?.amount);
  return Number.isFinite(amount) && money?.currencyCode ? {amount, currencyCode: money.currencyCode} : null;
}

function getSingleTrackingUrl(fulfillments) {
  const urls = new Set();
  for (const fulfillment of fulfillments) {
    const items = Array.isArray(fulfillment?.trackingInformation) ? fulfillment.trackingInformation : [];
    for (const tracking of items) if (isValidExternalUrl(tracking?.url)) urls.add(tracking.url);
  }
  return urls.size === 1 ? [...urls][0] : null;
}

function isValidExternalUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch { return false; }
}

function getFriendlyStatus(order, fulfillments) {
  if (order.financialStatus === 'REFUNDED') return 'Refunded';
  if (order.financialStatus === 'PARTIALLY_REFUNDED') return 'Partially refunded';
  if (order.cancelledAt) return 'Cancelled';

  const statuses = new Set(fulfillments.map(({latestShipmentStatus}) => latestShipmentStatus).filter(Boolean));
  if (statuses.size > 0 && [...statuses].every((status) => status === 'DELIVERED')) return 'Delivered';
  const priorityStatus = SHIPMENT_STATUS_PRIORITY.find((status) => statuses.has(status));
  if (priorityStatus) return SHIPMENT_LABELS[priorityStatus];
  for (const status of statuses) if (SHIPMENT_LABELS[status]) return SHIPMENT_LABELS[status];
  return FULFILLMENT_LABELS[order.fulfillmentStatus] || 'Confirmed';
}
