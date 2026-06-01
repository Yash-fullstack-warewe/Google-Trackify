// app/routes/api.google.disconnect.tsx

import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { session } = await authenticate.admin(request);

    const shop = await prisma.shop.findUnique({
      where: { domain: session.shop }
    });

    if (!shop) {
      return Response.json({
        success: false,
        error: "Shop not found"
      }, { status: 404 });
    }

    await prisma.googleConnection.deleteMany({
      where: { shopId: shop.id }
    });

    return Response.json({
      success: true,
      message: "Google Ads account disconnected successfully"
    });
  } catch (error: any) {
    console.error("Disconnect failed:", error);
    return Response.json({
      success: false,
      error: error.message || "Failed to disconnect account"
    }, { status: 500 });
  }
};