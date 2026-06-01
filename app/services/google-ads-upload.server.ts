// app/services/google-ads-upload.server.ts

import prisma from "../db.server";
import { getValidConnection } from "./google-ads.server";

const GOOGLE_DEVELOPER_TOKEN = process.env.GOOGLE_DEVELOPER_TOKEN!;

// ─────────────────────────────────────────────
// Upload a single conversion to Google Ads API
// ─────────────────────────────────────────────
async function uploadConversion(
  accessToken: string,
  customerId: string,
  conversion: {
    gclid: string;
    conversionDateTime: string; // "2024-01-15 10:30:00+00:00"
    conversionValue: number;
    currencyCode: string;
    orderId: string;
    email?: string | null;
  }
) {
  // Step 1: Get the conversion action resource name
  // We use "Google Ads" default conversion actions.
  // First, find a "PURCHASE" type conversion action in the account.
  const searchQuery = `
    SELECT 
      conversion_action.resource_name,
      conversion_action.name,
      conversion_action.category,
      conversion_action.status
    FROM conversion_action
    WHERE conversion_action.status = 'ENABLED'
    AND conversion_action.category = 'PURCHASE'
    LIMIT 1
  `;

  const searchRes = await fetch(
    `https://googleads.googleapis.com/v24/customers/${customerId}/googleAds:search`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": GOOGLE_DEVELOPER_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: searchQuery }),
    }
  );

  const searchData = await searchRes.json();

  if (!searchRes.ok) {
    throw new Error(
      `Failed to fetch conversion actions: ${searchData.error?.message || JSON.stringify(searchData)}`
    );
  }

  const conversionActionResourceName =
    searchData.results?.[0]?.conversionAction?.resourceName;

  if (!conversionActionResourceName) {
    throw new Error(
      "No PURCHASE conversion action found in Google Ads account. Please create one at ads.google.com."
    );
  }

  // Step 2: Build the conversion click event payload
  const clickConversion: Record<string, any> = {
    gclid: conversion.gclid,
    conversionAction: conversionActionResourceName,
    conversionDateTime: conversion.conversionDateTime,
    conversionValue: conversion.conversionValue,
    currencyCode: conversion.currencyCode,
    orderId: conversion.orderId,
  };

  // Step 3: Add Enhanced Conversions (hashed email) if available
  if (conversion.email) {
    const hashedEmail = await hashEmail(conversion.email);
    clickConversion.userIdentifiers = [
      {
        hashedEmail,
      },
    ];
  }

  // Step 4: Upload the conversion
  const uploadRes = await fetch(
    `https://googleads.googleapis.com/v24/customers/${customerId}/conversionUploads:uploadClickConversions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": GOOGLE_DEVELOPER_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversions: [clickConversion],
        partialFailure: true,
      }),
    }
  );

  const uploadData = await uploadRes.json();

  if (!uploadRes.ok) {
    throw new Error(
      `Google Ads upload API error: ${uploadData.error?.message || JSON.stringify(uploadData)}`
    );
  }

  // Check for partial failure errors
  if (uploadData.partialFailureError) {
    const errorMsg = uploadData.partialFailureError.message || JSON.stringify(uploadData.partialFailureError);
    throw new Error(`Conversion upload partial failure: ${errorMsg}`);
  }

  return uploadData;
}

// ─────────────────────────────────────────────
// Hash email using SHA-256 for Enhanced Conversions
// Google requires lowercase, trimmed, SHA-256 hashed email
// ─────────────────────────────────────────────
async function hashEmail(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ─────────────────────────────────────────────
// Format date for Google Ads API
// Input: JavaScript Date
// Output: "2024-01-15 10:30:00+00:00"
// ─────────────────────────────────────────────
function formatConversionDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}+00:00`
  );
}

// ─────────────────────────────────────────────
// Process ALL pending conversions for a shop
// Called by the background job or manually
// ─────────────────────────────────────────────
export async function processPendingConversions(shopDomain: string): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
  errors: string[];
}> {
  const result = { processed: 0, succeeded: 0, failed: 0, skipped: 0, errors: [] as string[] };

  // Get valid access token (auto-refreshes if expired)
  const connection = await getValidConnection(shopDomain);
  if (!connection) {
    result.errors.push("No valid Google connection found");
    return result;
  }

  const customerId = connection.selectedAccountId;
  if (!customerId) {
    result.errors.push("No Google Ads account selected");
    return result;
  }

  // Find all pending conversions for this shop
  const shop = await prisma.shop.findUnique({ where: { domain: shopDomain } });
  if (!shop) {
    result.errors.push("Shop not found in database");
    return result;
  }

  const pendingConversions = await prisma.conversionLog.findMany({
    where: {
      shopId: shop.id,
      status: "pending",
      gclid: { not: null }, // Only process conversions that have a GCLID
    },
    orderBy: { createdAt: "asc" },
    take: 50, // Process in batches of 50
  });

  if (pendingConversions.length === 0) {
    return result;
  }

  console.log(
    `🚀 Processing ${pendingConversions.length} pending conversions for ${shopDomain}`
  );

  for (const conversion of pendingConversions) {
    result.processed++;

    try {
      await uploadConversion(connection.accessToken, customerId, {
        gclid: conversion.gclid!,
        conversionDateTime: formatConversionDateTime(conversion.createdAt),
        conversionValue: conversion.value || 0,
        currencyCode: conversion.currency || "USD",
        orderId: conversion.orderId || conversion.id,
        email: conversion.email,
      });

      // Mark as sent
      await prisma.conversionLog.update({
        where: { id: conversion.id },
        data: {
          status: "sent",
          sentAt: new Date(),
          errorDetails: null,
        },
      });

      result.succeeded++;
      console.log(`✅ Conversion sent: order ${conversion.orderName}, value ${conversion.value} ${conversion.currency}`);
    } catch (error: any) {
      const errorMsg = error.message || String(error);

      // Mark as failed with error details
      await prisma.conversionLog.update({
        where: { id: conversion.id },
        data: {
          status: "failed",
          errorDetails: errorMsg,
        },
      });

      result.failed++;
      result.errors.push(`Order ${conversion.orderName}: ${errorMsg}`);
      console.error(`❌ Conversion failed: order ${conversion.orderName}`, errorMsg);
    }
  }

  console.log(
    `📊 Upload complete for ${shopDomain}: ${result.succeeded} sent, ${result.failed} failed`
  );

  return result;
}

// ─────────────────────────────────────────────
// Process pending conversions for ALL shops
// Called by a global background job
// ─────────────────────────────────────────────
export async function processAllShopsPendingConversions() {
  // Find all shops that have pending conversions
  const shopsWithPending = await prisma.shop.findMany({
    where: {
      isActive: true,
      conversionLogs: {
        some: { status: "pending" },
      },
      googleConnection: {
        selectedAccountId: { not: null },
      },
    },
    select: { domain: true },
  });

  console.log(`⚙️ Processing conversions for ${shopsWithPending.length} shops`);

  const results = await Promise.allSettled(
    shopsWithPending.map((shop) => processPendingConversions(shop.domain))
  );

  return results;
}