// app/routes/api.google.connect-pixel.tsx

import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const { admin, session } = await authenticate.admin(request);
    
    if (!admin) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const shopDomain = session.shop;
    const appUrl = process.env.SHOPIFY_APP_URL;

    if (!appUrl) {
      return Response.json({ success: false, error: "APP_URL not configured" }, { status: 500 });
    }

    // Get the shop to find the Google connection
    const shop = await prisma.shop.findUnique({
      where: { domain: shopDomain },
      include: { googleConnection: true }
    });

    const accountId = shop?.googleConnection?.selectedAccountId || "";
    const developerToken = process.env.GOOGLE_DEVELOPER_TOKEN || "";

    // Settings that match your shopify.extension.toml
    const webPixelSettings = {
      appUrl: appUrl,
      accountID: accountId,
      developerToken: developerToken
    };

    // First, check if a web pixel already exists
    let existingPixelId = null;
    try {
      const queryResponse = await admin.graphql(`
        query {
          webPixel {
            id
            settings
          }
        }
      `);
      const queryData = await queryResponse.json();
      existingPixelId = queryData.data?.webPixel?.id;
    } catch (error) {
      console.log("No existing web pixel found or error checking:", error);
    }

    let result;
    if (existingPixelId) {
      // Update existing web pixel
      result = await admin.graphql(`
        mutation webPixelUpdate($id: ID!, $webPixel: WebPixelInput!) {
          webPixelUpdate(id: $id, webPixel: $webPixel) {
            userErrors {
              field
              message
              code
            }
            webPixel {
              id
              settings
            }
          }
        }
      `, {
        variables: {
          id: existingPixelId,
          webPixel: {
            settings: JSON.stringify(webPixelSettings)
          }
        }
      });
    } else {
      // Create new web pixel
      result = await admin.graphql(`
        mutation webPixelCreate($webPixel: WebPixelInput!) {
          webPixelCreate(webPixel: $webPixel) {
            userErrors {
              field
              message
              code
            }
            webPixel {
              id
              settings
            }
          }
        }
      `, {
        variables: {
          webPixel: {
            settings: JSON.stringify(webPixelSettings)
          }
        }
      });
    }

    const responseData = await result.json();
    const mutationName = existingPixelId ? 'webPixelUpdate' : 'webPixelCreate';
    const errors = responseData.data?.[mutationName]?.userErrors;
    
    if (errors && errors.length > 0) {
      console.error("Web pixel errors:", errors);
      return Response.json({ 
        success: false, 
        error: errors.map((e: any) => e.message).join(", ")
      }, { status: 400 });
    }

    const pixelId = responseData.data?.[mutationName]?.webPixel?.id;
    console.log(`Web pixel ${existingPixelId ? 'updated' : 'created'} with ID: ${pixelId}`);

    return Response.json({ 
      success: true, 
      message: "Web pixel connected successfully",
      pixelId 
    });

  } catch (error: any) {
    console.error("Connect web pixel error:", error);
    return Response.json({ 
      success: false, 
      error: error.message || String(error)
    }, { status: 500 });
  }
};