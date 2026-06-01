// app/routes/api.settings.tsx


import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  getValidConnection,
  listGTMContainers,
  listGA4Properties,
  createGA4MeasurementSecret,
} from "../services/google-ads.server";

// ─────────────────────────────────────────────
// GET — load current settings + available GTM/GA4 options
// ─────────────────────────────────────────────
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shopDomain = session.shop;

  const shop = await prisma.shop.findUnique({
    where: { domain: shopDomain },
    include: { trackingConfig: true },
  });

  if (!shop) {
    return Response.json({ error: "Shop not found" }, { status: 404 });
  }

  // Fetch available GTM containers + GA4 properties via API
  const connection = await getValidConnection(shopDomain);
  let gtmContainers: any[] = [];
  let ga4Properties: any[] = [];
  let fetchError: string | null = null;

  if (connection?.accessToken) {
    try {
      [gtmContainers, ga4Properties] = await Promise.all([
        listGTMContainers(connection.accessToken),
        listGA4Properties(connection.accessToken),
      ]);
    } catch (err: any) {
      // Non-fatal — user may not have GTM/GA4 or may need to reconnect
      fetchError = err.message;
      console.error("Failed to fetch GTM/GA4:", err.message);
    }
  }

  return Response.json({
    trackingConfig: shop.trackingConfig,
    gtmContainers,
    ga4Properties,
    fetchError,
  });
};

// ─────────────────────────────────────────────
// POST — save settings
// Body: { gtmContainerId, ga4PropertyId, ga4MeasurementId, ga4DataStreamId, ... }
// ─────────────────────────────────────────────
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shopDomain = session.shop;
  const body = await request.json();

  const shop = await prisma.shop.findUnique({
    where: { domain: shopDomain },
  });

  if (!shop) {
    return Response.json({ error: "Shop not found" }, { status: 404 });
  }

  // If a new GA4 property was selected, auto-create the MP secret
  let ga4ApiSecret: string | null = body.ga4ApiSecret || null;

  if (body.ga4DataStreamId && !ga4ApiSecret) {
    try {
      const connection = await getValidConnection(shopDomain);
      if (connection?.accessToken) {
        const secret = await createGA4MeasurementSecret(
          connection.accessToken,
          body.ga4DataStreamId
        );
        ga4ApiSecret = secret.secretValue;
        console.log("✅ GA4 MP secret auto-created for", shopDomain);
      }
    } catch (err: any) {
      console.error("Failed to auto-create GA4 secret:", err.message);
      // Non-fatal — we'll save without it, user can retry
    }
  }

  // Upsert TrackingConfig
  const trackingConfig = await prisma.trackingConfig.upsert({
    where: { shopId: shop.id },
    create: {
      shopId: shop.id,
      gtmContainerId: body.gtmContainerId || null,
      ga4MeasurementId: body.ga4MeasurementId || null,
      ga4ApiSecret: ga4ApiSecret,
      ga4DataStreamId: body.ga4DataStreamId || null,
      ga4PropertyId: body.ga4PropertyId || null,
      conversionValue: body.conversionValue || "total",
      includeShipping: body.includeShipping ?? true,
      includeTaxes: body.includeTaxes ?? true,
      includeDiscount: body.includeDiscount ?? true,
    },
    update: {
      gtmContainerId: body.gtmContainerId || null,
      ga4MeasurementId: body.ga4MeasurementId || null,
      ga4ApiSecret: ga4ApiSecret,
      ga4DataStreamId: body.ga4DataStreamId || null,
      ga4PropertyId: body.ga4PropertyId || null,
      conversionValue: body.conversionValue || "total",
      includeShipping: body.includeShipping ?? true,
      includeTaxes: body.includeTaxes ?? true,
      includeDiscount: body.includeDiscount ?? true,
      updatedAt: new Date(),
    },
  });

  // Write GTM container ID to shop metafield so theme extension can read it
  if (body.gtmContainerId) {
    try {
      const { admin } = await authenticate.admin(request);
      await admin.graphql(`
        mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafields) {
            metafields { key namespace value }
            userErrors { field message }
          }
        }
      `, {
        variables: {
          metafields: [
            {
              ownerId: `gid://shopify/Shop/${session.shop}`,
              namespace: "google_trackify",
              key: "gtm_container_id",
              value: body.gtmContainerId,
              type: "single_line_text_field",
            },
            {
              ownerId: `gid://shopify/Shop/${session.shop}`,
              namespace: "google_trackify",
              key: "ga4_measurement_id",
              value: body.ga4MeasurementId || "",
              type: "single_line_text_field",
            },
          ],
        },
      });
    } catch (err) {
      console.error("Failed to write metafields:", err);
    }
  }

  return Response.json({ success: true, trackingConfig });
};