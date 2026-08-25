# Rivarie Shopify development

This branch contains Rivarie's Shopify New Customer Accounts Orders prototype and a local utility for replicating non-sensitive storefront data from production into the development store.

## Safety boundary

- Development store: `rivarie-dev.myshopify.com`
- Shopify organization ID: `232306115`
- Production store: `rivarie.myshopify.com`
- Never run app previews, installations, mutations, deploys, releases, or theme pushes against production.
- Never commit Shopify access tokens, `.env` files, `.shopify` state, generated reports, or other credentials.

## Customer Account Orders app

Location:

```text
apps/rivarie-orders-prototype/
```

The app contains the `rivarie-orders` full-page Customer Account UI extension. It renders the signed-in customer's orders through Shopify's Customer Account API while preserving Shopify's native order-details experience.

### Prerequisites

- Node.js and npm
- Shopify CLI
- Access to Shopify organization `232306115`
- Access to the `Rivarie Dev` development store
- Access to the existing development app record

### Start local development

```bash
cd apps/rivarie-orders-prototype
npm install
shopify app dev --store rivarie-dev.myshopify.com
```

Before accepting any Shopify CLI prompt, verify that it shows:

```text
Store: Rivarie Dev
Domain: rivarie-dev.myshopify.com
Organization ID: 232306115
```

Stop immediately if Shopify CLI displays `rivarie.myshopify.com` or another organization.

The CLI prints the Customer Account extension preview URL after the development server starts. Open the URL containing:

```text
/account/extensions-development
target=customer-account.page.render
```

Sign in as a development customer with development orders to test populated order cards. Tracking appears only when Shopify returns exactly one valid tracking URL for the order.

Important app files:

```text
extensions/rivarie-orders/shopify.extension.toml
extensions/rivarie-orders/src/FullPageExtension.jsx
extensions/rivarie-orders/src/OrderCard.jsx
extensions/rivarie-orders/src/ordersQuery.js
extensions/rivarie-orders/src/orderUtils.js
```

Do not modify `templates/customers/*`; New Customer Accounts do not render those Liquid templates.

## Development store sync utility

Location:

```text
tools/shopify-store-sync/
```

The utility copies supported, non-sensitive storefront data one way from production to development. Production is enforced as read-only, destination writes require `--apply`, and the default execution mode is dry-run.

See [the sync utility README](tools/shopify-store-sync/README.md) for scopes, environment variables, safety guards, supported stages, validation, and execution order.

First local check:

```bash
cd tools/shopify-store-sync
npm run check
```

First recommended dry-run after configuring a local `.env`:

```bash
npm run sync -- --only files --dry-run
```

Do not use `--apply` until the dry-run reports have been reviewed.

## Git workflow

Clone and check out this branch:

```bash
git clone git@github.com:saarthshah36/shop_rivarie.git
cd shop_rivarie
git checkout account-page-redesign
```

Keep app changes and migration-tool changes in separate commits where practical. Do not commit local credentials, generated output, dependencies, or Shopify CLI development state.
