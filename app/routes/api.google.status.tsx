// app/routes/api.google.status.tsx

import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { getValidConnection, listAccessibleAccounts } from "../services/google-ads.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { session } = await authenticate.admin(request);
    
    let shop = await prisma.shop.findUnique({
      where: { domain: session.shop },
      include: { googleConnection: true }
    });

    if (!shop) {
      shop = await prisma.shop.create({
        data: { domain: session.shop },
        include: { googleConnection: true }
      });
    }

    if (!shop.googleConnection) {
      return Response.json({ 
        connected: false, 
        accounts: [],
        googleUserEmail: null,
        googleUserName: null
      });
    }

    const validConnection = await getValidConnection(session.shop);
    if (!validConnection) {
      return Response.json({ 
        connected: false, 
        expired: true, 
        accounts: [],
        googleUserEmail: null,
        googleUserName: null
      });
    }

    let accounts: any[] = [];
    let apiError = null;
    
    const devToken = process.env.GOOGLE_DEVELOPER_TOKEN;
    if (devToken && devToken !== "your-google-developer-token") {
      try {
        accounts = await listAccessibleAccounts(validConnection.accessToken);
      } catch (err: any) {
        console.error("Failed to list accounts:", err);
        apiError = err.message;
      }
    } else {
      apiError = "Developer token not configured. Please add GOOGLE_DEVELOPER_TOKEN to .env";
    }

    return Response.json({
      connected: true,
      googleUserEmail: (validConnection as any).userEmail || null,
      googleUserName: (validConnection as any).userName || null,
      googleConnection: {
        id: validConnection.id,
        selectedAccountId: validConnection.selectedAccountId,
        selectedAccountName: validConnection.selectedAccountName,
      },
      accounts,
      apiError
    });
  } catch (error: any) {
    console.error("Status check failed:", error);
    return Response.json({
      connected: false,
      error: error.message || "Authentication failed",
      googleUserEmail: null,
      googleUserName: null,
      accounts: []
    }, { status: 500 });
  }
};