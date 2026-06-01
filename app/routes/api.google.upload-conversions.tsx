// app/routes/api.google.upload-conversions.tsx


import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { processPendingConversions } from "../services/google-ads-upload.server";

// GET → returns pending conversion count
export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);
    const prisma = (await import("../db.server")).default;

    const shop = await prisma.shop.findUnique({
      where: { domain: session.shop },
    });

    if (!shop) {
      return Response.json({ pending: 0, failed: 0, sent: 0 });
    }

    const [pending, failed, sent] = await Promise.all([
      prisma.conversionLog.count({ where: { shopId: shop.id, status: "pending" } }),
      prisma.conversionLog.count({ where: { shopId: shop.id, status: "failed" } }),
      prisma.conversionLog.count({ where: { shopId: shop.id, status: "sent" } }),
    ]);

    return Response.json({ pending, failed, sent });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
};

// POST → triggers upload for this shop
export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);

    const result = await processPendingConversions(session.shop);

    return Response.json({
      success: true,
      ...result,
      message: `Processed ${result.processed} conversions: ${result.succeeded} sent, ${result.failed} failed`,
    });
  } catch (error: any) {
    return Response.json(
      { success: false, error: error.message || String(error) },
      { status: 500 }
    );
  }
};