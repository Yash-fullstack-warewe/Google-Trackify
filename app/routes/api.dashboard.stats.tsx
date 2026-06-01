// app/routes/api.dashboard.stats.tsx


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
    
    // Get all conversion logs for the shop
    const conversions = await prisma.conversionLog.findMany({
      where: {
        shop: { domain: shopDomain },
        eventName: "purchase",
        ...dateFilter,
      },
      orderBy: { createdAt: "desc" },
    });
    
    // Calculate stats
    const totalConversions = conversions.length;
    const totalRevenue = conversions.reduce((sum, c) => sum + (c.value || 0), 0);
    
    // Get daily stats for last 7 days
    const last7Days: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      day.setHours(0, 0, 0, 0);
      const nextDay = new Date(day);
      nextDay.setDate(day.getDate() + 1);
      
      const dayConversions = conversions.filter(c => {
        const createdAt = new Date(c.createdAt);
        return createdAt >= day && createdAt < nextDay;
      });
      
      last7Days.push(dayConversions.length);
    }
    
    // Calculate event counts by type from ClickSession and ConversionLog
    const clickSessions = await prisma.clickSession.findMany({
      where: {
        shop: { domain: shopDomain },
        ...dateFilter,
      },
    });
    
    // For now, return mock data until we have proper event tracking
    // In production, you would aggregate from an EventLog table
    
    return Response.json({
      totalConversions,
      totalRevenue,
      conversionRate: totalConversions > 0 ? ((totalConversions / Math.max(clickSessions.length, 1)) * 100).toFixed(1) : 0,
      last7DaysConversions: last7Days,
      last7DaysRevenue: last7Days.map(() => 0),
      search: 0,
      viewContent: clickSessions.length,
      lead: 0,
      requestQuote: 0,
      addToCart: 0,
      beginCheckout: 0,
      addPaymentInfo: 0,
      purchase: totalConversions,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return Response.json({
      totalConversions: 0,
      totalRevenue: 0,
      conversionRate: 0,
      last7DaysConversions: [0, 0, 0, 0, 0, 0, 0],
      last7DaysRevenue: [0, 0, 0, 0, 0, 0, 0],
      search: 0,
      viewContent: 0,
      lead: 0,
      requestQuote: 0,
      addToCart: 0,
      beginCheckout: 0,
      addPaymentInfo: 0,
      purchase: 0,
    });
  }
};