// app/routes/webhooks.orders-create.tsx


import type { ActionFunctionArgs } from "react-router";
import prisma from "../db.server";
import { processPendingConversions } from "../services/google-ads-upload.server";

export async function action({ request }: ActionFunctionArgs) {
  try {
    const topic = request.headers.get("x-shopify-topic");
    const shopDomain = request.headers.get("x-shopify-shop-domain");
    
    // Accept both orders/create and orders/paid
    if ((topic !== "orders/create" && topic !== "orders/paid") || !shopDomain) {
      return new Response("Unauthorized", { status: 401 });
    }

    const order = await request.json();
    
    console.log("📦 Order webhook received:", {
      orderId: order.id,
      orderNumber: order.order_number,
      total: order.current_total_price || order.total_price,
      email: order.email
    });

    // Find shop
    const shop = await prisma.shop.findUnique({
      where: { domain: shopDomain },
      include: { googleConnection: true }
    });

    if (!shop) {
      console.log("Shop not found:", shopDomain);
      return new Response("Shop not found", { status: 200 });
    }

    // Get GCLID from order attributes (saved by theme extension during checkout)
    let gclid = null;
    let sessionId = null;
    let email = order.email;

    if (order.note_attributes) {
      for (const attr of order.note_attributes) {
        if (attr.name === '_gclid') {
          gclid = attr.value;
        }
        if (attr.name === '_ga_session_id') {
          sessionId = attr.value;
        }
      }
    }

    // If no GCLID in attributes, try to find by email in ClickSession
    let clickSession = null;
    if (!gclid && email) {
      clickSession = await prisma.clickSession.findFirst({
        where: {
          shopId: shop.id,
          email: email,
        },
        orderBy: { createdAt: "desc" },
      });
      
      if (clickSession) {
        gclid = clickSession.gclid;
        sessionId = clickSession.sessionId;
        console.log(`✅ Found GCLID by email match: ${gclid}`);
      }
    }

    // Create conversion log
    const conversion = await prisma.conversionLog.create({
      data: {
        shopId: shop.id,
        orderId: order.id.toString(),
        orderName: order.name || `#${order.order_number}`,
        email: email,
        gclid: gclid,
        sessionId: sessionId,
        value: parseFloat(order.current_total_price || order.total_price || 0),
        currency: order.currency || "USD",
        status: gclid ? "pending" : "no_gclid",
        rawPayload: JSON.stringify(order),
      },
    });

    console.log(`✅ Conversion log created: ${conversion.id}`, {
      hasGclid: !!gclid,
      status: conversion.status
    });

   if (gclid && shop.googleConnection?.selectedAccountId) {
  processPendingConversions(shopDomain)
    .then((result) =>
      console.log(`🎯 Auto-upload for ${shopDomain}:`, result)
    )
    .catch((err) =>
      console.error(`❌ Auto-upload failed for ${shopDomain}:`, err)
    );
}

    return new Response("OK", { status: 200 });

  } catch (error: any) {
    console.error("Order webhook error:", error);
    // Always return 200 to prevent Shopify from retrying
    return new Response("OK", { status: 200 });
  }
}