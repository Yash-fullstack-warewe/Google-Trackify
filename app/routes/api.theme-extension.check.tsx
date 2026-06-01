// app/routes/api.theme-extension.check.tsx

import { authenticate } from "../shopify.server";
import type { LoaderFunctionArgs } from "react-router";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session, admin } = await authenticate.admin(request);

    // Get main theme - USING PIXELIFY'S EXACT QUERY
    const themesResponse = await admin.graphql(`
      query {
        themes(first: 1, roles: [MAIN]) {
          edges {
            node {
              id
              name
            }
          }
        }
      }
    `);

    const themesData = await themesResponse.json();
    const mainTheme = themesData.data?.themes?.edges?.[0]?.node;
    
    if (!mainTheme) {
      return Response.json({ enabled: false, error: "No main theme found" });
    }

    const themeId = mainTheme.id.split('/').pop();

    // Fetch theme settings via REST API
    const settingsUrl = `https://${session.shop}/admin/api/2025-01/themes/${themeId}/assets.json?asset[key]=config/settings_data.json`;
    
    const settingsResponse = await fetch(settingsUrl, {
      headers: {
        'X-Shopify-Access-Token': session.accessToken || '',
        'Content-Type': 'application/json'
      }
    });

    if (!settingsResponse.ok) {
      return Response.json({ enabled: false, error: "Failed to fetch theme settings" });
    }

    const settingsData = await settingsResponse.json();
    const settingsJson = JSON.parse(settingsData.asset.value);
    
    const blocks = settingsJson.current?.blocks || {};
    
    const apiKey = "eba2cac50c024fe8f6150c043d4d0d73";
    const extensionHandle = "tracker-loader";
    const blockPattern = `${apiKey}/${extensionHandle}`;
    
    let found = false;
    let enabled = false;

    for (const [blockId, block] of Object.entries(blocks)) {
      const blockData = block as any;
      if (blockData.type?.includes(blockPattern) || blockData.type?.includes('tracker-loader')) {
        found = true;
        enabled = !blockData.disabled;
        break;
      }
    }

    return Response.json({ enabled: found && enabled, found, themeId });
  } catch (error: any) {
    console.error("Theme extension check error:", error);
    return Response.json({ enabled: false, error: error.message });
  }
};