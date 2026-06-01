// app/routes/api.events.tsx


import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }

  try {
    const body = await request.json();
    
    const {
      eventName,
      eventData,
      gclid,
      sessionId,
      timestamp,
      context,
    } = body;

    // Extract shop from request headers or context
    let shopDomain = context?.shop || request.headers.get("X-Shopify-Shop-Domain");
    
    if (!shopDomain && context?.url) {
      const match = context.url.match(/https?:\/\/([^\/]+)/);
      if (match) {
        shopDomain = match[1];
      }
    }

    if (!shopDomain) {
      return Response.json({ 
        success: false, 
        error: "Could not determine shop domain" 
      }, { status: 400 });
    }

    // Find the shop in database
    const shop = await prisma.shop.findUnique({
      where: { domain: shopDomain },
    });

    if (!shop) {
      return Response.json({ 
        success: false, 
        error: "Shop not found" 
      }, { status: 404 });
    }

    // Handle different event types
    switch (eventName) {
      case "page_view":
      case "view_item":
      case "add_to_cart":
      case "begin_checkout":
        // Store in EventLog for analytics
        await prisma.eventLog.create({
          data: {
            shopId: shop.id,
            eventName,
            sessionId: sessionId || null,
            gclid: gclid || null,
            value: eventData?.price || eventData?.value || null,
            currency: eventData?.currency || null,
            metadata: JSON.stringify(eventData || {}),
          },
        });

        // If begin_checkout, save email to ClickSession for later matching
        if (eventName === "begin_checkout" && eventData?.customer?.email && sessionId) {
          await prisma.clickSession.updateMany({
            where: { sessionId },
            data: { email: eventData.customer.email },
          });
        }
        break;

      case "purchase":
        // Purchase events are handled by webhook, not here
        // But we can still log them if needed
        console.log("Purchase event received via pixel - should go through webhook");
        break;

      default:
        console.log(`Unknown event type: ${eventName}`);
    }

    // Also update or create ClickSession with GCLID
    if (gclid && sessionId) {
      await prisma.clickSession.upsert({
        where: { sessionId },
        update: { 
          gclid,
          updatedAt: new Date(),
        },
        create: {
          shopId: shop.id,
          sessionId,
          gclid,
        },
      });
    }

    return Response.json({ 
      success: true, 
      message: `Event ${eventName} processed` 
    }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });

  } catch (error) {
    console.error("Events API error:", error);
    return Response.json({ 
      success: false, 
      error: String(error) 
    }, { 
      status: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }
};