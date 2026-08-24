import '@shopify/ui-extensions/preact';
import {render} from 'preact';
import {useCallback, useEffect, useState} from 'preact/hooks';

import {OrderCard} from './OrderCard.jsx';
import {ORDERS_QUERY, PAGE_SIZE} from './ordersQuery.js';
import {normalizeOrderConnection} from './orderUtils.js';

const API_VERSION = '2026-07';
const NATIVE_ORDERS_URL = 'shopify:customer-account/orders';

export default () => render(<RivarieOrders />, document.body);

function RivarieOrders() {
  const [orders, setOrders] = useState([]);
  const [pageInfo, setPageInfo] = useState({hasNextPage: false, endCursor: null});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  const loadOrders = useCallback(async ({after = null, append = false} = {}) => {
    append ? setLoadingMore(true) : setLoading(true);
    setError(false);

    try {
      const response = await fetch(`shopify://customer-account/api/${API_VERSION}/graphql.json`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: ORDERS_QUERY,
          variables: {first: PAGE_SIZE, after},
        }),
      });
      const result = await response.json();

      if (!response.ok || result.errors?.length) {
        const details = result.errors?.map(({message}) => message).join('; ');
        throw new Error(details || `Customer Account API request failed (${response.status})`);
      }

      const connection = normalizeOrderConnection(result.data?.customer?.orders);
      setOrders((current) => append ? mergeOrders(current, connection.orders) : connection.orders);
      setPageInfo(connection.pageInfo);
    } catch (loadError) {
      console.error('Rivarie Orders failed to load', loadError);
      setError(true);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  return (
    <s-page heading={shopify.i18n.translate('pageTitle')} subheading={shopify.i18n.translate('pageSubtitle')} inlineSize="large">
      {loading ? <LoadingState /> : null}
      {!loading && error && orders.length === 0 ? <ErrorState onRetry={() => loadOrders()} /> : null}
      {!loading && !error && orders.length === 0 ? <EmptyState /> : null}

      {!loading && orders.length > 0 ? (
        <s-stack direction="block" gap="large-100">
          {orders.map((order) => <OrderCard key={order.id} order={order} />)}
          {error ? <PaginationError onRetry={() => loadOrders({after: pageInfo.endCursor, append: true})} /> : null}
          {pageInfo.hasNextPage ? (
            <s-stack direction="inline" justifyContent="center" paddingBlock="large large-200">
              <s-button variant="secondary" loading={loadingMore} disabled={loadingMore || !pageInfo.endCursor}
                onClick={() => loadOrders({after: pageInfo.endCursor, append: true})}>
                {shopify.i18n.translate(loadingMore ? 'loadingMore' : 'loadMore')}
              </s-button>
            </s-stack>
          ) : null}
        </s-stack>
      ) : null}
    </s-page>
  );
}

function LoadingState() {
  return <s-stack direction="block" gap="large-100">{[0, 1, 2].map((item) => (
    <s-section key={item} padding="base"><s-stack direction="block" gap="large">
      <s-skeleton-paragraph lines={2} /><s-skeleton-paragraph lines={2} />
    </s-stack></s-section>
  ))}</s-stack>;
}

function ErrorState({onRetry}) {
  return <s-section heading={shopify.i18n.translate('errorHeading')} padding="base">
    <s-stack direction="block" gap="large">
      <s-text color="subdued">{shopify.i18n.translate('errorMessage')}</s-text>
      <s-stack direction="inline" gap="base">
        <s-button onClick={onRetry} variant="primary">{shopify.i18n.translate('retry')}</s-button>
        <s-button href={NATIVE_ORDERS_URL} variant="secondary">{shopify.i18n.translate('nativeOrders')}</s-button>
      </s-stack>
    </s-stack>
  </s-section>;
}

function PaginationError({onRetry}) {
  return <s-banner heading={shopify.i18n.translate('paginationErrorHeading')} tone="warning">
    <s-stack direction="block" gap="base">
      <s-text>{shopify.i18n.translate('paginationErrorMessage')}</s-text>
      <s-button onClick={onRetry} variant="secondary">{shopify.i18n.translate('retry')}</s-button>
    </s-stack>
  </s-banner>;
}

function EmptyState() {
  return <s-section heading={shopify.i18n.translate('emptyHeading')} padding="base">
    <s-stack direction="block" gap="large">
      <s-text color="subdued">{shopify.i18n.translate('emptyMessage')}</s-text>
      <s-button href={NATIVE_ORDERS_URL} variant="secondary">{shopify.i18n.translate('nativeOrders')}</s-button>
    </s-stack>
  </s-section>;
}

function mergeOrders(current, incoming) {
  const existingIds = new Set(current.map(({id}) => id));
  return [...current, ...incoming.filter(({id}) => !existingIds.has(id))];
}
