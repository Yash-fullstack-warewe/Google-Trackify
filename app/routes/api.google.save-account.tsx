// app/routes/api.google.save-account.tsx

import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const { session } = await authenticate.admin(request);
    const body = await request.json();
    const { accountId, accountName } = body;

    const shop = await prisma.shop.findUnique({
      where: { domain: session.shop },
      include: { googleConnection: true }
    });

    if (!shop || !shop.googleConnection) {
      return Response.json({
        success: false,
        error: "No active Google Ads connection found. Please authenticate first."
      }, { status: 400 });
    }

    if (accountId) {
      await prisma.googleConnection.update({
        where: { shopId: shop.id },
        data: {
          selectedAccountId: accountId,
          selectedAccountName: accountName || `Account #${accountId}`,
          updatedAt: new Date()
        }
      });
    }

    const updatedConnection = await prisma.googleConnection.findUnique({
      where: { shopId: shop.id }
    });

    return Response.json({
      success: true,
      googleConnection: {
        id: updatedConnection?.id,
        selectedAccountId: updatedConnection?.selectedAccountId,
        selectedAccountName: updatedConnection?.selectedAccountName,
      }
    });
  } catch (error: any) {
    console.error("Failed to save Google Ads Account selection:", error);
    return Response.json({
      success: false,
      error: error.message || "Failed to save settings"
    }, { status: 500 });
  }
};