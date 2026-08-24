# Rivarie Shopify store sync

One-way, non-destructive replication of non-sensitive storefront data from the production Rivarie store to the isolated development store.

## Fixed safety boundary

- Source: `rivarie.myshopify.com` — queries only. The client rejects every mutation before making an HTTP request.
- Destination: `rivarie-dev.myshopify.com` — the only permitted mutation host.
- `npm run sync` is a dry-run. Writes require the explicit `--apply` flag.
- The destination hostname is printed at startup and revalidated immediately before every mutation.
- Redirects to a different hostname are refused.
- No deletes, destructive reconciliation, customers, orders, payments, credentials, inventory quantities, or production configuration are copied.
- Production export uses ordinary paginated Admin GraphQL queries. It does not use `bulkOperationRunQuery`.

Dry-runs make no Shopify mutations. They do create local snapshots and reports in `output/`.

## Requirements

- Node.js 20 or newer
- A source Admin API token with read-only scopes
- A destination Admin API token with the minimum write scopes below
- Admin GraphQL API version `2026-07`

No npm dependencies need to be installed.

## Configuration

Copy `.env.example` to `.env` and replace both token placeholders. Never commit `.env` or anything under `output/`.

```dotenv
SHOPIFY_SOURCE_STORE=rivarie.myshopify.com
SHOPIFY_SOURCE_ACCESS_TOKEN=...
SHOPIFY_DEST_STORE=rivarie-dev.myshopify.com
SHOPIFY_DEST_ACCESS_TOKEN=...
SHOPIFY_API_VERSION=2026-07
```

### Source read scopes

```text
read_products
read_content
read_online_store_navigation
read_files
read_metaobjects
read_metaobject_definitions
read_publications
```

### Destination write scopes

```text
write_products
write_content
write_online_store_navigation
write_files
write_metaobjects
write_metaobject_definitions
write_publications
```

Shopify write scopes include the corresponding resource read access needed to inventory the destination. Inventory quantities are intentionally excluded; `write_inventory` is not requested.

## Commands

Default dry-run across all stages:

```sh
npm run sync
```

Selective dry-runs:

```sh
npm run sync -- --only files --dry-run
npm run sync -- --only products --dry-run
npm run sync -- --only collections --dry-run
npm run sync -- --only pages --dry-run
npm run sync -- --only metafields --dry-run
npm run sync -- --only metaobjects --dry-run
npm run sync -- --only menus --dry-run
```

An apply must be explicit:

```sh
npm run sync -- --only files --apply
```

Validation is always read-only:

```sh
npm run validate
```

Recommended first apply order:

1. `files`
2. `products`
3. `collections`
4. `pages`
5. `definitions`
6. `metaobjects`, then `metafields`
7. `menus`
8. `publications`

## Local output

- `source-snapshot.json` and `destination-snapshot.json`
- `sync-plan.json` with create/update/skip/conflict counts
- `resource-map.json` with source GID to destination GID mappings
- `execution-report.json` with best-effort failures and unresolved references
- `validation-report.json`

Output files can contain storefront content and are ignored by Git.

## Idempotency and references

Products, collections, pages, and menus match by handle. Definitions match by owner/type plus namespace/key. Metaobjects match by type plus handle. Files use type plus filename/URL-derived identity. Existing matches are updated only when their exported representations differ. Destination-only resources are retained.

The resource map is persisted locally and reused to rewrite product, variant, collection, page, file, and metaobject references in metafields, metaobjects, and menu links. Unresolved references are reported rather than silently discarded.

## Platform limitations and best-effort behavior

- Shopify-generated IDs, timestamps, processing state, and CDN URLs cannot be preserved exactly.
- Files, videos, and 3D models depend on Shopify accepting the source URL for staged ingestion. Individual failures are reported and do not stop the sync.
- Product media ordering/types, video transcoding, and model processing may not reproduce byte-for-byte.
- Inventory quantities, locations, selling plans, app-owned data, Markets configuration, redirects, translations, theme files/settings, and app configuration are outside Phase 1.
- Automated collection rules are copied where the Admin API accepts the rule schema; unsupported rule fields are reported by Shopify during apply.
- Publication names are matched between stores. A source publication without an equivalent destination publication is reported.
- Metaobject/metafield validations or capabilities that Shopify treats as app- or plan-specific may require manual recreation.
- References embedded in arbitrary rich text or unsupported custom encodings may remain unresolved and will be listed in the report.

## Development workflow

Run `npm run check` before any dry-run. Review `sync-plan.json` and `validation-report.json` before considering `--apply`. Do not use a token that grants source write scopes.
