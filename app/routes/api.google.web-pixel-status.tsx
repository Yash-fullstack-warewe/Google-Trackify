// app/routes/api.google.web-pixel-status.tsx


import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { admin } = await authenticate.admin(request);
    
    if (!admin) {
      return Response.json({ connected: false, error: "Unauthorized" }, { status: 401 });
    }

    const queryResponse = await admin.graphql(`
      query {
        webPixel {
          id
          settings
        }
      }
    `);
    
    const data = await queryResponse.json();
    const isConnected = !!data.data?.webPixel?.id;

    return Response.json({ connected: isConnected });
  } catch (error) {
    console.error("Web pixel status check error:", error);
    return Response.json({ connected: false, error: String(error) });
  }
};