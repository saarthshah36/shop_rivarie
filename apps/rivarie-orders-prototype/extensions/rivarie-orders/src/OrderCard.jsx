export function OrderCard({order}) {
  const total = formatOrderTotal(order.total);
  const detailsUrl = order.statusPageUrl || 'shopify:customer-account/orders';
  const visibleImages = order.images.slice(0, 3);

  return <s-section accessibilityLabel={`${order.status}, ${order.name}`} padding="base">
    <s-clickable href={detailsUrl} accessibilityLabel={`${order.name}, ${shopify.i18n.translate('orderDetails')}`}
      borderRadius="large" padding="none">
      <s-stack direction="block" gap="large-100">
        <ProductImages images={visibleImages} />
        {order.itemCount > visibleImages.length ? (
          <s-text color="subdued">{shopify.i18n.translate('seeAllItems')}</s-text>
        ) : null}
      </s-stack>
    </s-clickable>

    <s-stack direction="inline" gap="base" justifyContent="space-between" alignItems="end" paddingBlockStart="base">
      <s-clickable href={detailsUrl} accessibilityLabel={`${order.name}, ${shopify.i18n.translate('orderDetails')}`}
        borderRadius="base" padding="none">
        <s-stack direction="block" gap="small-300">
          <s-heading>{order.status}</s-heading>
          <s-stack direction="inline" gap="small-300" alignItems="center">
            <s-text type="strong">{order.name}</s-text>
            {total ? <s-text color="subdued">· {total}</s-text> : null}
          </s-stack>
        </s-stack>
      </s-clickable>

      <s-stack direction="inline" gap="base" alignItems="center">
        {order.trackingUrl ? <s-button href={order.trackingUrl} target="_blank" variant="secondary" inlineSize="auto">
          <s-stack direction="inline" gap="small-200" alignItems="center">
            <s-icon type="truck" size="small" />
            <s-text>{shopify.i18n.translate('track')}</s-text>
          </s-stack>
        </s-button> : null}
        <s-button href={detailsUrl} variant="secondary" inlineSize="auto">
          {shopify.i18n.translate('orderDetails')}
        </s-button>
      </s-stack>
    </s-stack>
  </s-section>;
}

function ProductImages({images}) {
  if (images.length === 0) {
    return <s-stack background="subdued" borderRadius="large" blockSize="152px" inlineSize="152px"
      alignItems="center" justifyContent="center" padding="base">
      <s-text color="subdued">{shopify.i18n.translate('imageUnavailable')}</s-text>
    </s-stack>;
  }

  return <s-stack direction="inline" gap="base" alignItems="start" overflow="hidden">
    {images.map((image) => <s-box key={image.id} inlineSize="152px" minInlineSize="152px"
      blockSize="152px" borderRadius="large" overflow="hidden" background="subdued">
      <s-image src={image.url} alt={image.alt} aspectRatio="1" objectFit="contain" loading="lazy" />
    </s-box>)}
  </s-stack>;
}

function formatOrderTotal(total) {
  if (!total) return null;
  try { return shopify.i18n.formatCurrency(total.amount, {currency: total.currencyCode}); }
  catch { return `${total.amount.toFixed(2)} ${total.currencyCode}`; }
}
