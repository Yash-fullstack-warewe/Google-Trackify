// app/routes/api.theme-extension.status.tsx

import { authenticate } from "../shopify.server";
import type { ActionFunctionArgs } from "react-router";

export const action = async ({ request }: ActionFunctionArgs) => {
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
      return Response.json({ success: false, error: "No main theme found" });
    }

    const mainThemeId = mainTheme.id.split('/').pop();
    const shopDomain = session.shop.replace('.myshopify.com', '');
    const apiKey = "eba2cac50c024fe8f6150c043d4d0d73";
    const extensionHandle = "tracker-loader";
    
    const encodedActivateAppId = encodeURIComponent(`${apiKey}/${extensionHandle}`);
    const deepLinkUrl = `https://admin.shopify.com/store/${shopDomain}/themes/${mainThemeId}/editor?context=apps&activateAppId=${encodedActivateAppId}`;

    return Response.json({ success: true, deepLinkUrl });
  } catch (error: any) {
    console.error("Theme extension status error:", error);
    return Response.json({ success: false, error: error.message }, { status: 500 });
  }
};