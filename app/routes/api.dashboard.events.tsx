// app/routes/api.dashboard.events.tsx


import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);
    
    const url = new URL(request.url);
    const startDate = url.searchParams.get("start");
    const endDate = url.searchParams.get("end");
    
    const shopDomain = session.shop;
    
    // Build date filter
    const dateFilter: any = {};
    if (startDate && endDate) {
      dateFilter.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59.999Z"),
      };
    }
    
    // Get purchase events
    const events = await prisma.conversionLog.findMany({
      where: {
        shop: { domain: shopDomain },
        eventName: "purchase",
        ...dateFilter,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    
    // Format events for the table
    const formattedEvents = events.map(event => ({
      id: event.id,
      createdAt: event.createdAt,
      orderId: event.orderId,
      orderName: event.orderName,
      gclid: event.gclid,
      value: event.value,
      currency: event.currency,
      status: event.status,
    }));
    
    return Response.json({ events: formattedEvents });
  } catch (error) {
    console.error("Dashboard events error:", error);
    return Response.json({ events: [] });
  }
};